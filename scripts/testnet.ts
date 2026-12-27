import {
  Keypair,
  Asset,
  Operation,
  TransactionBuilder,
  scValToNative,
} from "@stellar/stellar-sdk";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  NETWORK,
  server,
  prepare,
  submit,
  wait,
  read,
  addr,
  i128,
  bytes,
  call,
  deployOp,
  state,
  json,
} from "../shared/chain.ts";
import { digest, type Terms } from "../shared/snapshot.ts";
import { Store } from "../server/store.ts";
mkdirSync("work", { recursive: true });
mkdirSync("evidence", { recursive: true });
mkdirSync("deployments", { recursive: true });
if (process.argv.includes("--fresh") && process.argv[2] !== "deploy")
  throw Error("--fresh is only valid for deploy");
if (process.argv.includes("--fresh")) {
  const prefix = "work/archive-" + Date.now();
  mkdirSync(prefix, { recursive: true });
  for (const f of [
    "deployments/testnet.json",
    "evidence/testnet.json",
    "work/testnet-keys.json",
  ])
    if (existsSync(f)) {
      writeFileSync(prefix + "/" + f.split("/").at(-1), readFileSync(f), {
        mode: 0o600,
      });
      const { unlinkSync } = await import("node:fs");
      unlinkSync(f);
    }
}
const file = "work/testnet-keys.json";
const secrets = existsSync(file)
  ? JSON.parse(readFileSync(file, "utf8"))
  : Object.fromEntries(
      ["provider", "client", "resolver", "issuer"].map((r) => [
        r,
        Keypair.random().secret(),
      ]),
    );
if (!existsSync(file))
  writeFileSync(file, JSON.stringify(secrets), { mode: 0o600 });
const keys: Record<string, Keypair> = Object.fromEntries(
  Object.entries(secrets).map(([k, s]) => [k, Keypair.fromSecret(s as string)]),
);
const roles = Object.fromEntries(
  Object.entries(keys).map(([r, k]) => [r, k.publicKey()]),
);
const evidenceFile = "evidence/testnet.json";
const ev: any = existsSync(evidenceFile)
  ? JSON.parse(readFileSync(evidenceFile, "utf8"))
  : { network: NETWORK, transactions: [], paths: {} };
const flush = () =>
  writeFileSync(evidenceFile, JSON.stringify(ev, null, 2) + "\n");
async function send(role: string, op: any, label: string, classic = false) {
  let tx;
  if (classic) {
    tx = new TransactionBuilder(await server.getAccount(roles[role]), {
      fee: "10000",
      networkPassphrase: NETWORK,
    })
      .addOperation(op)
      .setTimeout(180)
      .build();
  } else tx = await prepare(roles[role], op);
  tx.sign(keys[role]);
  const hash = Buffer.from(tx.hash()).toString("hex");
  ev.transactions.push({
    label,
    hash,
    status: "prepared",
    at: new Date().toISOString(),
  });
  flush();
  await submit(tx.toXDR());
  const result = await wait(hash, 55);
  ev.transactions.at(-1).status = result.status;
  ev.transactions.at(-1).ledger = result.ledger;
  flush();
  console.log(label, hash, result.status);
  return {
    hash,
    value: result.returnValue ? json(scValToNative(result.returnValue)) : null,
  };
}
async function ensureAccount(role: string) {
  try {
    await server.getAccount(roles[role]);
  } catch {
    const f = await fetch(`https://friendbot.stellar.org?addr=${roles[role]}`);
    if (!f.ok) throw Error("Friendbot " + f.status + ": " + (await f.text()));
    await server.getAccount(roles[role]);
    console.log("Funded Testnet role", role, roles[role]);
  }
}
const asset = new Asset("DemoUSD", roles.issuer),
  token = asset.contractId(NETWORK);
const store = new Store(process.env.DB_PATH || "work/accordpay.sqlite");
async function deploy() {
  if (
    existsSync("deployments/testnet.json") &&
    JSON.parse(readFileSync("deployments/testnet.json", "utf8")).roles
      .provider !== roles.provider
  )
    throw Error(
      "Public deployment belongs to different local test keys. Use deploy --fresh to create a separate demo; original manifests are archived in work.",
    );
  for (const role of Object.keys(keys)) await ensureAccount(role);
  let m: any = existsSync("deployments/testnet.json")
    ? JSON.parse(readFileSync("deployments/testnet.json", "utf8"))
    : null;
  if (!m?.asset_ready) {
    const sac = await send(
      "issuer",
      Operation.createStellarAssetContract({ asset }),
      "Deploy DemoUSD SAC",
    );
    for (const r of ["provider", "client", "resolver"])
      await send(
        r,
        Operation.changeTrust({ asset }),
        "DemoUSD trustline " + r,
        true,
      );
    await send(
      "issuer",
      call(token, "mint", [addr(roles.client), i128("100000000000")]),
      "Mint DemoUSD to client",
    );
    m = {
      network: NETWORK,
      rpc: "https://soroban-testnet.stellar.org",
      asset: "DemoUSD",
      decimals: 7,
      issuer: roles.issuer,
      token,
      roles,
      asset_ready: true,
      asset_deploy_tx: sac.hash,
    };
    writeFileSync(
      "deployments/testnet.json",
      JSON.stringify(m, null, 2) + "\n",
    );
  }
  if (!m.wasm_hash) {
    execFileSync(
      "bash",
      [
        "scripts/cargo.sh",
        "build",
        "--locked",
        "--target",
        "wasm32v1-none",
        "--release",
      ],
      { stdio: "inherit", env: { ...process.env, ACCORDPAY_TOKEN: token } },
    );
    const wasm = readFileSync(
      "target/wasm32v1-none/release/accordpay_escrow.wasm",
    );
    const uploaded = await send(
      "provider",
      Operation.uploadContractWasm({ wasm }),
      "Upload escrow WASM",
    );
    m.wasm_hash = createHash("sha256").update(wasm).digest("hex");
    m.wasm_upload_tx = uploaded.hash;
    m.source_hash = sourceHash();
    m.built_at = new Date().toISOString();
    writeFileSync(
      "deployments/testnet.json",
      JSON.stringify(m, null, 2) + "\n",
    );
  }
  console.log("Deployment ready:", token, m.wasm_hash);
}
function sourceHash() {
  return createHash("sha256")
    .update(readFileSync("contracts/escrow/src/lib.rs"))
    .update(readFileSync("Cargo.lock"))
    .digest("hex");
}
async function checkpoint(id: string, label: string, path: any) {
  const o = await read(id);
  const pb = await read(token, "balance", [addr(roles.provider)]),
    cb = await read(token, "balance", [addr(roles.client)]),
    esc = await read(token, "balance", [addr(id)]);
  const values = [
    "locked",
    "provider_pending",
    "client_pending",
    "provider_withdrawn",
    "client_withdrawn",
  ].map((k) => BigInt(o[k]));
  if (values.reduce((a, b) => a + b, 0n) !== BigInt(o.deposited))
    throw Error("Ledger invariant failed");
  if (BigInt(esc) < values[0] + values[1] + values[2])
    throw Error("Asset coverage failed");
  const initial = path.checkpoints[0];
  if (
    initial &&
    BigInt(pb) - BigInt(initial.balances.provider) !==
      BigInt(o.provider_withdrawn)
  )
    throw Error("Provider balance delta failed");
  if (
    initial &&
    BigInt(cb) - BigInt(initial.balances.client) !==
      BigInt(o.client_withdrawn) - BigInt(o.deposited)
  )
    throw Error("Client balance delta failed");
  path.checkpoints.push({
    label,
    order: o,
    balances: { provider: pb, client: cb, escrow: esc },
    at: new Date().toISOString(),
  });
  flush();
  return o;
}
async function ledgerWait(deadline: number) {
  for (;;) {
    const l = await server.getLatestLedger();
    const h = await server.getLedgers({
      startLedger: l.sequence,
      pagination: { limit: 1 },
    });
    const timestamp = Number((h.ledgers[0] as any).ledgerCloseTime);
    if (timestamp >= deadline) return;
    await new Promise((r) => setTimeout(r, 3000));
  }
}
async function verify() {
  const m = JSON.parse(readFileSync("deployments/testnet.json", "utf8"));
  if (m.roles.provider !== roles.provider)
    throw Error(
      "Local keys do not match deployment. Use public evidence for inspection, or deploy --fresh.",
    );
  if (m.source_hash !== sourceHash())
    throw Error("Contract source changed: deploy fresh WASM first");
  ev.source_hash = m.source_hash;
  for (const name of [
    "normal",
    "review-timeout",
    "delivery-overdue",
    "dispute",
  ]) {
    if (ev.paths[name]?.complete) {
      console.log("Already verified:", name);
      continue;
    }
    if (ev.paths[name])
      throw Error(
        "Interrupted path exists; inspect evidence before resuming (no automatic duplicate funds).",
      );
    let t: Terms = {
      kind: "terms",
      schema_version: "1",
      title: `AccordPay ${name}`,
      provider: roles.provider,
      client: roles.client,
      resolver: roles.resolver,
      token,
      network: NETWORK,
      scope:
        "Build a fixed-scope demo using the repository commit recorded in the delivery snapshot.",
      exclusions: "No mainnet, no real assets, no scope changes.",
      deliverables:
        "Source commit, acceptance checklist, reproducible runbook.",
      fast: true,
      offer_expires_at: String(Math.floor(Date.now() / 1000) + 7200),
      review_duration: "60",
      grace_duration: "30",
      stages: Array.from(
        { length: name === "dispute" ? 3 : name === "normal" ? 2 : 1 },
        (_, i) => ({
          name: `Milestone ${i + 1}`,
          amount: "100000000",
          delivery_duration: "120",
          checklist: [
            "Source is readable at the fixed commit",
            "Runbook reproduces the feature",
          ],
        }),
      ),
    };
    let hash = await store.save(t, roles.provider);
    if ((await digest(store.raw(hash))) !== hash)
      throw Error("Snapshot verification failed");
    const previous = ev.transactions.find(
      (x: any) => x.label === `Deploy ${name}` && x.status === "SUCCESS",
    );
    let deployed;
    if (previous) {
      const confirmed = await server.getTransaction(previous.hash);
      if (confirmed.status !== "SUCCESS" || !confirmed.returnValue)
        throw Error("Prior deployment result unavailable");
      const value = json(scValToNative(confirmed.returnValue));
      const existing = await read(value);
      if (state(existing.status) !== "Published")
        throw Error("Prior order is already funded; inspect evidence");
      t = store.raw(existing.config.terms_hash);
      hash = existing.config.terms_hash;
      deployed = { hash: previous.hash, value };
    } else
      deployed = await send(
        "provider",
        deployOp(t, hash, m.wasm_hash, randomBytes(32)),
        `Deploy ${name}`,
      );
    const id = deployed.value;
    if (typeof id !== "string" || !id.startsWith("C"))
      throw Error("Deployment did not return contract ID");
    store.register(id, t, hash);
    store.link(id, hash, deployed.hash, "terms", "0");
    const path: any = {
      contract: id,
      terms_hash: hash,
      deploy_tx: deployed.hash,
      checkpoints: [],
      transactions: [],
      complete: false,
    };
    ev.paths[name] = path;
    flush();
    await checkpoint(id, "Published", path);
    async function action(role: string, method: string, args: any[] = []) {
      const r = await send(role, call(id, method, args), `${name}: ${method}`);
      path.transactions.push({ method, role, hash: r.hash });
      flush();
      return await checkpoint(id, method, path);
    }
    async function material(
      kind: "delivery" | "dispute" | "decision",
      role: string,
      stage: string,
    ) {
      const commit =
        process.env.DEMO_COMMIT || "2c482d3eafba836731fcde04569bf07aeac0aeaa";
      const snapshot = {
        kind,
        schema_version: "1" as const,
        order: id,
        stage,
        author: roles[role],
        description: `${kind} for ${name}; immutable commit ${commit}`,
        links: [`https://github.com/stellar/soroban-examples/tree/${commit}`],
        commit,
      };
      const h = await store.save(snapshot, roles[role]);
      if ((await digest(store.raw(h))) !== h)
        throw Error("Material unavailable");
      return h;
    }
    await action("client", "fund", [bytes(hash)]);
    if (name === "normal") {
      for (let i = 0; i < 2; i++) {
        const h = await material("delivery", "provider", String(i));
        await action("provider", "submit_delivery", [bytes(h)]);
        await action("client", "approve");
      }
      await action("provider", "withdraw", [addr(roles.provider)]);
    }
    if (name === "review-timeout") {
      const h = await material("delivery", "provider", "0");
      const o = await action("provider", "submit_delivery", [bytes(h)]);
      await ledgerWait(Number(o.stages[0].submitted_at) + 60);
      await action("provider", "settle_after_review");
      await action("provider", "withdraw", [addr(roles.provider)]);
    }
    if (name === "delivery-overdue") {
      const o = await read(id);
      await ledgerWait(Number(o.stages[0].activated_at) + 151);
      await action("client", "terminate_overdue");
      await action("client", "withdraw", [addr(roles.client)]);
    }
    if (name === "dispute") {
      let h = await material("delivery", "provider", "0");
      await action("provider", "submit_delivery", [bytes(h)]);
      await action("client", "approve");
      h = await material("dispute", "client", "1");
      await action("client", "raise_dispute", [addr(roles.client), bytes(h)]);
      h = await material("decision", "resolver", "1");
      await action("resolver", "resolve_dispute", [i128("40000000"), bytes(h)]);
      await action("provider", "withdraw", [addr(roles.provider)]);
      await action("client", "withdraw", [addr(roles.client)]);
    }
    const final = path.checkpoints.at(-1).order;
    if (
      !["Completed", "Terminated"].includes(state(final.status)) ||
      final.locked !== "0" ||
      final.provider_pending !== "0" ||
      final.client_pending !== "0"
    )
      throw Error("Path not fully withdrawn");
    path.complete = true;
    flush();
  }
  console.log(
    "Four script paths verified. Browser wallet verification is separate.",
  );
}
try {
  if (process.argv[2] === "deploy") await deploy();
  else if (process.argv[2] === "verify") await verify();
  else if (process.argv[2] === "mint") {
    const target = process.argv[3];
    if (!target) throw Error("Pass the public Testnet wallet address (G...)");
    Keypair.fromPublicKey(target);
    if (
      JSON.parse(readFileSync("deployments/testnet.json", "utf8")).issuer !==
      roles.issuer
    )
      throw Error("Local issuer unavailable; create your own fresh demo");
    await send(
      "issuer",
      call(token, "mint", [addr(target), i128("10000000000")]),
      "Mint DemoUSD to browser wallet",
    );
  } else throw Error("Use deploy or verify");
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
}

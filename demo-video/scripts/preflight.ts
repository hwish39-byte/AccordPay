// Read-only preparation: never load private keys or submit a transaction.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Address, Asset, xdr } from "@stellar/stellar-sdk";
import { NETWORK, server, read, addr, requireFee } from "../../shared/chain.ts";
import { display } from "../../shared/amounts.ts";
import { validateConfig } from "../../web/src/lib/config.ts";

import { draftTerms } from "../../shared/project-terms.ts";
const root = resolve(import.meta.dirname, "../..");
const manifest = JSON.parse(
  readFileSync(resolve(root, "deployments/testnet.json"), "utf8"),
);
const inputs = JSON.parse(
  readFileSync(resolve(root, "docs/demo-video/order-inputs.json"), "utf8"),
);
const output = resolve(root, "work/demo-video/preflight.json");
const report: any = {
  checked_at: new Date().toISOString(),
  mode: "read-only",
  app: "http://127.0.0.1:5173",
  network: NETWORK,
  checks: [],
  roles: [],
  wallet_authorization: "not performed",
  new_order: "not published",
  new_chain_transactions: 0,
};
// Retry only transport failures of these read-only probes.
async function probe(fn: () => Promise<unknown>) {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (
        i >= 8 ||
        !(e instanceof Error) ||
        !/fetch failed|ECONN|timeout|429|503/i.test(e.message)
      )
        throw e;
      await new Promise((r) => setTimeout(r, 500 + i * 200));
    }
  }
}
async function check(name: string, fn: () => Promise<unknown>) {
  let timer: ReturnType<typeof setTimeout>;
  try {
    const details = await Promise.race([
      probe(fn),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(Error("Read timed out after 30s")),
          30000,
        );
      }),
    ]);
    report.checks.push({ name, ok: true, details });
  } catch (error) {
    report.checks.push({
      name,
      ok: false,
      error: (error as Error).message,
      cause: (error as any).cause?.code,
    });
  } finally {
    clearTimeout(timer!);
  }
}
await check("draft inputs", async () => {
  draftTerms(inputs.draft, manifest.roles.provider, manifest);
  if (
    inputs.draft.fast ||
    inputs.draft.stages.length !== 2 ||
    inputs.draft.stages.some(
      (s: any) => s.amount !== "10" || s.duration !== "1",
    ) ||
    inputs.draft.review !== "24"
  )
    throw Error("Unexpected demo parameters");
  return {
    total_demousd: "20",
    stages: 2,
    client_is_preparation_default: true,
  };
});
await Promise.all([
  check("local frontend and API", async () => {
    const configResponse = await fetch(report.app + "/api/config", {
      signal: AbortSignal.timeout(10000),
    });
    if (!configResponse.ok) throw Error("API HTTP " + configResponse.status);
    const config = validateConfig(await configResponse.json());
    for (const key of ["network", "token", "issuer", "wasm_hash"])
      if (config[key] !== manifest[key])
        throw Error("Configuration mismatch: " + key);
    if (config.roles.resolver !== manifest.roles.resolver)
      throw Error("Resolver mismatch");
    const page = await fetch(report.app + "/app/projects/new", {
      signal: AbortSignal.timeout(10000),
    });
    if (!page.ok) throw Error("Frontend HTTP " + page.status);
    return {
      frontend_http: page.status,
      token: config.token,
      fixed_resolver: config.roles.resolver,
    };
  }),
  check("Testnet identity", async () => {
    const network = await server.getNetwork();
    if (network.passphrase !== NETWORK || manifest.network !== NETWORK)
      throw Error("Network mismatch");
    const asset = new Asset("DemoUSD", manifest.issuer);
    if (asset.contractId(NETWORK) !== manifest.token)
      throw Error("Asset mismatch");
    const ledger = await server.getLatestLedger();
    return { passphrase: network.passphrase, ledger: ledger.sequence };
  }),
  check("published WASM availability", async () => {
    const key = xdr.LedgerKey.contractCode(
      new xdr.LedgerKeyContractCode({
        hash: Buffer.from(manifest.wasm_hash, "hex"),
      }),
    );
    const result = await server.getLedgerEntries(key);
    if (result.entries.length !== 1)
      throw Error(
        "WASM unavailable or archived; deployment cannot yet be assumed ready",
      );
    return {
      wasm_hash: manifest.wasm_hash,
      present: true,
      live_until_ledger: result.entries[0].liveUntilLedgerSeq,
    };
  }),
  ...(["provider", "client", "resolver"] as const).map((role) =>
    check("account: " + role, async () => {
      const publicKey = manifest.roles[role];
      const asset = new Asset("DemoUSD", manifest.issuer);
      const key = xdr.LedgerKey.trustline(
        new xdr.LedgerKeyTrustLine({
          accountId: new Address(publicKey).toScAddress().value,
          asset: asset.toTrustLineXdrObject(),
        }),
      );
      const [entries, amount, feeBaseline] = await Promise.all([
        server.getLedgerEntries(key),
        read(manifest.token, "balance", [addr(publicKey)]),
        requireFee(publicKey, "10000"),
      ]);
      const line: any = entries.entries[0]?.val;
      if (line?.type !== "trustline" || (line.value.flags & 1) === 0)
        throw Error("Authorized DemoUSD trustline missing");
      if (role === "client" && BigInt(amount) < 200000000n)
        throw Error("Client needs at least 20 DemoUSD");
      const details = {
        role,
        public_key: publicKey,
        demousd: display(amount),
        spendable_xlm: display(feeBaseline),
        trustline_authorized: true,
        fee_check: "baseline only; each transaction must be simulated again",
      };
      report.roles.push(details);
      return details;
    }),
  ),
  ...inputs.deliveries.map((delivery: any) =>
    check("HTTPS evidence: stage " + delivery.stage, async () => {
      const url = delivery.links[0];
      const result = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!result.ok) throw Error("Evidence HTTP " + result.status);
      return {
        url: delivery.links[0],
        http: result.status,
        bytes: (await result.arrayBuffer()).byteLength,
      };
    }),
  ),
]);
report.ready_for_wallet_setup = report.checks.every((c: any) => c.ok);
report.note =
  "Manifest accounts are candidate test identities, not proof of the currently selected browser wallet. No signatures, funding or new order were performed.";
mkdirSync(resolve(root, "work/demo-video"), { recursive: true });
writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
process.exit(report.ready_for_wallet_setup ? 0 : 1);

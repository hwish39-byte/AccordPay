import express from "express";
import { randomBytes } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import {
  Address,
  Asset,
  Operation,
  TransactionBuilder,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { Store } from "./store.ts";
import { confirmedInvocation } from "./confirmed.ts";
import { recoveryService } from "./recovery.ts";
import {
  validateTerms,
  digest,
  matchTerms,
  type Terms,
  canonical,
} from "../shared/snapshot.ts";
import {
  server,
  read,
  prepare,
  requireFee,
  submit,
  call,
  bytes,
  addr,
  i128,
  deployOp,
  json,
  NETWORK,
} from "../shared/chain.ts";
export const store = new Store(process.env.DB_PATH || "work/accordpay.sqlite");
const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "128kb" }));
app.use((_q, r, next) => {
  r.set("Cache-Control", "no-store");
  next();
});
const manifest = () =>
  existsSync("deployments/testnet.json")
    ? JSON.parse(readFileSync("deployments/testnet.json", "utf8"))
    : null;
const user = (q: any) =>
  store.session((q.headers.authorization || "").replace(/^Bearer /, ""));
app.get("/api/config", (_q, r) =>
  r.json(
    manifest() || { blocked: "Run npm run deploy first", network: NETWORK },
  ),
);
app.post("/api/challenge", (q, r) => r.json(store.challenge(q.body.address)));
app.post("/api/login", (q, r) =>
  r.json(store.login(q.body.nonce, q.body.signature)),
);
app.post("/api/logout", (q, r) => {
  const authorization = q.headers.authorization || "";
  if (authorization.startsWith("Bearer ")) store.logout(authorization.slice(7));
  r.json({ ok: true });
});
app.get("/api/orders", (q, r) => r.json(store.list(user(q))));
app.get("/api/orders/:id", async (q, r) => {
  new Address(q.params.id);
  const order = await read(q.params.id);
  let detail = null;
  try {
    if (store.allowed(q.params.id, user(q)))
      detail = {
        index: store.order(q.params.id),
        links: store.links(q.params.id),
      };
  } catch {}
  r.json({ order, detail, ledger: json(await server.getLatestLedger()) });
});
app.post("/api/snapshots", async (q, r) => {
  const a = user(q),
    s = q.body;
  if (s.kind === "terms") {
    validateTerms(s);
    const m = manifest();
    if (
      !m ||
      s.provider !== a ||
      s.token !== m.token ||
      s.resolver !== m.roles.resolver
    )
      throw Error("Invalid fixed configuration");
  } else {
    if (
      !store.allowed(s.order, a) ||
      s.author !== a ||
      s.schema_version !== "1" ||
      !["delivery", "dispute", "decision"].includes(s.kind) ||
      !s.description?.trim() ||
      !Array.isArray(s.links) ||
      !s.links.length ||
      s.links.some((u: string) => !/^https:\/\//.test(u))
    )
      throw Error("Invalid material or access denied");
    const o = await read(s.order);
    if (String(o.current) !== s.stage) throw Error("Stage changed");
    if (
      (s.kind === "delivery" && o.config.provider !== a) ||
      (s.kind === "decision" && o.config.resolver !== a)
    )
      throw Error("Invalid author");
  }
  const hash = await store.save(s, a);
  if ((await digest(store.raw(hash))) !== hash)
    throw Error("Persistence verification failed");
  r.json({ hash });
});
app.get("/api/snapshots/:hash", (q, r) => {
  if (!store.accessible(q.params.hash, user(q))) throw Error("Access denied");
  r.type("application/json").send(canonical(store.raw(q.params.hash)));
});
app.post("/api/prepare", async (q, r) => {
  const a = user(q),
    b = q.body;
  let op;
  if (b.method === "enable_asset") {
    const m = manifest();
    if (!m) throw Error("Deployment unavailable");
    const tx = new TransactionBuilder(await server.getAccount(a), {
      fee: "10000",
      networkPassphrase: NETWORK,
    })
      .addOperation(
        Operation.changeTrust({ asset: new Asset("DemoUSD", m.issuer) }),
      )
      .setTimeout(180)
      .build();
    await requireFee(a, tx.fee);
    r.json({
      xdr: tx.toXDR(),
      hash: Buffer.from(tx.hash()).toString("hex"),
      fee: tx.fee,
      expires: Number(tx.timeBounds!.maxTime) * 1000,
    });
    return;
  }
  if (b.method === "deploy") {
    const t = store.raw(b.hash) as Terms;
    validateTerms(t);
    if (t.provider !== a) throw Error("Provider only");
    const m = manifest();
    if (t.token !== m.token || t.resolver !== m.roles.resolver)
      throw Error("Configuration mismatch");
    op = deployOp(t, b.hash, m.wasm_hash, randomBytes(32));
  } else {
    const o = await read(b.id);
    const role =
      b.method === "fund" ||
      b.method === "approve" ||
      b.method === "terminate_overdue"
        ? o.config.client
        : b.method === "withdraw_offer" ||
            b.method === "submit_delivery" ||
            b.method === "settle_after_review"
          ? o.config.provider
          : b.method === "resolve_dispute"
            ? o.config.resolver
            : null;
    if (role && role !== a) throw Error("Wrong role");
    if (![o.config.provider, o.config.client, o.config.resolver].includes(a))
      throw Error("Participant only");
    let args: any[] = [];
    switch (b.method) {
      case "fund": {
        if (o.config.client !== a || !b.accepted)
          throw Error("Client must accept timeout and resolver rules");
        const t = store.raw(o.config.terms_hash);
        const h = await digest(t);
        matchTerms(t, o, h);
        const balance = await read(o.config.token, "balance", [addr(a)]);
        if (BigInt(balance) < BigInt(o.total))
          throw Error("Insufficient DemoUSD");
        args = [bytes(h)];
        break;
      }
      case "submit_delivery":
      case "raise_dispute":
      case "resolve_dispute": {
        const s = store.raw(b.hash);
        if (
          !store.accessible(b.hash, a) ||
          s.author !== a ||
          s.order !== b.id ||
          s.stage !== String(o.current) ||
          (await digest(s)) !== b.hash
        )
          throw Error("Material mismatch");
        if (b.method === "submit_delivery" && s.kind === "delivery")
          args = [bytes(b.hash)];
        else if (b.method === "raise_dispute" && s.kind === "dispute")
          args = [addr(a), bytes(b.hash)];
        else if (b.method === "resolve_dispute" && s.kind === "decision")
          args = [i128(b.amount), bytes(b.hash)];
        else throw Error("Wrong snapshot kind");
        break;
      }
      case "withdraw":
        args = [addr(a)];
        break;
      case "withdraw_offer":
      case "approve":
      case "settle_after_review":
      case "terminate_overdue":
        break;
      default:
        throw Error("Unknown operation");
    }
    op = call(b.id, b.method, args);
  }
  const tx = await prepare(a, op);
  r.json({
    xdr: tx.toXDR(),
    hash: Buffer.from(tx.hash()).toString("hex"),
    fee: tx.fee,
    expires: Number(tx.timeBounds!.maxTime) * 1000,
  });
});
app.post("/api/submit", async (q, r) => {
  const a = user(q),
    tx = TransactionBuilder.fromXDR(q.body.xdr, NETWORK);
  if (!("source" in tx) || tx.source !== a)
    throw Error("Wrong transaction source");
  r.json(await submit(q.body.xdr));
});
app.get("/api/transactions/:hash", async (q, r) => {
  const tx = await server.getTransaction(q.params.hash);
  r.json({
    hash: q.params.hash,
    status: tx.status,
    latestLedgerCloseTime: tx.latestLedgerCloseTime,
    oldestLedgerCloseTime: tx.oldestLedgerCloseTime,
    ledger: "ledger" in tx ? tx.ledger : null,
    returnValue:
      tx.status === "SUCCESS" && tx.returnValue
        ? json(scValToNative(tx.returnValue))
        : null,
  });
});
// Association recovery validates successful receipts; it never submits funds.
const recovery = recoveryService(store, {
  read,
  getTransaction: (hash) => server.getTransaction(hash),
});
app.post("/api/recover", async (q, r) =>
  r.json(await recovery.recover(q.body.id, user(q))),
);
app.post("/api/record", async (q, r) =>
  r.json(await recovery.record(q.body.id, q.body.tx, user(q))),
);
app.post("/api/sync", async (q, r) =>
  r.json(await recovery.sync(q.body.id, q.body.hash, q.body.tx, user(q))),
);
app.use((err: any, _q: any, r: any, _n: any) => {
  console.error(err.message);
  r.status(400).json({ error: err.message || "Request failed" });
});
app.listen(Number(process.env.PORT || 3001), "127.0.0.1", () =>
  console.log("AccordPay API http://127.0.0.1:3001"),
);

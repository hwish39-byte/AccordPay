import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { readFileSync, writeFileSync } from "node:fs";
import { digest, matchTerms } from "../shared/snapshot.ts";
import { NETWORK } from "../shared/chain.ts";
import assert from "node:assert/strict";
const keys = JSON.parse(readFileSync("work/testnet-keys.json", "utf8")),
  ev = JSON.parse(readFileSync("evidence/testnet.json", "utf8")),
  id = ev.paths.normal.contract;
const results: any[] = [];
async function request(path: string, body?: any, token?: string) {
  const r = await fetch("http://127.0.0.1:5173/api" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: r.status, body: await r.json() };
}
async function login(k: Keypair) {
  const c = (await request("/challenge", { address: k.publicKey() })).body;
  const signature = Buffer.from(k.signMessage(c.message)).toString("base64");
  const r = await request("/login", { nonce: c.nonce, signature });
  assert.equal(r.status, 200);
  assert.equal(
    (await request("/login", { nonce: c.nonce, signature })).status,
    400,
  );
  return r.body.token;
}
const publicState = await request("/orders/" + id);
assert.equal(publicState.status, 200);
assert.equal(publicState.body.detail, null);
results.push({
  check: "Public chain state without document access",
  passed: true,
});
const hash = publicState.body.order.config.terms_hash;
assert.equal((await request("/snapshots/" + hash)).status, 400);
const token = await login(Keypair.fromSecret(keys.provider));
const stranger = await login(Keypair.random());
assert.equal(
  (await request("/snapshots/" + hash, undefined, stranger)).status,
  400,
);
const snapshot = await request("/snapshots/" + hash, undefined, token);
assert.equal(snapshot.status, 200);
matchTerms(snapshot.body, publicState.body.order, await digest(snapshot.body));
results.push({
  check: "One-use signed login, private snapshot ACL, on-chain parameter match",
  passed: true,
});
const list = await request("/orders", undefined, token);
assert.ok(list.body.some((x: any) => x.id === id));
const record = await request(
  "/record",
  { id, tx: ev.paths.normal.transactions.at(-1).hash },
  token,
);
assert.equal(record.status, 200);
const mismatch = await request(
  "/record",
  { id, tx: ev.paths.dispute.transactions.at(-1).hash },
  token,
);
assert.equal(mismatch.status, 400);
results.push({
  check: "Participant order index and confirmed transaction binding",
  passed: true,
});
const t = {
  ...snapshot.body,
  title: "API draft simulation only",
  offer_expires_at: String(Math.floor(Date.now() / 1000) + 3600),
};
const saved = await request("/snapshots", t, token);
assert.equal(saved.status, 200);
const stored = await request("/snapshots/" + saved.body.hash, undefined, token);
assert.equal(await digest(stored.body), saved.body.hash);
const prepared = await request(
  "/prepare",
  { method: "deploy", hash: saved.body.hash },
  token,
);
assert.equal(prepared.status, 200, prepared.body.error);
const tx = TransactionBuilder.fromXDR(prepared.body.xdr, NETWORK);
assert.equal(Buffer.from(tx.hash()).toString("hex"), prepared.body.hash);
results.push({
  check: "Persist -> readback -> real constructor simulation, no submit",
  passed: true,
});
const restore = await request("/recover", { id }, token);
assert.equal(restore.status, 200);
results.push({
  check: "Index recovery from chain and immutable snapshot",
  passed: true,
});
writeFileSync(
  "evidence/api-smoke.json",
  JSON.stringify(
    { checked_at: new Date().toISOString(), results, browser: false },
    null,
    2,
  ) + "\n",
);
console.log(results);

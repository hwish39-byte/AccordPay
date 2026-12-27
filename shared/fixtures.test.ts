import { test } from "node:test";
import assert from "node:assert/strict";
import { Keypair, Asset, scValToNative } from "@stellar/stellar-sdk";
import { configSc, json } from "./chain.ts";
import { matchTerms, digest, validateTerms, type Terms } from "./snapshot.ts";
const p = Keypair.random().publicKey(),
  c = Keypair.random().publicKey(),
  r = Keypair.random().publicKey();
const t: Terms = {
  kind: "terms",
  schema_version: "1",
  title: "Fixed delivery",
  provider: p,
  client: c,
  resolver: r,
  token: new Asset("DemoUSD", p).contractId(
    "Test SDF Network ; September 2015",
  ),
  network: "Test SDF Network ; September 2015",
  scope: "API",
  exclusions: "Hosting",
  deliverables: "Source",
  fast: true,
  offer_expires_at: "1798300000",
  review_duration: "60",
  grace_duration: "30",
  stages: [
    {
      name: "Build",
      amount: "100000001",
      delivery_duration: "120",
      checklist: ["Tests pass"],
    },
  ],
};
test("snapshot execution parameters encode with exact Soroban XDR types", async () => {
  const h = await digest(t),
    config = json(scValToNative(configSc(t, h)));
  assert.equal(matchTerms(t, { config }, h), true);
  for (const key of [
    "provider",
    "client",
    "resolver",
    "token",
    "terms_hash",
    "schema_version",
    "offer_expires_at",
    "review_duration",
    "grace_duration",
    "fast",
  ]) {
    const changed = structuredClone(config);
    changed[key] = key === "fast" ? !config[key] : "mismatch";
    assert.throws(() => matchTerms(t, { config: changed }, h), key);
  }
  const changed = structuredClone(config);
  changed.stages[0].amount = "1";
  assert.throws(() => matchTerms(t, { config: changed }, h));
  changed.stages[0].amount = config.stages[0].amount;
  changed.stages[0].delivery_duration = "121";
  assert.throws(() => matchTerms(t, { config: changed }, h));
});
test("client terms reject invalid mode, sums and malformed integer strings", () => {
  validateTerms(t);
  for (const changes of [
    { client: p },
    { review_duration: "59" },
    { grace_duration: "31" },
    { offer_expires_at: "01" },
    { stages: [{ ...t.stages[0], amount: "0" }] },
    { stages: [{ ...t.stages[0], amount: (1n << 127n).toString() }] },
  ])
    assert.throws(() => validateTerms({ ...t, ...changes }));
});

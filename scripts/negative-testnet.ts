import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { Asset } from "@stellar/stellar-sdk";
import { deployOp, prepare } from "../shared/chain.ts";
import { digest, type Terms } from "../shared/snapshot.ts";
const m = JSON.parse(readFileSync("deployments/testnet.json", "utf8"));
const terms: Terms = JSON.parse(
  readFileSync("evidence/demo-snapshots.json", "utf8"),
).find((s: any) => s.body.kind === "terms").body;
const results = [];
for (const name of ["wrong fixed asset", "invalid fast review duration"]) {
  const t = structuredClone(terms);
  t.offer_expires_at = String(Math.floor(Date.now() / 1000) + 3600);
  if (name === "wrong fixed asset")
    t.token = new Asset("OtherDemo", m.issuer).contractId(t.network);
  else t.review_duration = "61";
  let rejected = false,
    message = "";
  try {
    await prepare(
      t.provider,
      deployOp(t, await digest(t), m.wasm_hash, randomBytes(32)),
    );
  } catch (e) {
    message = (e as Error).message;
    if (!message.includes("Simulation failed")) throw e;
    rejected = true;
  }
  if (!rejected)
    throw Error(
      "Invalid constructor unexpectedly simulated successfully: " + name,
    );
  results.push({ check: name, rejected_before_signing: true, error: message });
}
writeFileSync(
  "evidence/testnet-negative.json",
  JSON.stringify(
    {
      checked_at: new Date().toISOString(),
      mode: "Real Testnet RPC simulations of production WASM; no signatures or submitted transactions",
      results,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  results.map((r) => ({ check: r.check, rejected: r.rejected_before_signing })),
);

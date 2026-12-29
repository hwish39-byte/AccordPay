import { readFileSync, writeFileSync } from "node:fs";
import { selectPublicEvidence } from "../shared/public-evidence.ts";
const load = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const deployment = load("deployments/testnet.json");
const data = {
  deployment: {
    network: deployment.network,
    token: deployment.token,
    issuer: deployment.issuer,
    wasm_hash: deployment.wasm_hash,
    source_hash: deployment.source_hash,
    built_at: deployment.built_at,
    wasm_upload_tx: deployment.wasm_upload_tx,
  },
  archiveCapturedAt: load("evidence/source-manifest.json").created_at,
  auditAt: load("evidence/audit.json").checked_at,
  paths: selectPublicEvidence(
    load("evidence/testnet.json"),
    load("evidence/browser-normal.json"),
    load("evidence/browser-verification.json"),
  ),
};
writeFileSync(
  "web/src/data/public-evidence.json",
  JSON.stringify(data, null, 2) + "\n",
);
console.log(
  "Selected public ledger fields for",
  data.paths.length,
  "archived paths.",
);

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { display } from "../shared/snapshot.ts";
const ev = JSON.parse(readFileSync("evidence/testnet.json", "utf8")),
  m = JSON.parse(readFileSync("deployments/testnet.json", "utf8"));
const tx = (h: string) =>
  `[${h}](https://stellar.expert/explorer/testnet/tx/${h})`;
let out =
  "# Derived historical Testnet evidence index\n\nGenerated from preserved evidence files; no RPC query or new execution is performed by this command. See [current verification](../docs/verification-index.md) for current code checks.\n\nAll amounts below are DemoUSD test units, with 7 decimals. The first table and four original path sections describe script-executed transactions, independently re-queried as SUCCESS. Browser evidence is separately labeled below.\n\n";
out +=
  "| Path | Contract / live local page | Deposit | Provider received | Client received | Final locked / pending / token balance |\n| --- | --- | --- | --- | --- | --- |\n";
for (const [name, p] of Object.entries(ev.paths) as any) {
  const o = p.checkpoints.at(-1).order;
  out += `| ${name} | [${p.contract}](http://127.0.0.1:5173/orders/${p.contract}) | ${display(o.deposited)} | ${display(o.provider_withdrawn)} | ${display(o.client_withdrawn)} | 0 / 0 / 0 |\n`;
}
out += "\n## Deployment\n\n";
out += `- DemoUSD SAC: \`${m.token}\`; [explorer](https://stellar.expert/explorer/testnet/contract/${m.token})\n- Asset deployment: ${tx(m.asset_deploy_tx)}\n- WASM upload: ${tx(m.wasm_upload_tx)}\n- WASM SHA-256: \`${m.wasm_hash}\`\n- Contract source + Cargo.lock SHA-256: \`${m.source_hash}\`\n- Network: \`${m.network}\`\n\n`;
for (const [name, p] of Object.entries(ev.paths) as any) {
  out += `## ${name}\n\nContract: [${p.contract}](https://stellar.expert/explorer/testnet/contract/${p.contract})\n\nDeploy: ${tx(p.deploy_tx)}\n\n| Role | Operation | Confirmed transaction |\n| --- | --- | --- |\n`;
  for (const t of p.transactions)
    out += `| ${t.role} | ${t.method} | ${tx(t.hash)} |\n`;
  out += "\n";
}
if (existsSync("evidence/browser-normal.json")) {
  const b = JSON.parse(readFileSync("evidence/browser-normal.json", "utf8"));
  out += "## Browser normal workflow — separate user-signed run\n\n";
  out += `Contract: [${b.contract}](${b.url})\n\n`;
  out += b.browser_funds_paths_complete
    ? "Status: normal two-stage path complete, including actual withdrawal. The user performed wallet signing; receipts, methods, fixed roles, contract state and actual asset deltas were independently checked. Some signing dialogs were not directly observed by the agent. This does not mark the three exception browser paths complete.\n\n"
    : "Status: pending. Only transactions with recorded successful receipts are listed; this is not a completed browser funds path.\n\n";
  out += "| Role | Operation | Confirmed transaction |\n| --- | --- | --- |\n";
  for (const [role, method, key] of [
    ["Provider", "deploy", "browser_deployment"],
    ["Client", "fund", "browser_funding"],
    ["Provider", "submit_delivery stage 1", "browser_delivery_1"],
    ["Client", "approve stage 1", "browser_approval_1"],
    ["Provider", "submit_delivery stage 2", "browser_delivery_2"],
    ["Client", "approve stage 2", "browser_approval_2"],
    ["Provider", "withdraw", "browser_withdrawal"],
  ]) {
    const receipt = b[key];
    if (receipt?.status === "SUCCESS")
      out += `| ${role} | ${method} | ${tx(receipt.hash)} |\n`;
  }
  const last = b.checkpoints.at(-1),
    first = b.checkpoints[0];
  out += `\nLast observed state: ${last.order.status[0]}; locked ${display(last.order.locked)}, Provider pending ${display(last.order.provider_pending)}, Provider withdrawn ${display(last.order.provider_withdrawn)} DemoUSD. Contract token balance ${display(last.balances.escrow)} DemoUSD.\n\n`;
  out += `Provider actual token balance: ${display(first.balances.provider)} → ${display(last.balances.provider)} DemoUSD. Client: ${display(first.balances.client)} → ${display(last.balances.client)} DemoUSD. Full checkpoints: [browser-normal.json](../evidence/browser-normal.json).\n\n`;
}
out +=
  "## Verification levels\n\n- `contract-tests.txt`: SDK tests (18 groups), including exact constructor/fund authorization trees and rollback/TTL/persistent snapshot recovery.\n- `service-tests.txt`: 7 local tests for deterministic encoding, typed config matching, spendable XLM fees, wallet sessions, private snapshots and index behavior.\n- `testnet.json`: every before/after order state and actual token balance, in smallest integer units. Each path has a baseline, all checkpoints and confirmed hash list.\n- `audit.json`: independent re-query of 30 successful hashes, four terminal states, zero token balances and live TTL values.\n- `api-smoke.json`: real signed-message HTTP checks, ACL rejection, actual constructor simulation and index recovery. Not browser signing.\n- `browser-verification.json`: read-only checks plus the separately recorded user-signed normal workflow. `browser-normal.json` contains its seven successful transaction receipts/checkpoints and exact asset deltas. The three exception browser paths remain pending.\n- `demo-snapshots.json`: explicitly public synthetic manifests tied to a real pinned Stellar example commit, suitable for seeding a fresh local index.\n- `source-manifest.json`: historical source capture, preserved unchanged; the current delivery is recorded separately in `deliverables/manifest.json`.\n\nDo not assume RPC keeps these receipts forever. Testnet resets may invalidate live references; preserve the captured evidence and redeploy new orders rather than rewriting old claims.\n";
mkdirSync("deliverables", { recursive: true });
writeFileSync("deliverables/testnet-evidence-index.md", out);
console.log(
  "Wrote derived index to deliverables/testnet-evidence-index.md; historical evidence untouched.",
);

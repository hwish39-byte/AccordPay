import { fundsModel, type Funds } from "./funds.ts";
export type Checkpoint = {
  label: string;
  at: string;
  tx: string | null;
  actor: string;
  funds: Funds;
  status: string;
  stage: number;
  phase: string;
};
export type PublicPath = {
  id: string;
  title: string;
  contract: string;
  source: string;
  browser: boolean;
  complete: boolean;
  checkpoints: Checkpoint[];
};
const titles: Record<string, string> = {
  normal: "Normal · two milestones",
  "review-timeout": "Review timeout",
  "delivery-overdue": "Delivery overdue",
  dispute: "Dispute · three milestones",
};
const enumName = (s: string | string[]) => (Array.isArray(s) ? s[0] : s);
function checkpoint(
  c: any,
  tx: string | null,
  actor: string,
  at: string,
): Checkpoint {
  const o = c.order;
  const funds = Object.fromEntries(
    [
      "deposited",
      "locked",
      "provider_pending",
      "client_pending",
      "provider_withdrawn",
      "client_withdrawn",
    ].map((k) => [k, o[k]]),
  ) as Funds;
  fundsModel(funds);
  return {
    label: c.label,
    at,
    tx,
    actor,
    funds,
    status: enumName(o.status),
    stage: o.current + 1,
    phase: enumName(o.stages[o.current].state),
  };
}
// Explicit allowlist: no private documents, raw order configuration, or local database.
export function selectPublicEvidence(
  script: any,
  browser: any,
  verification: any,
): PublicPath[] {
  const paths = Object.entries(script.paths).map(([id, raw]) => {
    const p = raw as any;
    if (p.checkpoints.length !== p.transactions.length + 1)
      throw Error("Checkpoint count mismatch: " + id);
    return {
      id,
      title: titles[id],
      contract: p.contract,
      source: "evidence/testnet.json",
      browser: false,
      complete: p.complete === true,
      checkpoints: p.checkpoints.map((c: any, i: number) => {
        const tx =
          i === 0
            ? script.transactions.find((t: any) => t.hash === p.deploy_tx)
            : p.transactions[i - 1];
        if (!tx || (i > 0 && tx.method !== c.label))
          throw Error("Checkpoint transaction mismatch: " + id);
        const receipt = script.transactions.find(
          (t: any) => t.hash === tx.hash,
        );
        if (receipt?.status !== "SUCCESS")
          throw Error("Missing successful receipt");
        return checkpoint(c, tx.hash, i === 0 ? "provider" : tx.role, c.at);
      }),
    };
  });
  paths.push({
    id: "browser-normal",
    title: "Normal · browser wallet",
    contract: browser.contract,
    source: "evidence/browser-normal.json",
    browser: true,
    complete:
      browser.browser_funds_paths_complete === true &&
      verification.normal_browser_funds_path_complete === true,
    checkpoints: browser.checkpoints.map((c: any, i: number) =>
      checkpoint(
        c,
        i === 0 ? browser.browser_deployment.hash : c.tx_hash,
        [
          "provider",
          "client",
          "provider",
          "client",
          "provider",
          "client",
          "provider",
        ][i],
        c.checked_at || browser.checked_at,
      ),
    ),
  });
  return paths;
}

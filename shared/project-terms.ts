import {
  type DraftData,
  seconds,
  validateDraftStep,
} from "./project-drafts.ts";
import { validateTerms, type Terms } from "./snapshot.ts";
import { NETWORK } from "./network.ts";
import { units } from "./amounts.ts";
export function draftTerms(
  d: DraftData,
  wallet: string,
  config: { token: string; roles: { resolver: string } },
  now = Math.floor(Date.now() / 1000),
): Terms {
  for (const step of [1, 2, 3]) validateDraftStep(d, step);
  if (!wallet || !config?.token)
    throw Error(
      "Connect your Testnet wallet and load the deployment configuration",
    );
  if (!d.client.trim())
    throw Error("Add the fixed client wallet before preparing final terms");
  const t: Terms = {
    kind: "terms",
    schema_version: "1",
    title: d.title,
    provider: wallet,
    client: d.client.trim(),
    resolver: config.roles.resolver,
    token: config.token,
    network: NETWORK,
    scope: d.scope,
    exclusions: d.exclusions,
    deliverables: d.deliverables,
    fast: d.fast,
    offer_expires_at: String(
      now +
        Number(
          seconds(
            d.offer,
            0,
            48,
            3600,
            "Offer validity must be positive and at most 48 hours",
          ),
        ),
    ),
    review_duration: d.fast
      ? "60"
      : seconds(d.review, 24, 168, 3600, "Review must be 24–168 hours"),
    grace_duration: d.fast ? "30" : "86400",
    stages: d.stages.map((s) => ({
      name: s.name,
      amount: units(s.amount),
      delivery_duration: d.fast
        ? "120"
        : seconds(s.duration, 1, 30, 86400, "Delivery must be 1–30 days"),
      checklist: s.checklist
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    })),
  };
  validateTerms(t);
  return t;
}

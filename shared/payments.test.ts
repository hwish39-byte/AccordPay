import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregatePayments,
  indexedPayments,
  paymentProject,
  type PaymentSource,
} from "./payments.ts";
import { resolveRoute } from "../web/src/routes.ts";
const wallet = "wallet",
  token = "fixed-token";
function row(
  id = "a",
  role: "provider" | "client" | "resolver" = "provider",
): PaymentSource {
  const config = {
    provider: "p",
    client: "c",
    resolver: "r",
    token,
    offer_expires_at: "1000",
    review_duration: "60",
    grace_duration: "30",
    stages: [{ amount: "100000000", delivery_duration: "120" }],
    [role]: wallet,
  };
  return {
    id,
    title: "Project " + id,
    activityAvailable: true,
    activity: [],
    order: {
      config,
      status: ["Active"],
      current: 0,
      stages: [{ state: ["Active"], activated_at: "100", submitted_at: "0" }],
      deposited: "100000000",
      locked: "20000000",
      provider_pending: "30000000",
      client_pending: "10000000",
      provider_withdrawn: "25000000",
      client_withdrawn: "15000000",
    },
  };
}
test("payments use exact role-specific amounts across mixed developer/client/resolver projects", () => {
  const model = aggregatePayments(
    [row("a"), row("b", "client"), row("c", "resolver")],
    wallet,
    token,
  );
  assert.equal(model.totals.locked, 60000000n);
  assert.equal(model.totals.pending, 40000000n);
  assert.equal(model.totals.withdrawn, 40000000n);
  assert.equal(model.totals.servicePending, 30000000n);
  assert.equal(model.totals.refundPending, 10000000n);
  assert.equal(model.totals.serviceWithdrawn, 25000000n);
  assert.equal(model.totals.refundWithdrawn, 15000000n);
  const resolver = model.projects[2];
  assert.equal(resolver.pending, "0");
  assert.equal(resolver.withdrawn, "0");
  assert.equal(resolver.destination, null);
});
test("unavailable, malformed, wrong-asset and inconsistent ledgers produce partial coverage, not zero projects", () => {
  const good = row(),
    failed = { ...row("failed"), unavailable: true },
    wrong = row("wrong"),
    bad = row("bad"),
    negative = row("negative");
  wrong.order!.config.token = "other-token";
  bad.order!.locked = "1";
  negative.order!.provider_pending = "-1";
  const model = aggregatePayments(
    [good, failed, wrong, bad, negative, { id: "missing", title: "No read" }],
    wallet,
    token,
  );
  assert.equal(model.projects.length, 1);
  assert.equal(model.projectCount, 6);
  assert.equal(model.unavailable.length, 5);
  assert.equal(model.complete, false);
  assert.equal(model.totals.pending, 30000000n);
});
test("unrelated wallets and unauthenticated reads never expose personal amounts or withdrawal targets", () => {
  const source = row();
  assert.throws(() => paymentProject(source, "stranger", token), /participant/);
  assert.throws(() => paymentProject(source, "", token), /unavailable/);
  const model = aggregatePayments([source], "stranger", token);
  assert.equal(model.totals.pending, 0n);
  assert.equal(model.projects.length, 0);
  assert.equal(model.unavailable.length, 1);
});
test("duplicate indexed projects are excluded instead of being counted twice", () => {
  const model = aggregatePayments(
    [row("same"), row("same"), row("other")],
    wallet,
    token,
  );
  assert.equal(model.projectCount, 2);
  assert.equal(model.projects.length, 1);
  assert.equal(model.unavailable.length, 1);
  assert.equal(model.totals.locked, 20000000n);
});
test("pending funds remain withdrawable for active, disputed, completed and terminated projects", () => {
  for (const status of ["Active", "Disputed", "Completed", "Terminated"]) {
    const source = row();
    source.order!.status = [status];
    const model = paymentProject(source, wallet, token);
    assert.equal(model.pending, "30000000");
    assert.equal(model.destination, wallet);
  }
  const client = paymentProject(row("client", "client"), wallet, token);
  assert.equal(client.pending, "10000000");
  assert.equal(client.destination, wallet);
});
test("summary math retains smallest units beyond Number precision and never adds escrow to personal availability", () => {
  const a = row("a"),
    b = row("b"),
    huge = "900719925474099312345";
  for (const source of [a, b])
    Object.assign(source.order!, {
      deposited: huge,
      locked: "0",
      provider_pending: huge,
      client_pending: "0",
      provider_withdrawn: "0",
      client_withdrawn: "0",
    });
  const model = aggregatePayments([a, b], wallet, token);
  assert.equal(model.totals.pending, BigInt(huge) * 2n);
  assert.equal(model.totals.locked, 0n);
});
test("activity uses indexed receipts, deduplicates per project and excludes invalid references", () => {
  const source = row();
  source.activity = [
    { tx: "a".repeat(64), kind: "fund", stage: "0" },
    { tx: "a".repeat(64), kind: "fund", stage: "0" },
    { tx: "b".repeat(64), kind: "approve", stage: "unknown" },
    { tx: "c".repeat(64), kind: "withdraw", stage: "0" },
    { tx: "broken", kind: "withdraw", stage: "0" },
    { tx: "d".repeat(64), kind: "fund", stage: "0", order_id: "wrong" },
    { tx: "e".repeat(64), kind: "submit_delivery", stage: "0" },
  ];
  const result = indexedPayments(
    aggregatePayments([source], wallet, token).projects,
  );
  assert.equal(result.entries.length, 3);
  assert.equal(result.invalid, 2);
  assert.equal(result.entries[1].stage, "Stage not indexed");
  assert.equal(result.entries[0].stage, "All milestones");
  assert.equal(result.entries[2].stage, "Project balance");
  assert.equal((result.entries[0] as any).amount, undefined);
  assert.equal((result.entries[0] as any).timestamp, undefined);
});
test("missing activity is independent of valid balances; payments route remains a workspace route", () => {
  const source = row();
  source.activityAvailable = false;
  source.activity = [];
  const model = aggregatePayments([source], wallet, token);
  assert.equal(model.complete, true);
  assert.equal(model.projects[0].activityAvailable, false);
  assert.equal(model.totals.pending, 30000000n);
  assert.deepEqual(indexedPayments(model.projects).entries, []);
  assert.equal(resolveRoute("/app/payments").kind, "payments");
});

test("malformed activity and unknown status never fabricate history or break valid balance reads", () => {
  const source = row();
  source.activity = [
    null,
    { tx: "a".repeat(64), kind: "constructor", stage: "0" },
    { tx: "b".repeat(64), kind: "approve", stage: "9" },
  ] as any;
  const model = aggregatePayments([source], wallet, token),
    activity = indexedPayments(model.projects);
  assert.equal(model.complete, true);
  assert.equal(model.totals.pending, 30000000n);
  assert.equal(activity.invalid, 1);
  assert.equal(activity.entries.length, 1);
  assert.equal(activity.entries[0].stage, "Stage not indexed");
  source.order!.status = ["Unknown"];
  assert.equal(aggregatePayments([source], wallet, token).projects.length, 0);
});

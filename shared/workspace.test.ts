import test from "node:test";
import assert from "node:assert/strict";
import { workspaceState, type WorkspaceOrder } from "./workspace.ts";
import { projectPath, resolveRoute } from "../web/src/routes.ts";

function order(): WorkspaceOrder {
  return {
    config: {
      provider: "developer",
      client: "client",
      resolver: "resolver",
      offer_expires_at: "200",
      review_duration: "60",
      grace_duration: "30",
      stages: [{ amount: "100000000", delivery_duration: "120" }],
    },
    current: 0,
    status: ["Active"],
    stages: [{ state: ["Active"], activated_at: "100", submitted_at: "150" }],
    provider_pending: "0",
    client_pending: "0",
  };
}
const kinds = (o: WorkspaceOrder, wallet: string, now: number) =>
  workspaceState(o, wallet, now).tasks.map((t) => t.kind);

test("workspace delivery and termination boundary follows inclusive cutoff and exclusive overdue", () => {
  const o = order();
  assert.deepEqual(kinds(o, "developer", 250), ["deliver"]);
  assert.deepEqual(kinds(o, "client", 250), []);
  assert.deepEqual(kinds(o, "developer", 251), []);
  assert.deepEqual(kinds(o, "client", 251), ["terminate"]);
});
test("workspace review deadline hands eligibility from client to developer exactly once", () => {
  const o = order();
  o.stages[0].state = ["Submitted"];
  assert.deepEqual(kinds(o, "client", 209), ["review"]);
  assert.deepEqual(kinds(o, "developer", 209), []);
  assert.deepEqual(kinds(o, "client", 210), []);
  assert.deepEqual(kinds(o, "developer", 210), ["settle"]);
  assert.equal(workspaceState(o, "client", 210).owner, "Developer");
});
test("workspace offer expiry is derived and withdrawn offers never suggest payment", () => {
  const o = order();
  o.status = ["Published"];
  assert.deepEqual(kinds(o, "client", 200), ["fund"]);
  assert.deepEqual(kinds(o, "developer", 200), []);
  assert.deepEqual(kinds(o, "client", 201), []);
  assert.equal(workspaceState(o, "client", 201).status, "Expired");
  o.status = ["Withdrawn"];
  assert.deepEqual(kinds(o, "client", 100), []);
  assert.match(workspaceState(o, "client", 100).next, /withdrew/);
});
test("workspace withdrawals remain independent of stage status and current task", () => {
  const o = order();
  o.provider_pending = "100000000";
  o.client_pending = "40000000";
  assert.deepEqual(kinds(o, "developer", 200), ["deliver", "withdraw"]);
  for (const status of ["Disputed", "Completed", "Terminated"]) {
    o.status = status;
    assert.deepEqual(kinds(o, "developer", 200), ["withdraw"]);
    assert.deepEqual(kinds(o, "client", 200), ["withdraw"]);
  }
});
test("only fixed resolver receives a dispute task; unrelated wallets receive no tasks or amounts", () => {
  const o = order();
  o.status = ["Disputed"];
  o.provider_pending = "100000000";
  assert.deepEqual(kinds(o, "resolver", 500), ["resolve"]);
  for (const wallet of ["", "stranger"]) {
    const context = workspaceState(o, wallet, 500);
    assert.deepEqual(context.tasks, []);
    assert.equal(context.pending, "0");
    assert.equal(context.role, "Visitor");
  }
});
test("same wallet has a project-specific role, not a global role selection", () => {
  const a = order(),
    b = order();
  b.config.client = "developer";
  b.config.provider = "other";
  b.status = ["Published"];
  assert.equal(workspaceState(a, "developer", 150).role, "Developer");
  assert.deepEqual(kinds(b, "developer", 150), ["fund"]);
});
test("canonical project tabs and legacy links resolve without treating new as a contract", () => {
  assert.equal(resolveRoute("/app/projects/new").kind, "create");
  assert.equal(resolveRoute("/app/projects").kind, "projects");
  assert.deepEqual(resolveRoute(projectPath("C123", "activity")), {
    kind: "order",
    id: "C123",
    confirming: false,
    tab: "activity",
  });
  assert.deepEqual(resolveRoute("/orders/C123/confirm"), {
    kind: "order",
    id: "C123",
    confirming: true,
    tab: "agreement",
  });
  assert.equal(resolveRoute("/projects").kind, "projects");
  assert.equal(resolveRoute("/create").kind, "create");
  assert.equal(resolveRoute("/app/projects/C123/invalid").kind, "missing");
});

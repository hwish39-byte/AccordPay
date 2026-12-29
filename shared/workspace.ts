import { state } from "./network.ts";

// Read-only presentation rules. These never authorize or execute a transaction.
export type WorkspaceOrder = {
  config: {
    provider: string;
    client: string;
    resolver: string;
    offer_expires_at: string;
    review_duration: string;
    grace_duration: string;
    stages: { amount: string; delivery_duration: string }[];
  };
  status: string | string[];
  current: number;
  stages: {
    state: string | string[];
    activated_at: string;
    submitted_at: string;
  }[];
  provider_pending: string;
  client_pending: string;
};
export type ProjectTask = {
  kind:
    | "fund"
    | "deliver"
    | "review"
    | "settle"
    | "terminate"
    | "resolve"
    | "withdraw";
  label: string;
  detail: string;
  deadline?: number;
};
export function workspaceRole(o: WorkspaceOrder, wallet: string) {
  if (!wallet) return "Visitor";
  if (wallet === o.config.provider) return "Developer";
  if (wallet === o.config.client) return "Client";
  if (wallet === o.config.resolver) return "Resolver";
  return "Visitor";
}
export function workspaceState(o: WorkspaceOrder, wallet: string, now: number) {
  const c = o.config,
    s = o.stages[o.current],
    role = workspaceRole(o, wallet);
  const status =
    state(o.status) === "Published" && now > Number(c.offer_expires_at)
      ? "Expired"
      : state(o.status);
  const phase = state(s.state);
  const tasks: ProjectTask[] = [];
  let owner = "No further stage action",
    next = "This project is closed. Assigned funds can still be withdrawn.";
  let deadline: number | undefined;
  let deadlineLabel = "";
  if (status === "Published") {
    owner = "Client";
    next =
      "The client reviews the fixed agreement and escrows the full project price.";
    deadline = Number(c.offer_expires_at);
    deadlineLabel = "Offer expires";
    if (role === "Client")
      tasks.push({
        kind: "fund",
        label: "Review & fund",
        detail: "Review the agreement before escrowing the full price.",
        deadline,
      });
  } else if (status === "Expired") {
    next =
      "The unpaid offer expired. The developer can create a new agreement.";
  } else if (status === "Withdrawn") {
    next = "The developer withdrew this unpaid offer. No payment is available.";
  } else if (status === "Disputed") {
    owner = "Resolver";
    next =
      "The fixed resolver must review the evidence and allocate the current milestone. There is no response deadline.";
    if (role === "Resolver")
      tasks.push({
        kind: "resolve",
        label: "Review dispute",
        detail:
          "Allocate the current stage; future stages refund to the client.",
      });
  } else if (status === "Active" && phase === "Submitted") {
    deadline = Number(s.submitted_at) + Number(c.review_duration);
    deadlineLabel = "Review deadline";
    if (now < deadline) {
      owner = "Client";
      next = "The client checks the delivery against the acceptance checklist.";
      if (role === "Client")
        tasks.push({
          kind: "review",
          label: "Review delivery",
          detail:
            "Inspect the submitted version before approving this milestone.",
          deadline,
        });
    } else {
      owner = "Developer";
      next =
        "The review window ended. The developer can send a settlement transaction.";
      if (role === "Developer")
        tasks.push({
          kind: "settle",
          label: "Settle after review",
          detail:
            "Expiry enables settlement; it has not moved funds automatically.",
        });
    }
  } else if (status === "Active" && phase === "Active") {
    deadline =
      Number(s.activated_at) +
      Number(c.stages[o.current].delivery_duration) +
      Number(c.grace_duration);
    deadlineLabel = "Delivery cutoff · including grace";
    if (now <= deadline) {
      owner = "Developer";
      next =
        "The developer submits the current milestone before the delivery cutoff.";
      if (role === "Developer")
        tasks.push({
          kind: "deliver",
          label: "Submit delivery",
          detail: "Add delivery links, a fixed version and a description.",
          deadline,
        });
    } else {
      owner = "Client";
      next =
        "Delivery and grace have elapsed. The client can terminate and assign the remaining refund.";
      if (role === "Client")
        tasks.push({
          kind: "terminate",
          label: "Review overdue project",
          detail: "Review the refund before terminating the remaining work.",
        });
    }
  }
  const pending =
    role === "Developer"
      ? o.provider_pending
      : role === "Client"
        ? o.client_pending
        : "0";
  if (BigInt(pending) > 0n)
    tasks.push({
      kind: "withdraw",
      label: "Withdraw assigned funds",
      detail: "Send a separate withdrawal to your fixed participant wallet.",
    });
  return {
    status,
    phase,
    role,
    owner,
    next,
    deadline,
    deadlineLabel,
    pending,
    tasks,
  };
}

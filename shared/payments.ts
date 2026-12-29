import { fundsModel, type Funds } from "./funds.ts";
import { state } from "./network.ts";
import { workspaceRole, type WorkspaceOrder } from "./workspace.ts";

export type PaymentActivity = {
  tx: string;
  kind: string;
  stage: string;
  order_id?: string;
};
export type PaymentSource = {
  id: string;
  title: string;
  unavailable?: boolean;
  order?: WorkspaceOrder &
    Partial<Funds> & { config: WorkspaceOrder["config"] & { token?: string } };
  activity?: PaymentActivity[];
  activityAvailable?: boolean;
};
export type PaymentProject = {
  id: string;
  title: string;
  role: ReturnType<typeof workspaceRole>;
  status: string;
  locked: string;
  pending: string;
  withdrawn: string;
  deposited: string;
  destination: string | null;
  token: string;
  stageCount: number;
  activity: PaymentActivity[];
  activityAvailable: boolean;
};
export function paymentProject(
  source: PaymentSource,
  wallet: string,
  token: string,
): PaymentProject {
  if (!wallet || !token || source.unavailable || !source.order)
    throw Error("Project balance is unavailable");
  const o = source.order,
    c = o.config,
    role = workspaceRole(o, wallet);
  if (
    role === "Visitor" ||
    new Set([c.provider, c.client, c.resolver]).size !== 3
  )
    throw Error("This wallet is not a fixed participant");
  if (c.token !== token)
    throw Error("Project asset does not match the configured DemoUSD asset");
  const status = state(o.status);
  if (
    ![
      "Published",
      "Withdrawn",
      "Active",
      "Disputed",
      "Completed",
      "Terminated",
    ].includes(status)
  )
    throw Error("Project status could not be verified");
  const model = fundsModel(o as Funds);
  const pending =
    role === "Developer"
      ? o.provider_pending
      : role === "Client"
        ? o.client_pending
        : "0";
  const withdrawn =
    role === "Developer"
      ? o.provider_withdrawn!
      : role === "Client"
        ? o.client_withdrawn!
        : "0";
  return {
    id: source.id,
    title: source.title,
    role,
    status,
    locked: o.locked!,
    pending,
    withdrawn,
    deposited: model.deposited.toString(),
    destination:
      role === "Developer" ? c.provider : role === "Client" ? c.client : null,
    token,
    stageCount: o.stages.length,
    activity: Array.isArray(source.activity) ? source.activity : [],
    activityAvailable:
      !!source.activityAvailable && Array.isArray(source.activity),
  };
}
export function aggregatePayments(
  sources: PaymentSource[],
  wallet: string,
  token: string,
) {
  const groups = new Map<string, PaymentSource[]>();
  for (const source of sources)
    groups.set(source.id, [...(groups.get(source.id) || []), source]);
  const projects: PaymentProject[] = [];
  const unavailable: { id: string; title: string; reason: string }[] = [];
  for (const [id, group] of groups) {
    try {
      if (group.length !== 1)
        throw Error("Duplicate project entries; refresh the project index");
      projects.push(paymentProject(group[0], wallet, token));
    } catch (e) {
      unavailable.push({
        id,
        title: group[0].title,
        reason: (e as Error).message,
      });
    }
  }
  const totals = {
    locked: 0n,
    pending: 0n,
    withdrawn: 0n,
    servicePending: 0n,
    refundPending: 0n,
    serviceWithdrawn: 0n,
    refundWithdrawn: 0n,
  };
  for (const project of projects) {
    totals.locked += BigInt(project.locked);
    totals.pending += BigInt(project.pending);
    totals.withdrawn += BigInt(project.withdrawn);
    if (project.role === "Developer") {
      totals.servicePending += BigInt(project.pending);
      totals.serviceWithdrawn += BigInt(project.withdrawn);
    }
    if (project.role === "Client") {
      totals.refundPending += BigInt(project.pending);
      totals.refundWithdrawn += BigInt(project.withdrawn);
    }
  }
  return {
    projects,
    unavailable,
    totals,
    complete: unavailable.length === 0,
    projectCount: groups.size,
  };
}
export const paymentEventLabels: Record<
  string,
  { type: "deposit" | "allocation" | "withdrawal"; label: string }
> = {
  fund: { type: "deposit", label: "Client funded escrow" },
  approve: { type: "allocation", label: "Milestone approved" },
  settle_after_review: {
    type: "allocation",
    label: "Review timeout settlement",
  },
  terminate_overdue: { type: "allocation", label: "Overdue refund assigned" },
  resolve_dispute: { type: "allocation", label: "Dispute allocation assigned" },
  withdraw: {
    type: "withdrawal",
    label: "Participant withdrew assigned funds",
  },
};
export function indexedPayments(projects: PaymentProject[]) {
  const entries: {
    key: string;
    project: PaymentProject;
    tx: string;
    type: string;
    label: string;
    stage: string;
  }[] = [];
  const seen = new Set<string>();
  let invalid = 0;
  for (const project of projects)
    for (const activity of project.activity) {
      if (!activity || typeof activity !== "object") {
        invalid++;
        continue;
      }
      if (!Object.hasOwn(paymentEventLabels, activity.kind)) continue;
      const event = paymentEventLabels[activity.kind];
      if (!event) continue;
      if (
        !/^[a-f0-9]{64}$/.test(activity.tx) ||
        (activity.order_id && activity.order_id !== project.id)
      ) {
        invalid++;
        continue;
      }
      const key = project.id + ":" + activity.tx;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({
        key,
        project,
        tx: activity.tx,
        ...event,
        stage:
          event.type === "deposit"
            ? "All milestones"
            : event.type === "withdrawal"
              ? "Project balance"
              : /^(0|[1-9][0-9]*)$/.test(activity.stage) &&
                  Number.isSafeInteger(Number(activity.stage)) &&
                  Number(activity.stage) < project.stageCount
                ? `Milestone ${Number(activity.stage) + 1}${activity.kind === "terminate_overdue" ? " onward" : activity.kind === "resolve_dispute" ? " + future refunds" : ""}`
                : "Stage not indexed",
      });
    }
  return { entries, invalid };
}

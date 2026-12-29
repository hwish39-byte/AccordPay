import { StrKey, scValToNative } from "@stellar/stellar-sdk";
import { confirmedInvocation } from "./confirmed.ts";
import { digest, matchTerms } from "../shared/snapshot.ts";
import { state } from "../shared/network.ts";
import type { Store } from "./store.ts";

const eventNames: Record<string, string> = {
  approve: "MilestoneSettled",
  settle_after_review: "MilestoneSettled",
  submit_delivery: "DeliverySubmitted",
  raise_dispute: "DisputeRaised",
  resolve_dispute: "OrderTerminated",
  terminate_overdue: "OrderTerminated",
  withdraw: "WithdrawalCompleted",
  withdraw_offer: "OfferWithdrawn",
};
// The existing settlement event publishes the NEW current index. Decode its
// transaction-time status before converting it to the stage being settled.
export function historicalStage(
  result: any,
  operation: ReturnType<typeof confirmedInvocation>,
  order: any,
): string {
  if (operation.method === "deploy" || operation.method === "fund") return "0";
  const materialField = {
    submit_delivery: "delivery_hash",
    raise_dispute: "dispute_hash",
    resolve_dispute: "decision_hash",
  }[operation.method];
  if (materialField) {
    const i = order.stages.findIndex(
      (s: any) => s[materialField] && operation.args.includes(s[materialField]),
    );
    if (i >= 0) return String(i);
  }
  const meta = result.resultMetaXdr;
  const events = [
    ...(result.events?.contractEventsXdr || []).flat(),
    ...(meta?.type === "v3" ? meta.value.sorobanMeta?.events || [] : []),
    ...(meta?.type === "v4"
      ? meta.value.operations.flatMap((o: any) => o.events || [])
      : []),
  ];
  for (const event of events) {
    if (
      event.type?.name !== "contract" &&
      event.type?.toString() !== "contract"
    )
      continue;
    if (
      !event.contractId ||
      StrKey.encodeContract(event.contractId.value) !== operation.id ||
      event.body.type !== "v0"
    )
      continue;
    const topics = event.body.value.topics.map((t: any) => scValToNative(t));
    if (topics[0] !== eventNames[operation.method]) continue;
    let stage = Number(topics[1]);
    const payload = scValToNative(event.body.value.data);
    if (
      ["approve", "settle_after_review"].includes(operation.method) &&
      state(payload[0]) === "Active"
    )
      stage--;
    if (
      Number.isSafeInteger(stage) &&
      stage >= 0 &&
      stage < order.stages.length
    )
      return String(stage);
  }
  // No inference from today's current: missing historic information is explicit.
  return "unknown";
}

export function recoveryService(
  store: Store,
  chain: {
    read: (id: string) => Promise<any>;
    getTransaction: (hash: string) => Promise<any>;
  },
) {
  async function participant(id: string, address: string) {
    const o = await chain.read(id);
    if (
      ![o.config.provider, o.config.client, o.config.resolver].includes(address)
    )
      throw Error("Access denied");
    return o;
  }
  async function receipt(id: string, tx: string, address: string) {
    const result = await chain.getTransaction(tx);
    if (result.status !== "SUCCESS")
      throw Error(
        "Successful receipt unavailable. RPC history may be unavailable or outside retention; index task retained. Do not repeat the funds action.",
      );
    const op = confirmedInvocation(result);
    const o = await participant(id, address);
    if (
      op.id !== id ||
      ![o.config.provider, o.config.client, o.config.resolver].includes(
        op.source,
      )
    )
      throw Error("Transaction does not belong to this order");
    return { result, op, o };
  }
  return {
    async recover(id: string, address: string) {
      const o = await participant(id, address);
      const t = store.raw(o.config.terms_hash);
      matchTerms(t, o, await digest(t));
      store.register(id, t, o.config.terms_hash);
      return {
        ok: true,
        discoveryOnly: true,
        message:
          "Order discovery index restored. Missing transaction and material associations require the retained synchronization tasks and original receipts; they were not recreated by this action.",
      };
    },
    async record(id: string, tx: string, address: string) {
      const { result, op, o } = await receipt(id, tx, address);
      const stage = historicalStage(result, op, o);
      store.link(id, o.config.terms_hash, tx, op.method, stage);
      return { ok: true, stage };
    },
    async sync(id: string, hash: string, tx: string, address: string) {
      const { op, o } = await receipt(id, tx, address);
      const s = store.raw(hash);
      if ((await digest(s)) !== hash) throw Error("Hash mismatch");
      if (s.kind === "terms") {
        if (op.method !== "deploy" || op.source !== o.config.provider)
          throw Error("Wrong deployment");
        matchTerms(s, o, hash);
        store.register(id, s, hash);
        store.link(id, hash, tx, "terms", "0");
      } else {
        const key = {
          delivery: "delivery_hash",
          dispute: "dispute_hash",
          decision: "decision_hash",
        }[s.kind as "delivery" | "dispute" | "decision"];
        const method = {
          delivery: "submit_delivery",
          dispute: "raise_dispute",
          decision: "resolve_dispute",
        }[s.kind as "delivery" | "dispute" | "decision"];
        if (
          !key ||
          op.method !== method ||
          s.order !== id ||
          op.source !== s.author ||
          !op.args.includes(hash) ||
          o.stages[Number(s.stage)]?.[key] !== hash
        )
          throw Error("Snapshot not recorded by this transaction on chain");
        store.link(id, hash, tx, s.kind, s.stage);
      }
      return { ok: true };
    },
  };
}

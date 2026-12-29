import { NETWORK } from "../../../shared/network.ts";
import { draftIdValid } from "../../../shared/project-drafts.ts";

export type Pending = {
  hash: string;
  address: string;
  id?: string;
  snapshot?: string;
  method: string;
  expires: number;
  draftId?: string;
};
export type SyncJob = Pending & {
  id: string;
  syncDone: boolean;
  recordDone: boolean;
  error?: string;
};
type Journal = {
  version: 1;
  network: string;
  pending: Pending | null;
  jobs: SyncJob[];
};
export type RecoveryState = Journal & { issue: string; raw: string | null };
type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const KEY = "accord.recovery";
const LEGACY = "accord.pending";
const methods = new Set([
  "deploy",
  "enable_asset",
  "fund",
  "approve",
  "withdraw_offer",
  "submit_delivery",
  "raise_dispute",
  "resolve_dispute",
  "withdraw",
  "settle_after_review",
  "terminate_overdue",
]);
const hash = (v: unknown) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const address = (v: unknown, prefix: string) =>
  typeof v === "string" && new RegExp(`^${prefix}[A-Z2-7]{55}$`).test(v);
export function validPending(p: any): p is Pending {
  return (
    !!p &&
    typeof p === "object" &&
    hash(p.hash) &&
    address(p.address, "G") &&
    methods.has(p.method) &&
    Number.isSafeInteger(p.expires) &&
    p.expires > 0 &&
    (p.draftId === undefined ||
      (p.method === "deploy" && draftIdValid(p.draftId))) &&
    (p.id === undefined || address(p.id, "C")) &&
    (p.snapshot === undefined || hash(p.snapshot)) &&
    (p.method === "deploy"
      ? hash(p.snapshot)
      : p.method === "enable_asset" || address(p.id, "C"))
  );
}
const empty = (): Journal => ({
  version: 1,
  network: NETWORK,
  pending: null,
  jobs: [],
});
function parseJournal(raw: string): Journal {
  const v = JSON.parse(raw);
  if (
    v?.version !== 1 ||
    v.network !== NETWORK ||
    !(v.pending === null || validPending(v.pending)) ||
    !Array.isArray(v.jobs) ||
    v.jobs.some(
      (j: any) =>
        !address(j?.id, "C") ||
        typeof j.syncDone !== "boolean" ||
        typeof j.recordDone !== "boolean" ||
        (j.error !== undefined && typeof j.error !== "string") ||
        !validPending(j),
    ) ||
    new Set(v.jobs.map((j: SyncJob) => j.hash)).size !== v.jobs.length
  )
    throw Error("Unsupported or malformed transaction journal");
  return v;
}

// One atomic journal write moves SUCCESS from pending to the synchronization queue.
// Invalid originals stay untouched. No keys, sessions or signed XDR are stored here.
export class RecoveryJournal {
  state: RecoveryState = { ...empty(), issue: "", raw: null };
  listeners = new Set<() => void>();
  private stored: string | null = null;
  constructor(private storage: () => StorageLike = () => localStorage) {
    this.reload();
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.state;
  private publish(next: RecoveryState) {
    this.state = next;
    this.listeners.forEach((fn) => fn());
  }
  reload = () => {
    let raw: string | null = null;
    try {
      const s = this.storage();
      raw = s.getItem(KEY);
      this.stored = raw;
      if (raw !== null) {
        this.publish({ ...parseJournal(raw), issue: "", raw: null });
        return;
      }
      raw = s.getItem(LEGACY);
      const old = raw === null ? null : JSON.parse(raw);
      if (old === null && (this.state.pending || this.state.jobs.length)) {
        raw = JSON.stringify(this.document());
        throw Error(
          "Stored journal disappeared; the in-memory original is retained for recovery",
        );
      }
      if (old !== null && !validPending(old))
        throw Error("Malformed legacy pending record");
      this.publish({ ...empty(), pending: old, issue: "", raw: null });
      // Migration is committed before deleting the legacy key.
      if (old) this.commit({ ...empty(), pending: old });
    } catch (e) {
      this.publish({
        ...this.state,
        issue: `${(e as Error).message}. Funds actions are paused until the original record can be checked.`,
        raw,
      });
    }
  };
  private commit(next: Journal) {
    try {
      const raw = JSON.stringify(next);
      const s = this.storage();
      if (s.getItem(KEY) !== this.stored)
        throw Error(
          "Transaction journal changed in another tab; reload storage before continuing",
        );
      s.setItem(KEY, raw);
      if (s.getItem(KEY) !== raw)
        throw Error("Transaction journal readback failed");
      this.stored = raw;
      this.publish({ ...next, issue: "", raw: null });
      // A failed cleanup is reported, never interpreted as a failed transaction.
      s.removeItem(LEGACY);
    } catch (e) {
      this.publish({
        ...next,
        issue: `Transaction storage unavailable: ${(e as Error).message}. Retry storage before any funds action.`,
        raw: this.state.raw,
      });
      throw e;
    }
  }
  assertWritable() {
    if (this.state.issue) throw Error(this.state.issue);
    this.commit(this.document());
  }
  private document(): Journal {
    const { version, network, pending, jobs } = this.state;
    return { version, network, pending, jobs };
  }
  setPending(p: Pending) {
    if (!validPending(p)) throw Error("Invalid pending transaction metadata");
    if (this.state.issue || this.state.pending)
      throw Error("Resolve the original transaction record first");
    this.commit({ ...this.document(), pending: p });
  }
  clearPending(expectedHash: string) {
    if (this.state.pending?.hash !== expectedHash) return;
    this.commit({ ...this.document(), pending: null });
  }
  confirmed(p: Pending, id?: string) {
    // A delayed duplicate query must never release a newer pending transaction.
    if (this.state.pending?.hash !== p.hash) return;
    if (p.method !== "enable_asset" && !address(id, "C"))
      throw Error(
        "Confirmed order address unavailable; keep querying the original transaction",
      );
    const jobs = [...this.state.jobs];
    if (id && !jobs.some((j) => j.hash === p.hash))
      jobs.push({ ...p, id, syncDone: !p.snapshot, recordDone: false });
    this.commit({ ...this.document(), pending: null, jobs });
  }
  updateJob(job: SyncJob) {
    this.commit({
      ...this.document(),
      jobs: this.state.jobs
        .map((j) =>
          j.hash === job.hash
            ? {
                ...job,
                syncDone: j.syncDone || job.syncDone,
                recordDone: j.recordDone || job.recordDone,
              }
            : j,
        )
        .filter((j) => !(j.syncDone && j.recordDone)),
    });
  }
  restore(raw: string) {
    const parsed = JSON.parse(raw);
    const next =
      parsed?.version !== undefined
        ? parseJournal(raw)
        : validPending(parsed)
          ? { ...empty(), pending: parsed, jobs: this.state.jobs }
          : null;
    // A disappeared, previously known SUCCESS-only queue may be restored from
    // its exact in-memory export. An arbitrary empty/queue-only replacement
    // must not release an unknown transaction from a corrupt record.
    const knownQueueOnly =
      next &&
      next.pending === null &&
      next.jobs.length > 0 &&
      this.state.pending === null &&
      this.state.jobs.length > 0 &&
      this.state.raw === JSON.stringify(this.document()) &&
      JSON.stringify(next) === this.state.raw;
    if (!next || (!next.pending && !knownQueueOnly))
      throw Error(
        "Provide the original valid pending transaction, not an empty journal or a new transaction",
      );
    next.jobs = [
      ...this.state.jobs,
      ...next.jobs.filter(
        (j) => !this.state.jobs.some((old) => old.hash === j.hash),
      ),
    ];
    // Back up quarantined bytes before replacement; a failed backup blocks replacement.
    if (this.state.raw !== null)
      this.storage().setItem("accord.recovery.quarantine", this.state.raw);
    this.commit(next);
  }
}

export async function synchronizeJob(
  journal: RecoveryJournal,
  job: SyncJob,
  wallet: string,
  request: (path: string, body?: unknown) => Promise<any>,
) {
  if (!wallet || wallet !== job.address)
    throw Error(
      "Connect and log in with the original transaction wallet to recover its index",
    );
  let next: SyncJob = { ...job, error: undefined };
  try {
    // Register terms first, including when the order index was never created.
    await request("/recover", { id: job.id });
    if (!next.syncDone) {
      await request("/sync", { id: job.id, hash: job.snapshot, tx: job.hash });
      next.syncDone = true;
      journal.updateJob(next);
    }
    if (!next.recordDone) {
      await request("/record", { id: job.id, tx: job.hash });
      next.recordDone = true;
      journal.updateJob(next);
    }
  } catch (e) {
    next.error = (e as Error).message;
    journal.updateJob(next);
    throw e;
  }
}

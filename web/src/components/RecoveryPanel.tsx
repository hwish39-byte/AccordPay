import { useState } from "react";
import {
  type RecoveryJournal,
  type RecoveryState,
  type SyncJob,
} from "../lib/recovery.ts";
import { txLink } from "../lib/format.ts";
export default function RecoveryPanel({
  journal,
  state,
  wallet,
  busy,
  check,
  retry,
  run,
}: {
  journal: RecoveryJournal;
  state: RecoveryState;
  wallet: string;
  busy: boolean;
  check: () => Promise<void>;
  retry: (j: SyncJob) => Promise<void>;
  run: (fn: () => Promise<any>) => Promise<void>;
}) {
  const [record, setRecord] = useState("");
  return (
    <>
      {state.issue && (
        <section className="alert" role="alert">
          <h2>Transaction record needs recovery</h2>
          <p>{state.issue}</p>
          <p>
            Public pages remain available. No unknown transaction is treated as
            failed. Restore the original record and query its receipt to release
            the funds-action block.
          </p>
          <button disabled={busy} onClick={() => journal.reload()}>
            Retry storage
          </button>
          {state.raw !== null && (
            <a
              className="button-link secondary"
              download="accordpay-quarantined-record.txt"
              href={
                "data:text/plain;charset=utf-8," + encodeURIComponent(state.raw)
              }
            >
              Download quarantined record
            </a>
          )}
          <details>
            <summary>Restore original transaction metadata</summary>
            <label className="field">
              Original pending JSON or version 1 journal
              <textarea
                value={record}
                onChange={(e) => setRecord(e.target.value)}
              />
            </label>
            <button
              disabled={busy || !record.trim()}
              onClick={() => run(async () => journal.restore(record))}
            >
              Restore original record
            </button>
          </details>
        </section>
      )}
      {state.pending && (
        <div className="pending">
          <strong>Result pending confirmation</strong>
          <span>{state.pending.method}</span>
          <a href={txLink(state.pending.hash)} target="_blank" rel="noreferrer">
            View transaction ↗
          </a>
          <button disabled={busy || !!state.issue} onClick={() => run(check)}>
            Query original transaction
          </button>
        </div>
      )}
      {state.jobs.length > 0 && (
        <section
          className="panel recovery-jobs"
          aria-label="Index recovery tasks"
        >
          <h2>Confirmed on chain · index synchronization pending</h2>
          <p>
            These retries only repair document and activity links. They never
            sign or send a funds transaction. Independent funds actions remain
            available.
          </p>
          {state.jobs.map((j) => (
            <article key={j.hash}>
              <p>
                <a href={"/orders/" + j.id}>
                  {j.method} · {j.id}
                </a>
              </p>
              <a href={txLink(j.hash)} target="_blank" rel="noreferrer">
                Original confirmed transaction ↗
              </a>
              <p>
                Documents: {j.syncDone ? "done / not required" : "pending"} ·
                Activity: {j.recordDone ? "done" : "pending"}
              </p>
              {j.error && <p role="status">{j.error}</p>}
              {wallet !== j.address && (
                <p>
                  Log in with the original transaction wallet {j.address} to
                  retry. The task is retained.
                </p>
              )}
              <button
                disabled={busy || !!state.issue || wallet !== j.address}
                onClick={() => run(() => retry(j))}
              >
                Retry index synchronization
              </button>
            </article>
          ))}
        </section>
      )}
    </>
  );
}

import { useEffect, useRef, useState } from "react";
import {
  aggregatePayments,
  indexedPayments,
  paymentProject,
  type PaymentProject,
} from "../../../shared/payments.ts";
import { display } from "../../../shared/amounts.ts";
import { useProjects } from "../lib/use-projects.ts";
import { api } from "../lib/api.ts";
import { short, txLink } from "../lib/format.ts";
import { projectPath } from "../routes.ts";
import OpenProject from "../components/OpenProject.tsx";

function ReceiptCheck({ tx }: { tx: string }) {
  const [result, setResult] = useState(""),
    [checking, setChecking] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function check() {
    setChecking(true);
    try {
      const receipt = await api("/transactions/" + tx);
      if (!alive.current) return;
      setResult(
        receipt.status === "SUCCESS"
          ? `Receipt confirmed${Number.isSafeInteger(receipt.ledger) ? " · ledger " + receipt.ledger : ""}`
          : receipt.status === "NOT_FOUND"
            ? "Receipt not available in current RPC history. This does not change project balances."
            : receipt.status === "FAILED"
              ? "RPC reports a failed receipt. Inspect the transaction; balances still come from the project read."
              : "Receipt is not confirmed by this query.",
      );
    } catch (e) {
      if (alive.current)
        setResult("Receipt query unavailable. " + (e as Error).message);
    } finally {
      if (alive.current) setChecking(false);
    }
  }
  return (
    <div className="receipt-check">
      <a
        className="inline-link"
        href={txLink(tx)}
        target="_blank"
        rel="noreferrer"
      >
        {short(tx)} ↗
      </a>
      <button className="text" disabled={checking} onClick={check}>
        {checking ? "Checking receipt…" : "Check receipt"}
      </button>
      {result && <p role="status">{result}</p>}
    </div>
  );
}

type Selection = Pick<
  PaymentProject,
  "id" | "title" | "role" | "pending" | "destination" | "token"
> & { wallet: string };
export default function Payments({
  wallet,
  config,
  refresh,
  setRefresh,
  go,
  run,
  connect,
  busy,
  transact,
}: any) {
  const { rows, loading, failure, syncedAt } = useProjects(wallet, refresh);
  const knownToken = useRef("");
  if (config?.token) knownToken.current = config.token;
  const token = config?.token || knownToken.current;
  const [filter, setFilter] = useState("all"),
    [role, setRole] = useState("all"),
    [search, setSearch] = useState("");
  const [eventType, setEventType] = useState("all");
  const [selected, setSelected] = useState<Selection | null>(null),
    [accepted, setAccepted] = useState(false),
    [processing, setProcessing] = useState(false),
    [message, setMessage] = useState(""),
    [actionError, setActionError] = useState("");
  const alive = useRef(true),
    selectionRef = useRef(selected);
  selectionRef.current = selected;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const ready = !!wallet && !!token && !loading && !failure;
  const model = aggregatePayments(ready ? rows : [], wallet, token);
  const known =
    ready && (model.projects.length > 0 || model.projectCount === 0);
  const scoped = model.projects.filter(
    (p) =>
      (role === "all" || p.role === role) &&
      (!search.trim() ||
        `${p.title} ${p.id}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())),
  );
  const visible = scoped
    .filter(
      (p) =>
        filter === "all" ||
        (filter === "ready"
          ? BigInt(p.pending) > 0n
          : BigInt(p.withdrawn) > 0n),
    )
    .sort(
      (a, b) =>
        Number(BigInt(b.pending) > 0n) - Number(BigInt(a.pending) > 0n) ||
        a.title.localeCompare(b.title),
    );
  const activity = indexedPayments(scoped);
  const events = activity.entries.filter(
    (e) => eventType === "all" || e.type === eventType,
  );
  const activityMissing = model.projects.filter(
    (p) => !p.activityAvailable,
  ).length;
  const current = selected && model.projects.find((p) => p.id === selected.id);
  const matching =
    !!selected &&
    ready &&
    current?.pending === selected.pending &&
    current?.destination === selected.destination &&
    current?.role === selected.role &&
    current?.token === selected.token &&
    selected.wallet === wallet &&
    BigInt(selected.pending) > 0n;
  function choose(project: PaymentProject) {
    setSelected({ ...project, wallet });
    setAccepted(false);
    setMessage("");
    setActionError("");
    requestAnimationFrame(() =>
      document
        .getElementById("payment-withdrawal-review")
        ?.scrollIntoView({ block: "start" }),
    );
  }
  async function withdraw() {
    if (!selected || !accepted || !matching || busy || processing) return;
    const selection = selected;
    setProcessing(true);
    setActionError("");
    setMessage("");
    const same = () => alive.current && selectionRef.current === selection;
    try {
      const data = await api("/orders/" + selection.id);
      if (!same()) return;
      const latest = paymentProject(
        { id: selection.id, title: selection.title, order: data.order },
        selection.wallet,
        selection.token,
      );
      if (
        latest.pending !== selection.pending ||
        latest.destination !== selection.destination ||
        latest.role !== selection.role ||
        BigInt(latest.pending) === 0n
      ) {
        setAccepted(false);
        setSelected({ ...latest, wallet: selection.wallet });
        setMessage(
          "Assigned balance or role changed. Review the current project balance again before signing.",
        );
        setRefresh((n: number) => n + 1);
        return;
      }
      if (!same()) return;
      const result = await transact("withdraw", { id: selection.id });
      if (!alive.current) return;
      setAccepted(false);
      if (result === "confirmed") {
        setSelected(null);
        setMessage(
          "Withdrawal confirmed. Project balances are being read again.",
        );
      } else
        setMessage(
          "Withdrawal result is not confirmed. Query the original transaction above before any new action.",
        );
    } catch (e) {
      if (same()) {
        setAccepted(false);
        setActionError((e as Error).message);
      }
    } finally {
      if (alive.current) setProcessing(false);
    }
  }
  return (
    <div className="payments-page">
      <div className="workspace-title">
        <div>
          <p className="eyebrow">FUNDS · STELLAR TESTNET</p>
          <h1>Know where your funds stand.</h1>
          <p>
            Follow escrow, your assigned funds and completed withdrawals across
            projects.
          </p>
        </div>
        {wallet && (
          <button
            className="secondary"
            disabled={loading || busy || processing}
            onClick={() => setRefresh((n: number) => n + 1)}
          >
            Refresh funds
          </button>
        )}
      </div>
      {!wallet ? (
        <section className="panel workspace-welcome">
          <p className="eyebrow">YOUR PROJECT FUNDS</p>
          <h2>Connect to see your funds.</h2>
          <p>
            Use a participant wallet to review assigned service payments or
            refunds. Signing in does not withdraw funds.
          </p>
          <button disabled={busy} onClick={() => run(connect)}>
            Connect wallet to view funds
          </button>
        </section>
      ) : (
        <>
          {loading && <p role="status">Reading project balances…</p>}
          {failure && (
            <div className="alert" role="alert">
              <p>Funds could not be refreshed. {failure}</p>
              <button
                className="secondary"
                onClick={() => setRefresh((n: number) => n + 1)}
              >
                Retry funds read
              </button>
            </div>
          )}
          {!loading && !failure && !token && (
            <p className="warning">
              The fixed asset configuration is unavailable. Reconnect your
              wallet before reviewing funds.
            </p>
          )}
          {ready && (
            <p className="sync-note">
              Last read: {syncedAt}. {model.projects.length} of{" "}
              {model.projectCount} indexed project balances verified. Totals
              cover these projects, not your wallet balance or projects missing
              from the index.
            </p>
          )}
          {ready && !model.complete && (
            <p className="warning" role="status">
              Some balances could not be verified. Figures are known subtotals
              only; unavailable projects are listed below.
            </p>
          )}
          <section className="payment-totals" aria-label="Funds summary">
            <article className="payment-total assigned">
              <p className="eyebrow">
                {ready && !model.complete
                  ? "KNOWN SUBTOTAL · YOUR ASSIGNED FUNDS"
                  : "YOUR ASSIGNED FUNDS"}
              </p>
              <h2>Ready to withdraw</h2>
              <strong data-testid="payments-total-pending">
                {known ? display(model.totals.pending.toString()) : "—"}
                <small> DemoUSD</small>
              </strong>
              <p>
                Service payments{" "}
                {known ? display(model.totals.servicePending.toString()) : "—"}{" "}
                · Refunds{" "}
                {known ? display(model.totals.refundPending.toString()) : "—"}
              </p>
              <small>One project and one signature at a time.</small>
            </article>
            <article className="payment-total">
              <p className="eyebrow">
                {ready && !model.complete
                  ? "KNOWN SUBTOTAL · PROJECT ESCROW"
                  : "PROJECT ESCROW"}
              </p>
              <h2>Unallocated escrow</h2>
              <strong data-testid="payments-total-locked">
                {known ? display(model.totals.locked.toString()) : "—"}
                <small> DemoUSD</small>
              </strong>
              <p>
                Funds still subject to project delivery, review or dispute
                rules.
              </p>
              <small>
                Across your participant projects; not a personal spendable
                balance.
              </small>
            </article>
            <article className="payment-total">
              <p className="eyebrow">
                {ready && !model.complete
                  ? "KNOWN SUBTOTAL · YOUR WITHDRAWALS"
                  : "YOUR WITHDRAWALS"}
              </p>
              <h2>Withdrawn to your wallet</h2>
              <strong data-testid="payments-total-withdrawn">
                {known ? display(model.totals.withdrawn.toString()) : "—"}
                <small> DemoUSD</small>
              </strong>
              <p>
                Service payments{" "}
                {known
                  ? display(model.totals.serviceWithdrawn.toString())
                  : "—"}{" "}
                · Refunds{" "}
                {known ? display(model.totals.refundWithdrawn.toString()) : "—"}
              </p>
              <small>
                Cumulative project withdrawals, not your current wallet balance.
              </small>
            </article>
          </section>
          {message && (
            <p role="status" className="notice">
              {message}
            </p>
          )}
          {selected && (
            <section
              className="panel payment-review"
              id="payment-withdrawal-review"
              aria-label="Withdrawal review"
            >
              <div className="section-heading">
                <h2>Review this withdrawal</h2>
                <button
                  className="text"
                  disabled={processing || busy}
                  onClick={() => {
                    setSelected(null);
                    setAccepted(false);
                    setActionError("");
                  }}
                >
                  Close review
                </button>
              </div>
              <h3>{selected.title}</h3>
              <dl className="withdrawal-facts">
                <div>
                  <dt>Latest reviewed amount</dt>
                  <dd>{display(selected.pending)} DemoUSD</dd>
                </div>
                <div>
                  <dt>Your role</dt>
                  <dd>{selected.role}</dd>
                </div>
                <div>
                  <dt>Fixed destination</dt>
                  <dd>
                    <code>{selected.destination}</code>
                  </dd>
                </div>
                <div>
                  <dt>Project contract</dt>
                  <dd>
                    <a className="inline-link" href={projectPath(selected.id)}>
                      {short(selected.id)} ↗
                    </a>
                  </dd>
                </div>
              </dl>
              <p>
                This transaction withdraws the full assigned balance of this
                project at execution. The displayed amount is from the last
                read. The contract sends it only to your fixed participant
                wallet.
              </p>
              {!matching && !processing && (
                <p className="warning">
                  This review is not current. Finish the project read or reopen
                  the withdrawal from the latest balance below.
                </p>
              )}
              {actionError && (
                <p role="alert" className="alert">
                  {actionError}
                </p>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={accepted}
                  disabled={!matching || busy || processing}
                  onChange={(e) => setAccepted(e.target.checked)}
                />
                Withdraw this project’s full assigned balance to the fixed
                wallet shown above.
              </label>
              <div className="cta-row">
                <button
                  disabled={!matching || !accepted || busy || processing}
                  onClick={withdraw}
                >
                  {processing ? "Preparing withdrawal…" : "Sign withdrawal"}
                </button>
                <a
                  className="inline-link"
                  href={projectPath(selected.id) + "#withdrawal"}
                >
                  Open project withdrawal →
                </a>
              </div>
            </section>
          )}
          <section className="panel payment-projects">
            <div className="section-heading">
              <h2>Funds by project</h2>
              <span className="muted">All amounts in DemoUSD</span>
            </div>
            <div className="payment-filters">
              <div role="group" aria-label="Project fund views">
                {[
                  ["all", "All projects"],
                  ["ready", "Ready to withdraw"],
                  ["withdrawn", "Previously withdrawn"],
                ].map(([value, label]) => (
                  <button
                    className={filter === value ? "" : "secondary"}
                    aria-pressed={filter === value}
                    key={value}
                    onClick={() => setFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label>
                Role
                <select
                  aria-label="Filter funds by role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  {["all", "Developer", "Client", "Resolver"].map((r) => (
                    <option value={r} key={r}>
                      {r === "all" ? "All roles" : r}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Project
                <input
                  aria-label="Search fund projects"
                  placeholder="Project name or contract"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>
            <p className="draft-storage-note">
              Filters affect project rows and activity. The summary above always
              covers all verified project reads.
            </p>
            {!ready ? (
              <p className="quiet-state">
                Project amounts and withdrawal actions appear after a successful
                read.
              </p>
            ) : model.projectCount > 0 && model.projects.length === 0 ? (
              <p className="quiet-state">
                Project balances are unavailable. Refresh to verify funds before
                withdrawing.
              </p>
            ) : !visible.length ? (
              <p className="quiet-state">
                {model.projectCount === 0
                  ? "No indexed projects for this wallet. Open a known project below if one is missing."
                  : "No verified projects match this view."}
              </p>
            ) : (
              <div className="payment-table-wrap">
                <table className="payment-table">
                  <thead>
                    <tr>
                      <th>Project / your role</th>
                      <th>Unallocated escrow</th>
                      <th>Your assigned funds</th>
                      <th>Your withdrawals</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((project) => (
                      <tr key={project.id} data-project-id={project.id}>
                        <td>
                          <a
                            className="fund-project-title"
                            href={projectPath(project.id)}
                          >
                            {project.title}
                          </a>
                          <small>
                            {project.role} ·{" "}
                            {project.status === "Withdrawn"
                              ? "Offer withdrawn"
                              : project.status}
                          </small>
                          <code>{short(project.id)}</code>
                        </td>
                        <td>{display(project.locked)}</td>
                        <td>
                          {display(project.pending)}
                          <small>
                            {project.role === "Developer"
                              ? "Service payment"
                              : project.role === "Client"
                                ? "Refund"
                                : "No personal withdrawal role"}
                          </small>
                        </td>
                        <td>{display(project.withdrawn)}</td>
                        <td>
                          {BigInt(project.pending) > 0n ? (
                            <button
                              disabled={busy || processing}
                              onClick={() => choose(project)}
                            >
                              Review withdrawal
                            </button>
                          ) : (
                            <a
                              className="inline-link"
                              href={projectPath(project.id)}
                            >
                              View project →
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          {ready && model.unavailable.length > 0 && (
            <section className="panel unavailable-balances">
              <h2>Unavailable projects</h2>
              <p>
                These projects are excluded from the totals. No unavailable
                amount is treated as zero.
              </p>
              {model.unavailable.map((project) => (
                <article key={project.id}>
                  <a className="inline-link" href={projectPath(project.id)}>
                    {project.title}
                  </a>
                  <p>{project.reason}</p>
                </article>
              ))}
            </section>
          )}
          <section className="panel payment-activity">
            <div className="section-heading">
              <h2>Recorded funds activity</h2>
              <label>
                Show
                <select
                  aria-label="Filter funds activity"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                >
                  <option value="all">All funds events</option>
                  <option value="deposit">Deposits</option>
                  <option value="allocation">Allocations</option>
                  <option value="withdrawal">Withdrawals</option>
                </select>
              </label>
            </div>
            <p className="draft-storage-note">
              These are indexed project actions. Historical amounts and
              transaction times are not stored in this index. Open or check the
              receipt for available evidence; a current project balance is not a
              historical transaction amount.
            </p>
            {ready && (activityMissing > 0 || activity.invalid > 0) && (
              <p className="warning">
                Activity coverage is incomplete: {activityMissing} project index
                {activityMissing === 1 ? "" : "es"} unavailable
                {activity.invalid
                  ? `; ${activity.invalid} invalid entries excluded`
                  : ""}
                . Balance reads are independent of activity indexing.
              </p>
            )}
            {!ready ? (
              <p className="quiet-state">
                Activity appears after project reads complete.
              </p>
            ) : events.length ? (
              <div className="payment-table-wrap">
                <table className="payment-table activity-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Recorded action</th>
                      <th>Historical stage</th>
                      <th>Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((event) => (
                      <tr key={event.key}>
                        <td>
                          <a
                            className="inline-link"
                            href={projectPath(event.project.id, "activity")}
                          >
                            {event.project.title}
                          </a>
                        </td>
                        <td>{event.label}</td>
                        <td>{event.stage}</td>
                        <td>
                          <ReceiptCheck
                            key={wallet + event.key}
                            tx={event.tx}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="quiet-state">
                No indexed funds events in this view. Check an individual
                project for missing records.
              </p>
            )}
          </section>
        </>
      )}
      <OpenProject {...{ go, run }} />
    </div>
  );
}

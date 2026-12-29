import { useEffect, useState } from "react";
import { display } from "../../../shared/amounts.ts";
import { workspaceState } from "../../../shared/workspace.ts";
import { useProjects } from "../lib/use-projects.ts";
import { projectPath } from "../routes.ts";
import DraftShelf from "../components/DraftShelf.tsx";
import OpenProject from "../components/OpenProject.tsx";

export default function Overview({
  wallet,
  refresh,
  setRefresh,
  go,
  run,
  connect,
  busy,
}: any) {
  const { rows, loading, failure, syncedAt } = useProjects(wallet, refresh);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(
      () => setNow(Math.floor(Date.now() / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  const readable = rows
    .filter((r) => r.order)
    .map((row) => ({
      ...row,
      context: workspaceState(row.order!, wallet, now),
    }));
  const ready = !!wallet && !loading && !failure;
  const tasks = ready
    ? readable
        .flatMap((row) =>
          row.context.tasks
            .filter((t) => t.kind !== "withdraw")
            .map((task) => ({ row, task })),
        )
        .sort((a, b) => (a.task.deadline ?? 0) - (b.task.deadline ?? 0))
    : [];
  const withdrawals = ready
    ? readable.filter((row) => BigInt(row.context.pending) > 0n)
    : [];
  const deadlines = ready
    ? readable
        .filter(
          (row) =>
            row.context.role !== "Visitor" &&
            row.context.deadline &&
            row.context.deadline > now,
        )
        .sort((a, b) => a.context.deadline! - b.context.deadline!)
        .slice(0, 4)
    : [];
  const unavailable = rows.filter((r) => r.unavailable).length;
  return (
    <div className="overview-page">
      <div className="workspace-title">
        <div>
          <p className="eyebrow">YOUR WORKSPACE</p>
          <h1>Keep the work moving.</h1>
          <p>
            What needs your attention, from the first agreement to the final
            withdrawal.
          </p>
        </div>
        {wallet && (
          <button
            className="secondary"
            disabled={loading}
            onClick={() => setRefresh((n: number) => n + 1)}
          >
            Refresh projects
          </button>
        )}
      </div>
      {!wallet ? (
        <section className="workspace-welcome panel">
          <span className="eyebrow">A SHARED PLACE FOR THE WORK</span>
          <h2>Your next step starts here.</h2>
          <p>
            Connect your participant wallet to see projects, delivery deadlines
            and funds ready to withdraw. Sign-in does not send a payment.
          </p>
          <div className="cta-row">
            <button disabled={busy} onClick={() => run(connect)}>
              Connect wallet to begin
            </button>
            <a className="inline-link" href="/app/projects/new">
              Prepare an agreement →
            </a>
          </div>
          <p className="muted">
            Joining as a client? Open the project link your developer shared.
          </p>
        </section>
      ) : (
        <>
          {loading && <p role="status">Reading your projects from Testnet…</p>}
          {failure && (
            <div className="alert" role="alert">
              Projects could not be refreshed. {failure}{" "}
              <button
                aria-label="Retry projects"
                onClick={() => setRefresh((n: number) => n + 1)}
              >
                Retry
              </button>
            </div>
          )}
          {ready && (
            <p className="sync-note">
              Last read: {syncedAt}. Tasks use recorded chain state and local
              time; actions are checked again before signing.
            </p>
          )}
          {ready && unavailable > 0 && (
            <p className="warning" role="status">
              {unavailable} project read{unavailable === 1 ? " is" : "s are"}{" "}
              unavailable. Tasks and amounts below cover readable projects only.{" "}
              <a className="inline-link" href="/app/projects">
                Inspect projects →
              </a>
            </p>
          )}
          <div className="overview-grid">
            <section className="panel task-panel">
              <div className="section-heading">
                <h2>Needs your attention</h2>
                <span className="count-label">
                  {ready ? tasks.length : "—"}
                </span>
              </div>
              {!ready ? (
                <p className="muted">
                  Your tasks appear after a successful project read.
                </p>
              ) : unavailable > 0 && readable.length === 0 ? (
                <p className="quiet-state">
                  Project states are unavailable. Refresh your projects to check
                  what needs attention.
                </p>
              ) : tasks.length ? (
                tasks.map(({ row, task }) => (
                  <a
                    className="task-row"
                    key={row.id + task.kind}
                    href={
                      task.kind === "fund"
                        ? `/orders/${row.id}/confirm`
                        : projectPath(
                            row.id,
                            task.kind === "resolve" ? "dispute" : "milestones",
                          )
                    }
                  >
                    <div>
                      <span className="task-kind">
                        {task.label} · {row.context.role}
                      </span>
                      <h3>{row.title}</h3>
                      <p>{task.detail}</p>
                      {task.deadline && (
                        <small>
                          Due {new Date(task.deadline * 1000).toLocaleString()}
                        </small>
                      )}
                    </div>
                    <span aria-hidden="true">↗</span>
                  </a>
                ))
              ) : (
                <div className="quiet-state">
                  <h3>
                    {rows.length
                      ? "No stage actions waiting on you."
                      : "Start your first agreement."}
                  </h3>
                  <p>
                    {rows.length
                      ? "Check upcoming dates or open a project to follow its progress."
                      : "Define the work, share fixed terms and track every milestone here."}
                  </p>
                  <a
                    className="inline-link"
                    href={rows.length ? "/app/projects" : "/app/projects/new"}
                  >
                    {rows.length ? "View projects →" : "Create a project →"}
                  </a>
                </div>
              )}
            </section>
            <section className="panel withdrawal-panel">
              <p className="eyebrow">YOUR ASSIGNED FUNDS</p>
              <h2>Ready to withdraw</h2>
              <p>
                Settlement assigns funds. A separate transaction sends them to
                your wallet.
              </p>
              <a className="inline-link" href="/app/payments">
                View all project funds →
              </a>
              {!ready ? (
                <p className="muted">
                  Amounts unavailable until projects are read.
                </p>
              ) : unavailable > 0 && readable.length === 0 ? (
                <p className="quiet-state">
                  Assigned amounts are unavailable until a project can be read.
                </p>
              ) : withdrawals.length ? (
                withdrawals.map((row) => (
                  <a
                    className="withdrawal-row"
                    href={projectPath(row.id) + "#withdrawal"}
                    key={row.id}
                  >
                    <span>{row.title}</span>
                    <strong>
                      {display(row.context.pending)} <small>DemoUSD</small>
                    </strong>
                    <span className="inline-link">Open withdrawal →</span>
                  </a>
                ))
              ) : (
                <p className="quiet-state">
                  No assigned funds to withdraw in the projects read.
                </p>
              )}
              <small>
                Each project is withdrawn separately. This is not your wallet
                balance.
              </small>
            </section>
            <section className="panel">
              <div className="section-heading">
                <h2>Upcoming dates</h2>
                <span className="muted">Local time</span>
              </div>
              {!ready ? (
                <p className="muted">Dates appear after a successful read.</p>
              ) : deadlines.length ? (
                deadlines.map((row) => (
                  <a
                    className="date-row"
                    key={row.id}
                    href={projectPath(row.id, "milestones")}
                  >
                    <div>
                      <h3>{row.title}</h3>
                      <p>
                        {row.context.deadlineLabel} · {row.context.owner}
                      </p>
                    </div>
                    <time
                      dateTime={new Date(
                        row.context.deadline! * 1000,
                      ).toISOString()}
                    >
                      {new Date(row.context.deadline! * 1000).toLocaleString()}
                    </time>
                  </a>
                ))
              ) : (
                <p className="quiet-state">
                  No upcoming dates in the projects read.
                </p>
              )}
            </section>
            <section className="panel">
              <div className="section-heading">
                <h2>Your projects</h2>
                <a className="inline-link" href="/app/projects">
                  View all →
                </a>
              </div>
              {!ready ? (
                <p className="muted">Your project list is not available yet.</p>
              ) : readable.length ? (
                readable.slice(0, 4).map((row) => (
                  <a
                    className="compact-project"
                    key={row.id}
                    href={projectPath(row.id)}
                  >
                    <h3>{row.title}</h3>
                    <span>
                      {row.context.role} · {row.context.status}
                    </span>
                    <p>{row.context.next}</p>
                  </a>
                ))
              ) : (
                <p className="quiet-state">
                  Projects you create or join will appear here.
                </p>
              )}
            </section>
          </div>
        </>
      )}
      <DraftShelf compact {...{ wallet, go, run }} />
      <OpenProject {...{ go, run }} />
    </div>
  );
}

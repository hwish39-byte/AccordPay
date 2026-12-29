import { useState } from "react";
import { short, viewStatus, nextAction } from "../lib/format.ts";
import { state } from "../../../shared/network.ts";
import { display } from "../../../shared/amounts.ts";
import { useProjects } from "../lib/use-projects.ts";
import { projectPath } from "../routes.ts";
import DraftShelf from "../components/DraftShelf.tsx";
import OpenProject from "../components/OpenProject.tsx";
export default function Projects({ wallet, refresh, go, run }: any) {
  const { rows, loading, failure } = useProjects(wallet, refresh);
  const [statusFilter, setStatusFilter] = useState("All states"),
    [roleFilter, setRoleFilter] = useState("All roles");
  const totalsUnavailable =
    !wallet || loading || !!failure || rows.some((r) => r.unavailable);
  const totals = rows.reduce(
    (a: any, r: any) => {
      if (!r.order) return a;
      const p = r.order.config.provider === wallet;
      return [
        a[0] + BigInt(r.order.locked),
        a[1] +
          BigInt(
            p
              ? r.order.provider_pending
              : r.order.config.client === wallet
                ? r.order.client_pending
                : "0",
          ),
        a[2] +
          BigInt(
            p
              ? r.order.provider_withdrawn
              : r.order.config.client === wallet
                ? r.order.client_withdrawn
                : "0",
          ),
      ];
    },
    [0n, 0n, 0n],
  );
  return (
    <>
      <div className="workspace-title">
        <div>
          <p className="eyebrow">YOUR PROJECTS</p>
          <h1>Every agreement, in view.</h1>
          <p>
            Follow the work, review deliveries and keep track of the next step.
          </p>
        </div>
      </div>
      <section className="metrics">
        {[
          "Unallocated escrow",
          "Settled · ready to withdraw",
          "Received · withdrawn",
        ].map((s, i) => (
          <div key={s}>
            <label>{s}</label>
            <strong>
              {totalsUnavailable ? "—" : display(totals[i].toString())}
              <small> DemoUSD</small>
            </strong>
          </div>
        ))}
      </section>
      <p className="muted">
        <a className="inline-link" href="/app/payments">
          Open funds overview →
        </a>{" "}
        Totals cover indexed agreements. If an order is missing, open its
        contract link below. Unavailable reads are never shown as zero.
      </p>
      <section className="projects-head">
        <h2>
          Projects <small>{rows.length}</small>
        </h2>
        <div className="filters">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            {["All roles", "Provider", "Client", "Resolver"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {[
              "All states",
              "Published",
              "Expired",
              "Active",
              "Disputed",
              "Completed",
              "Terminated",
              "Withdrawn",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button onClick={() => go("/app/projects/new")}>
            New project <span>＋</span>
          </button>
        </div>
      </section>
      {loading ? (
        <div className="empty">Reading your orders from Testnet…</div>
      ) : failure ? (
        <div className="alert">{failure} · Known order links still work.</div>
      ) : !rows.length ? (
        <div className="empty">
          <div className="empty-icon">↗</div>
          <h3>
            {wallet
              ? "Your next project starts here."
              : "Your work deserves a clear agreement."}
          </h3>
          <p>
            {wallet
              ? "Create an order, agree on the scope, and escrow the full amount."
              : "Connect a Testnet wallet to see your agreements and take action."}
          </p>
          <button onClick={() => go("/app/projects/new")}>
            Create your first project →
          </button>
        </div>
      ) : (
        <div className="orders">
          {rows
            .filter(
              (r) =>
                (statusFilter === "All states" ||
                  (r.order && viewStatus(r.order) === statusFilter)) &&
                (roleFilter === "All roles" ||
                  (roleFilter === "Provider"
                    ? r.provider
                    : roleFilter === "Client"
                      ? r.client
                      : r.resolver) === wallet),
            )
            .map((r) => (
              <a
                className="project-list-row"
                key={r.id}
                href={projectPath(r.id)}
              >
                <div>
                  <span className="eyebrow">
                    {r.provider === wallet
                      ? "PROVIDER"
                      : r.client === wallet
                        ? "CLIENT"
                        : "RESOLVER"}{" "}
                    ·{" "}
                    {r.unavailable || !r.order
                      ? "Read unavailable"
                      : viewStatus(r.order)}
                  </span>
                  <h3>{r.title}</h3>
                  <small>{short(r.id)}</small>
                </div>
                {r.order && (
                  <div>
                    <strong>{display(r.order.locked)} DemoUSD</strong>
                    <p>
                      Milestone {r.order.current + 1} / {r.order.stages.length}{" "}
                      · {state(r.order.stages[r.order.current].state)}
                    </p>
                    <p>{nextAction(r.order, wallet)}</p>
                  </div>
                )}
                <span>↗</span>
              </a>
            ))}
        </div>
      )}
      <DraftShelf compact {...{ wallet, go, run }} />
      <OpenProject {...{ go, run }} />
    </>
  );
}

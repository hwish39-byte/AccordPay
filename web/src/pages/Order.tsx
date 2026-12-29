import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api.ts";
import { short, time, txLink } from "../lib/format.ts";
import { workspaceState } from "../../../shared/workspace.ts";
import { projectPath, portalTabs } from "../routes.ts";
import { state } from "../../../shared/network.ts";
import {
  canonical,
  digest,
  matchTerms,
  type Terms,
  type Material,
} from "../../../shared/snapshot.ts";
import { units, display } from "../../../shared/amounts.ts";
import { Field, TermsView } from "../components/Agreement.tsx";
import FundsFlow from "../components/FundsFlow.tsx";
import {
  agreementKey,
  materialKey,
  useMaterialDraft,
  type MaterialKind,
} from "../lib/order-context.ts";
export default function Order({
  id,
  wallet,
  config,
  refresh,
  setRefresh,
  go,
  confirming,
  tab = "overview",
  busy,
  run,
  transact,
}: any) {
  const [loaded, setData] = useState<any>(null),
    [failure, setFailure] = useState(""),
    [terms, setTerms] = useState<Terms | null>(null),
    [verified, setVerified] = useState(false),
    [acceptedFor, setAcceptedFor] = useState(""),
    [materials, setMaterials] = useState<any[]>([]),
    [selectedKind, setSelectedKind] = useState<MaterialKind>("delivery"),
    [recoveryNotice, setRecoveryNotice] = useState(""),
    [shareNotice, setShareNotice] = useState(""),
    [clock, setClock] = useState(Date.now());
  const context = JSON.stringify([id, wallet]);
  const data = loaded?.context === context ? loaded : null;
  const kind: MaterialKind =
    data?.order.config.resolver === wallet
      ? "decision"
      : data?.order.config.provider === wallet &&
          state(data?.order.stages[data.order.current].state) === "Active"
        ? selectedKind
        : "dispute";
  const draftKey = materialKey(wallet, id, data?.order.current, kind);
  const {
    draft: { desc, links, commit, allocation },
    update: updateDraft,
    clear: clearDraft,
  } = useMaterialDraft(draftKey);
  const actionContext = useRef(draftKey);
  actionContext.current = draftKey;
  const acceptanceKey = agreementKey(
    wallet,
    id,
    data?.order.config.terms_hash || "",
  );
  const accepted = verified && !!wallet && acceptedFor === acceptanceKey;
  useEffect(() => {
    setAcceptedFor("");
  }, [wallet, id, data?.order.config.terms_hash]);
  useEffect(() => {
    setShareNotice("");
    setRecoveryNotice("");
  }, [wallet, id]);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    setData(null);
    setFailure("");
    setVerified(false);
    setTerms(null);
    setMaterials([]);
    api("/orders/" + id, undefined, { signal: controller.signal })
      .catch(async () => {
        if (!live) throw Error("Order context changed");
        return {
          order: await (await import("../../../shared/chain.ts")).read(id),
          detail: null,
          ledger: null,
        };
      })
      .then(async (d) => {
        if (!live) return;
        setData({ ...d, context, syncedAt: new Date().toISOString() });
        if (wallet) {
          try {
            const t = await api(
              "/snapshots/" + d.order.config.terms_hash,
              undefined,
              { signal: controller.signal },
            );
            matchTerms(t, d.order, await digest(t));
            if (live) {
              setTerms(t);
              setVerified(true);
            }
            const docs = [];
            for (let i = 0; i < d.order.stages.length; i++)
              for (const k of [
                "delivery_hash",
                "dispute_hash",
                "decision_hash",
              ]) {
                const h = d.order.stages[i][k];
                if (h) {
                  try {
                    if (!live) return;
                    const material = await api("/snapshots/" + h, undefined, {
                      signal: controller.signal,
                    });
                    if ((await digest(material)) !== h)
                      throw Error("Digest mismatch");
                    docs.push({ hash: h, ...material });
                  } catch {
                    docs.push({
                      hash: h,
                      stage: String(i),
                      kind: k.replace("_hash", ""),
                      description:
                        "Private snapshot unavailable. Its on-chain digest is preserved.",
                    });
                  }
                }
              }
            if (live) setMaterials(docs);
          } catch (e) {
            if (live)
              setFailure(
                "Terms unavailable or mismatched. Payment disabled. " +
                  (e as Error).message,
              );
          }
        }
      })
      .catch((e) => live && setFailure(e.message));
    return () => {
      live = false;
      controller.abort();
    };
  }, [id, wallet, refresh]);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!data || location.hash !== "#withdrawal") return;
    const frame = requestAnimationFrame(() =>
      document.getElementById("withdrawal")?.scrollIntoView(),
    );
    return () => cancelAnimationFrame(frame);
  }, [!!data, id]);
  if (!data)
    return (
      <div className="empty" role={failure ? "alert" : "status"}>
        {failure ? (
          <>
            Chain state temporarily unavailable · 暂不可用. {failure}
            <FundsFlow funds={null} context="Chain read unavailable" />
            <button onClick={() => setRefresh((n: number) => n + 1)}>
              Retry chain read
            </button>
          </>
        ) : (
          "Reading on-chain order…"
        )}
      </div>
    );
  const o = data.order,
    c = o.config,
    s = o.stages[o.current],
    status = state(o.status),
    phase = state(s.state),
    provider = wallet === c.provider,
    client = wallet === c.client,
    resolver = wallet === c.resolver,
    party = provider || client,
    current = c.stages[o.current],
    now = Math.floor(clock / 1000),
    due =
      Number(s.activated_at) +
      Number(current.delivery_duration) +
      Number(c.grace_duration),
    review = Number(s.submitted_at) + Number(c.review_duration),
    pending = provider ? o.provider_pending : client ? o.client_pending : "0";
  const resolutionPreview = (() => {
    try {
      const amount = BigInt(units(allocation));
      if (amount > BigInt(current.amount)) return null;
      const remaining = c.stages
        .slice(o.current)
        .reduce((sum: bigint, item: any) => sum + BigInt(item.amount), 0n);
      return `Current stage: provider ${display(amount.toString())}, client ${display((BigInt(current.amount) - amount).toString())} DemoUSD. Total refund including future stages: ${display((remaining - amount).toString())} DemoUSD.`;
    } catch {
      return null;
    }
  })();
  async function material(
    kind: "delivery" | "dispute" | "decision",
    method: string,
  ) {
    if (materialKey(wallet, id, o.current, kind) !== draftKey)
      throw Error("Select the correct material type");
    const originalContext = draftKey;
    const requireContext = () => {
      if (actionContext.current !== originalContext)
        throw Error(
          "Wallet, order, stage or material type changed. Draft retained; review before signing.",
        );
    };
    if (!desc.trim() || !links.trim() || !commit.trim())
      throw Error(
        "Complete description, HTTPS evidence links and fixed commit/version",
      );
    const snap: Material = {
      kind,
      schema_version: "1",
      order: id,
      stage: String(o.current),
      author: wallet,
      description: desc,
      links: links.split("\n").filter(Boolean),
      commit,
    };
    const saved = await api("/snapshots", snap);
    requireContext();
    const stored = await api("/snapshots/" + saved.hash);
    if ((await digest(stored)) !== saved.hash)
      throw Error("Snapshot readback failed");
    requireContext();
    const result = await transact(
      method,
      {
        id,
        ...(method === "resolve_dispute" ? { amount: units(allocation) } : {}),
      },
      saved.hash,
    );
    if (result === "confirmed") clearDraft(originalContext);
  }
  const presentation = workspaceState(o, wallet, now);
  const next = presentation.next;
  const activeTab = confirming ? "agreement" : tab;
  const tabLabels: Record<string, string> = {
    overview: "Overview",
    milestones: "Milestones",
    agreement: "Agreement & files",
    activity: "Activity",
    dispute: "Dispute",
  };
  const renderMaterials = (items: any[]) =>
    items.length ? (
      items.map((m, i) => (
        <article className="material" key={m.hash || i}>
          <p className="eyebrow">
            {m.kind} · MILESTONE {Number(m.stage) + 1}
          </p>
          <p>{m.description}</p>
          {m.links?.map((u: string, j: number) => (
            <p key={j}>
              <a
                href={u.startsWith("https://") ? u : undefined}
                target="_blank"
                rel="noreferrer"
              >
                {u} ↗
              </a>
            </p>
          ))}
          {m.commit && <small>Commit / version: {m.commit}</small>}
          <code>{m.hash}</code>
        </article>
      ))
    ) : (
      <p>No readable material snapshots yet.</p>
    );
  return (
    <>
      <a className="project-breadcrumb inline-link" href="/app/projects">
        Projects / Project workspace
      </a>
      <div className="order-top">
        <div>
          <p className="eyebrow">
            {status === "Published" && now > Number(c.offer_expires_at)
              ? "EXPIRED"
              : status.toUpperCase()}{" "}
            · {c.fast ? "FAST TESTNET DEMO" : "TESTNET"}
          </p>
          <h1>
            {confirming
              ? "Review your agreement"
              : terms?.title || "Project agreement"}
          </h1>
          <p>{next}</p>
          <div className="project-badges">
            <span className="status-badge">
              Your role · {presentation.role}
            </span>
            <span className="status-badge">Next · {presentation.owner}</span>
            {verified && (
              <span className="verified">✓ Fixed agreement verified</span>
            )}
          </div>
        </div>
        <button
          className="secondary"
          disabled={busy}
          onClick={() => setRefresh((n: number) => n + 1)}
        >
          Refresh from chain
        </button>
        <a
          href={`https://stellar.expert/explorer/testnet/contract/${id}`}
          target="_blank"
          rel="noreferrer"
        >
          {short(id)} ↗
        </a>
      </div>
      {failure && <div className="alert">{failure}</div>}
      <p className="sync-note">
        Live chain state · last successful read: {data.syncedAt}. Local
        countdown ticks do not refresh chain state.
      </p>
      {!party && !resolver && (
        <p className="notice">
          {wallet
            ? "This wallet is not a participant. Connect the fixed developer, client or resolver wallet to access private materials and take action."
            : "Connect a participant wallet to read private project materials. Public chain state remains visible."}
        </p>
      )}
      {!confirming && (
        <nav className="portal-nav" aria-label="Project sections">
          {portalTabs
            .filter(
              (t) =>
                t !== "dispute" ||
                status === "Disputed" ||
                o.stages.some((st: any) => st.dispute_hash),
            )
            .map((t) => (
              <a
                key={t}
                href={projectPath(id, t)}
                className={activeTab === t ? "selected" : ""}
                aria-current={activeTab === t ? "page" : undefined}
              >
                {tabLabels[t]}
              </a>
            ))}
        </nav>
      )}
      <div className={"detail-layout " + (confirming ? "confirmation" : "")}>
        <div className="portal-content">
          <section
            className="portal-overview"
            hidden={activeTab !== "overview"}
            aria-label="Project overview"
          >
            <section className="panel current-milestone">
              <p className="eyebrow">
                {["Completed", "Terminated", "Withdrawn"].includes(status) ||
                presentation.status === "Expired"
                  ? "PROJECT OUTCOME"
                  : "CURRENT MILESTONE"}
              </p>
              <h2>
                {["Completed", "Terminated"].includes(status)
                  ? status === "Completed"
                    ? "All milestones settled."
                    : "This project has ended."
                  : terms?.stages[o.current]?.name ||
                    `Milestone ${o.current + 1}`}
              </h2>
              <p>{next}</p>
              <dl className="project-facts">
                <div>
                  <dt>Stage</dt>
                  <dd>
                    {o.current + 1} / {o.stages.length}
                  </dd>
                </div>
                <div>
                  <dt>Stage amount</dt>
                  <dd>{display(current.amount)} DemoUSD</dd>
                </div>
                <div>
                  <dt>Project status</dt>
                  <dd>
                    {presentation.status === "Withdrawn"
                      ? "Offer withdrawn"
                      : presentation.status}
                  </dd>
                </div>
              </dl>
              <a className="inline-link" href={projectPath(id, "milestones")}>
                View milestones & delivery →
              </a>
            </section>
            <FundsFlow funds={o} context="Live chain read" />
            <section className="panel">
              <h2>One agreement, clear next steps.</h2>
              <p>
                Scope and payment rules are fixed. Each stage settles on its
                own; assigned funds are withdrawn separately.
              </p>
              <div className="portal-shortcuts">
                <a className="inline-link" href={projectPath(id, "agreement")}>
                  Read the agreement →
                </a>
                <a className="inline-link" href={projectPath(id, "activity")}>
                  View confirmed activity →
                </a>
              </div>
            </section>
          </section>
          <section
            className="panel"
            hidden={activeTab !== "milestones"}
            aria-label="Project milestones"
          >
            <div className="row">
              <h2>Milestones</h2>
              <small>
                {o.current + 1} / {o.stages.length}
              </small>
            </div>
            {o.stages.map((st: any, i: number) => (
              <div
                className={"stage " + (i === o.current ? "current" : "")}
                key={i}
              >
                <span className="stage-no">{i + 1}</span>
                <div>
                  <h3>{terms?.stages[i]?.name || `Milestone ${i + 1}`}</h3>
                  <p>
                    {state(st.state) === "Settled" &&
                    status === "Terminated" &&
                    i > o.current
                      ? "Cancelled · refund assigned"
                      : state(st.state) === "Pending"
                        ? "Not started"
                        : state(st.state)}{" "}
                    · {display(c.stages[i].amount)} DemoUSD
                  </p>
                  {terms?.stages[i]?.checklist.map((x, j) => (
                    <p className="checkitem" key={j}>
                      □ {x}
                    </p>
                  ))}
                  {st.activated_at === "0" && state(st.state) === "Pending" && (
                    <small>
                      Delivery period:{" "}
                      {c.fast
                        ? "120 seconds"
                        : `${Number(c.stages[i].delivery_duration) / 86400} days`}{" "}
                      after activation. The deadline is set when this stage
                      starts.
                    </small>
                  )}
                  {st.activated_at !== "0" && (
                    <small>Activated: {time(st.activated_at)}</small>
                  )}
                  {st.submitted_at !== "0" && (
                    <small>Submitted: {time(st.submitted_at)}</small>
                  )}
                  {state(st.state) === "Settled" && (
                    <small>
                      Provider {display(st.provider_amount)} / Client{" "}
                      {display(st.client_amount)} · {state(st.reason)}
                    </small>
                  )}
                </div>
              </div>
            ))}
          </section>
          <section
            className="panel agreementpanel"
            hidden={activeTab !== "agreement"}
          >
            <div className="row">
              <h2>Fixed agreement</h2>
              {terms && (
                <button
                  className="secondary"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(
                      new Blob([canonical(terms)], {
                        type: "application/json",
                      }),
                    );
                    a.download = `accordpay-${id}.json`;
                    a.click();
                    URL.revokeObjectURL(a.href);
                  }}
                >
                  Download ↓
                </button>
              )}
            </div>
            {terms ? (
              <>
                <div className="verified">
                  ✓ Snapshot digest and every execution parameter verified
                </div>
                <TermsView t={terms} />
              </>
            ) : (
              <p>
                Connect a participant wallet to read private scope and
                acceptance materials. Chain state remains public.
              </p>
            )}
            <code>SHA-256 {c.terms_hash}</code>
          </section>
          <section
            className="panel"
            hidden={activeTab !== "milestones" && activeTab !== "agreement"}
          >
            <h2>Deliveries & evidence</h2>
            {renderMaterials(materials)}
            <p className="muted">
              The manifest binds a version; it does not prove external file
              access or quality. Submission starts the agreed review window.
            </p>
          </section>
          <section className="panel" hidden={activeTab !== "dispute"}>
            <h2>
              {status === "Disputed"
                ? "A decision is needed."
                : "Dispute record"}
            </h2>
            <p>
              The resolver can split the current stage and refund future stages.
              Past settlements stay unchanged. A resolution ends this project.
            </p>
            {status === "Disputed" && (
              <div className="warning">
                There is no resolver response deadline or automatic fallback.
                Disputed funds may remain locked.
              </div>
            )}
            <h3>Evidence & decision</h3>
            {renderMaterials(materials.filter((m) => m.kind !== "delivery"))}
            <a className="inline-link" href={projectPath(id, "milestones")}>
              Inspect milestone deliveries →
            </a>
          </section>
          <section className="panel" hidden={activeTab !== "activity"}>
            <h2>Confirmed activity</h2>
            {data.detail?.links?.length ? (
              data.detail.links.map((l: any, i: number) => (
                <p key={i}>
                  {l.kind} ·{" "}
                  {l.stage === "unknown" || l.stage == null
                    ? "Stage unknown"
                    : `Milestone ${Number(l.stage) + 1}`}{" "}
                  <a href={txLink(l.tx)} target="_blank" rel="noreferrer">
                    {short(l.tx)} ↗
                  </a>
                </p>
              ))
            ) : (
              <p>
                Read verified transactions using the contract explorer. The
                local index may be incomplete.
              </p>
            )}
            <button
              className="secondary"
              disabled={!wallet || busy}
              onClick={() =>
                run(async () => {
                  const result = await api("/recover", { id });
                  setRecoveryNotice(
                    result.message ||
                      "Order discovery restored. Use the retained synchronization tasks above to repair missing transaction or material links.",
                  );
                  setRefresh((n: number) => n + 1);
                })
              }
            >
              Recover order discovery index
            </button>
            {recoveryNotice && <p role="status">{recoveryNotice}</p>}
            <p className="muted">
              A database outage never changes escrow ownership.
            </p>
          </section>
        </div>
        <aside>
          <section className="panel actions">
            <p className="eyebrow">NEXT STEP</p>
            <h2>
              {presentation.tasks.find((t) => t.kind !== "withdraw")?.label ||
                (BigInt(pending) > 0n
                  ? "Withdraw assigned funds"
                  : presentation.role === "Visitor"
                    ? "Follow this project"
                    : presentation.owner === "No further stage action"
                      ? "Project closed"
                      : `Waiting · ${presentation.owner}`)}
            </h2>
            <p>{next}</p>
            {status === "Active" && (
              <div className="deadline">
                <span>
                  {phase === "Submitted"
                    ? "Review deadline"
                    : "Delivery cutoff (including grace)"}
                </span>
                <strong>{time(phase === "Submitted" ? review : due)}</strong>
                <small>
                  {Math.max(0, (phase === "Submitted" ? review : due) - now)}s
                  remaining · local estimate; contract decides eligibility
                </small>
              </div>
            )}
            {!wallet && <p>Connect a participant wallet to take action.</p>}
            {status === "Published" &&
              client &&
              !confirming &&
              now <= Number(c.offer_expires_at) && (
                <button
                  disabled={busy}
                  onClick={() => go("/orders/" + id + "/confirm")}
                >
                  Review agreement & payment →
                </button>
              )}
            {status === "Published" && client && confirming && (
              <>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) =>
                      setAcceptedFor(e.target.checked ? acceptanceKey : "")
                    }
                  />
                  I accept that provider can settle after review expiry, and the
                  resolver can allocate this milestone and end the order.
                  Unresponsive resolution may lock funds.
                </label>
                <button
                  disabled={
                    busy ||
                    !verified ||
                    !accepted ||
                    now > Number(c.offer_expires_at) ||
                    config?.token !== c.token
                  }
                  onClick={() => run(() => transact("fund", { id, accepted }))}
                >
                  Accept & escrow {display(o.total)} DemoUSD →
                </button>
                <small>
                  Balance, fixed asset, network, fee and authorization are
                  checked before signing.
                </small>
              </>
            )}
            {status === "Published" && provider && (
              <div className="share-project">
                <p>
                  Share this project with the fixed client to review and fund.
                </p>
                <p>
                  <a className="inline-link" href={projectPath(id) + "/share"}>
                    Open sharing page →
                  </a>
                </p>
                <button
                  className="secondary"
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(
                        location.origin + "/orders/" + id + "/confirm",
                      );
                      setShareNotice("Client review link copied.");
                    })
                  }
                >
                  Copy client review link
                </button>
                {shareNotice && <p role="status">{shareNotice}</p>}
              </div>
            )}
            {status === "Published" && provider && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => run(() => transact("withdraw_offer", { id }))}
              >
                Withdraw unpaid offer
              </button>
            )}
            {status === "Active" && phase === "Submitted" && client && (
              <button
                disabled={busy || now >= review}
                onClick={() => run(() => transact("approve", { id }))}
              >
                Approve milestone →
              </button>
            )}
            {status === "Active" &&
              phase === "Submitted" &&
              provider &&
              now >= review && (
                <button
                  disabled={busy || now < review}
                  onClick={() =>
                    run(() => transact("settle_after_review", { id }))
                  }
                >
                  Settle after review →
                </button>
              )}
            {status === "Active" &&
              phase === "Active" &&
              client &&
              now > due && (
                <button
                  className="secondary"
                  disabled={busy || now <= due}
                  onClick={() =>
                    run(() => transact("terminate_overdue", { id }))
                  }
                >
                  Terminate overdue & assign refund
                </button>
              )}
            {((status === "Active" &&
              party &&
              (phase === "Active" ||
                (phase === "Submitted" && now < review))) ||
              (status === "Disputed" && resolver)) && (
              <details
                className="material-form"
                open={resolver || (provider && phase === "Active")}
              >
                <summary>
                  {kind === "delivery"
                    ? "Submit delivery details"
                    : kind === "decision"
                      ? "Record a resolution"
                      : "Raise a dispute"}
                </summary>
                <p className="muted">
                  {kind === "dispute"
                    ? "Use this if the project cannot proceed under the agreed rules. A dispute pauses normal settlement and requires the fixed resolver."
                    : "Attach the version and evidence for this milestone."}
                </p>
                {provider && status === "Active" && (
                  <label className="field">
                    Material type
                    <select
                      aria-label="Material type"
                      value={kind}
                      onChange={(e) =>
                        setSelectedKind(e.target.value as MaterialKind)
                      }
                    >
                      {phase === "Active" && (
                        <option value="delivery">Delivery</option>
                      )}
                      <option value="dispute">Dispute</option>
                    </select>
                  </label>
                )}
                <h3>
                  {kind === "decision"
                    ? "Resolution manifest"
                    : kind === "delivery"
                      ? "Delivery manifest"
                      : "Dispute manifest"}
                </h3>
                <p className="muted">
                  Private draft for this wallet, order, milestone and material
                  type. Kept in memory while this order page is open; not saved
                  to browser storage.
                </p>
                <Field
                  area
                  label="Description and reasoning"
                  value={desc}
                  onChange={(v) => updateDraft("desc", v)}
                />
                <Field
                  area
                  label="Evidence links · HTTPS, one per line"
                  value={links}
                  onChange={(v) => updateDraft("links", v)}
                />
                <Field
                  label="Fixed commit / document version"
                  value={commit}
                  onChange={(v) => updateDraft("commit", v)}
                />
                {kind === "delivery" &&
                  provider &&
                  phase === "Active" &&
                  status === "Active" && (
                    <button
                      disabled={busy || now > due}
                      onClick={() =>
                        run(() => material("delivery", "submit_delivery"))
                      }
                    >
                      Save & submit delivery →
                    </button>
                  )}
                {kind === "dispute" && status === "Active" && party && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(() => material("dispute", "raise_dispute"))
                    }
                  >
                    Save & raise dispute
                  </button>
                )}
                {status === "Disputed" && resolver && (
                  <>
                    <Field
                      label={`Provider allocation · maximum ${display(current.amount)} DemoUSD`}
                      value={allocation}
                      onChange={(v) => updateDraft("allocation", v)}
                    />
                    <p>
                      The remainder of this milestone and all future milestones
                      go to the client. This ends the order.
                    </p>
                    {resolutionPreview && (
                      <div className="verified">{resolutionPreview}</div>
                    )}
                    <button
                      disabled={busy || !resolutionPreview}
                      onClick={() =>
                        run(() => material("decision", "resolve_dispute"))
                      }
                    >
                      Save & sign final resolution →
                    </button>
                  </>
                )}
              </details>
            )}
            {party && BigInt(pending) > 0n && (
              <>
                <hr />
                <div className="available" id="withdrawal">
                  {display(pending)} <small>DemoUSD ready to withdraw</small>
                </div>
                <button
                  disabled={busy}
                  onClick={() => run(() => transact("withdraw", { id }))}
                >
                  Withdraw to my fixed wallet →
                </button>
              </>
            )}
            {status === "Disputed" && (
              <div className="warning">
                Normal settlement is paused. The resolver has no response
                deadline or automatic fallback.
              </div>
            )}
          </section>
          <section className="panel rolebox">
            <p className="eyebrow">FIXED PARTICIPANTS</p>
            {["provider", "client", "resolver"].map((role) => (
              <p key={role}>
                {role}
                <code>{c[role]}</code>
              </p>
            ))}
          </section>
        </aside>
      </div>
    </>
  );
}

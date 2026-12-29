import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api.ts";
import { digest, type Terms } from "../../../shared/snapshot.ts";
import { draftTerms } from "../../../shared/project-terms.ts";
import {
  draftOwner,
  validateDraftStep,
  type DraftData,
  type ProjectDraft,
} from "../../../shared/project-drafts.ts";
import { units, display } from "../../../shared/amounts.ts";
import { drafts, downloadDraft } from "../lib/drafts.ts";
import { Field, TermsView } from "../components/Agreement.tsx";
import TemplatePicker from "../components/TemplatePicker.tsx";

const steps = [
  "Template",
  "Project & scope",
  "Milestones",
  "Cooperation rules",
  "Preview & publish",
];
function load(owner: string, id: string) {
  try {
    const index = drafts.read(owner);
    return {
      draft: index.drafts.find((d) => d.id === id),
      raw: index.raw,
      issue: "",
      dirty: false,
    };
  } catch (e) {
    return {
      draft: undefined,
      raw: null,
      issue: (e as Error).message,
      dirty: false,
    };
  }
}
export default function Create({
  wallet,
  config,
  busy,
  run,
  transact,
  connect,
  go,
  draftId,
  recoverPublication,
}: any) {
  if (!draftId)
    return (
      <>
        <div className="workspace-title">
          <div>
            <p className="eyebrow">NEW PROJECT · STEP 1 OF 5</p>
            <h1>Start with a clear agreement.</h1>
            <p>
              Choose a starting point. Your scope, prices and checklist stay
              editable until publication.
            </p>
          </div>
          <a href="/app/drafts" className="inline-link">
            Saved drafts →
          </a>
        </div>
        <TemplatePicker
          onUse={(data) =>
            run(async () => {
              const d = drafts.create(draftOwner(wallet), data);
              go("/app/drafts/" + d.id);
            })
          }
        />
      </>
    );
  return (
    <DraftEditor
      key={`${draftOwner(wallet)}:${draftId}`}
      {...{
        wallet,
        config,
        busy,
        transact,
        connect,
        go,
        draftId,
        recoverPublication,
      }}
    />
  );
}
function DraftEditor({
  wallet,
  config,
  busy,
  transact,
  connect,
  go,
  draftId,
  recoverPublication,
}: any) {
  const owner = draftOwner(wallet);
  const [session, setSession] = useState(() => load(owner, draftId));
  const ref = useRef(session);
  ref.current = session;
  const alive = useRef(true);
  const [error, setError] = useState(""),
    [publishing, setPublishing] = useState(false);
  const [preview, setPreview] = useState<{
    terms: Terms;
    createdAt: number;
  } | null>(null);
  const [accepted, setAccepted] = useState(false),
    [clock, setClock] = useState(Date.now());
  useEffect(() => {
    alive.current = true;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    const external = (event: StorageEvent) => {
      if (
        event.key === `accord.project-drafts.v1:${owner}` ||
        event.key === null
      )
        setSession((old) => ({
          ...old,
          issue:
            "Draft storage changed in another tab. Export your edits before reloading the saved draft.",
        }));
    };
    const publicationChanged = () => {
      if (ref.current.draft?.publication) setSession(load(owner, draftId));
    };
    const leaving = (event: Event) => {
      if (
        ref.current.dirty &&
        !window.confirm(
          "This draft has unsaved edits because storage failed. Leave without saving?",
        )
      )
        event.preventDefault();
    };
    const unloading = (event: BeforeUnloadEvent) => {
      if (ref.current.dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("storage", external);
    window.addEventListener("accord:drafts-changed", publicationChanged);
    window.addEventListener("accord:before-navigate", leaving);
    window.addEventListener("beforeunload", unloading);
    return () => {
      alive.current = false;
      clearInterval(timer);
      window.removeEventListener("storage", external);
      window.removeEventListener("accord:drafts-changed", publicationChanged);
      window.removeEventListener("accord:before-navigate", leaving);
      window.removeEventListener("beforeunload", unloading);
    };
  }, [owner, draftId]);
  function change(data: DraftData, step = session.draft!.step) {
    const next = { ...session.draft!, data, step };
    setPreview(null);
    setAccepted(false);
    setError("");
    try {
      const saved = drafts.save(next, session.raw);
      setSession({ ...saved, issue: "", dirty: false });
    } catch (e) {
      setSession({
        ...session,
        draft: next,
        issue: (e as Error).message,
        dirty: true,
      });
    }
  }
  function save() {
    try {
      const saved = drafts.save(session.draft!, session.raw);
      setSession({ ...saved, issue: "", dirty: false });
    } catch (e) {
      setSession((old) => ({
        ...old,
        issue: (e as Error).message,
        dirty: true,
      }));
    }
  }
  const draft = session.draft;
  if (!draft) {
    let local: ProjectDraft | undefined;
    if (wallet && !session.issue) {
      try {
        local = drafts.read("local").drafts.find((d) => d.id === draftId);
      } catch {
        /* Separate local storage is not exposed on error. */
      }
    }
    return (
      <section className="panel draft-not-found">
        <h1>{local ? "Choose this draft’s owner." : "Draft unavailable."}</h1>
        <p>
          {session.issue ||
            (local
              ? "This draft was prepared before sign-in. Explicitly copy it to the connected wallet to continue. The local original will stay on this device."
              : "This draft is not saved for the current identity. Reconnect its owner wallet or open your draft list.")}
        </p>
        {local && (
          <button
            onClick={() => {
              try {
                const copy = drafts.create(owner, local!.data, local!.step);
                go("/app/drafts/" + copy.id);
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Copy local draft to this wallet
          </button>
        )}
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <div className="cta-row">
          <a className="inline-link" href="/app/drafts">
            View saved drafts →
          </a>
          <button
            className="secondary"
            onClick={() => setSession(load(owner, draftId))}
          >
            Retry draft read
          </button>
        </div>
      </section>
    );
  }
  const d = draft.data,
    step = draft.step;
  const total = (() => {
    try {
      return display(
        d.stages
          .reduce((sum, s) => sum + BigInt(units(s.amount)), 0n)
          .toString(),
      );
    } catch {
      return "—";
    }
  })();
  const update = (field: keyof DraftData, value: DraftData[keyof DraftData]) =>
    change({ ...d, [field]: value });
  const stage = (
    i: number,
    field: keyof DraftData["stages"][number],
    value: string,
  ) =>
    change({
      ...d,
      stages: d.stages.map((s, n) => (n === i ? { ...s, [field]: value } : s)),
    });
  const previewCurrent =
    !!preview &&
    preview.terms.provider === wallet &&
    preview.terms.token === config?.token &&
    preview.terms.resolver === config?.roles?.resolver &&
    clock - preview.createdAt < 300000 &&
    Number(preview.terms.offer_expires_at) * 1000 > clock;
  function advance() {
    try {
      validateDraftStep(d, step);
      change(d, Math.min(4, step + 1));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function publish() {
    if (
      !preview ||
      !previewCurrent ||
      !accepted ||
      session.issue ||
      session.dirty
    )
      return;
    const current = preview;
    setPublishing(true);
    setError("");
    try {
      const saved = await api("/snapshots", current.terms);
      if (!alive.current)
        throw Error(
          "Draft identity changed. Return to the owner draft before publishing.",
        );
      if (saved.hash !== (await digest(current.terms)))
        throw Error("Snapshot digest mismatch");
      const stored = await api("/snapshots/" + saved.hash);
      if (!alive.current || (await digest(stored)) !== saved.hash)
        throw Error("Snapshot readback or draft context changed");
      if (
        Date.now() - current.createdAt >= 300000 ||
        Number(current.terms.offer_expires_at) * 1000 <= Date.now()
      )
        throw Error("Final terms expired. Prepare and review a fresh preview.");
      drafts.begin(owner, draftId, saved.hash, ref.current.raw);
      setSession(load(owner, draftId));
      await transact("deploy", {}, saved.hash, { draftId });
    } catch (e) {
      if (alive.current) {
        setSession(load(owner, draftId));
        setError((e as Error).message);
      }
    } finally {
      if (alive.current) setPublishing(false);
    }
  }
  if (draft.publication)
    return (
      <section className="panel publication-lock">
        <p className="eyebrow">
          {draft.publication.state === "published"
            ? "PUBLISHED AGREEMENT"
            : "PUBLICATION IN PROGRESS"}
        </p>
        <h1>{draft.data.title || "Project agreement"}</h1>
        <p>
          {draft.publication.state === "published"
            ? "This draft is linked to a confirmed project. Published terms are fixed."
            : "Check the original transaction using the recovery panel. This draft is locked to avoid repeating a deployment whose result may be unknown."}
        </p>
        {draft.publication.tx && (
          <code>Original transaction: {draft.publication.tx}</code>
        )}
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <div className="cta-row">
          {draft.publication.contract && (
            <a
              className="button-link"
              href={`/app/projects/${draft.publication.contract}/share`}
            >
              Open sharing page →
            </a>
          )}
          {draft.publication.state === "publishing" && draft.publication.tx && (
            <button
              className="secondary"
              disabled={publishing}
              onClick={async () => {
                setError("");
                setPublishing(true);
                try {
                  await recoverPublication(draftId);
                } catch (e) {
                  if (alive.current) setError((e as Error).message);
                } finally {
                  if (alive.current) {
                    setSession(load(owner, draftId));
                    setPublishing(false);
                  }
                }
              }}
            >
              Check original publication
            </button>
          )}
          <button className="secondary" onClick={() => downloadDraft(draft)}>
            Export draft
          </button>
          <a className="inline-link" href="/app/drafts">
            All drafts →
          </a>
        </div>
      </section>
    );
  return (
    <div className="project-wizard">
      <div className="workspace-title">
        <div>
          <p className="eyebrow">CREATE PROJECT · STEP {step + 1} OF 5</p>
          <h1>{d.title || "Your next agreement."}</h1>
          <p>
            {session.dirty || session.issue
              ? "Edits need attention before publishing."
              : `Saved on this device · ${wallet ? "connected wallet" : "before sign-in"}`}
          </p>
        </div>
        <a className="inline-link" href="/app/drafts">
          All drafts →
        </a>
      </div>
      <nav className="wizard-steps" aria-label="Creation steps">
        {steps.map((label, i) => (
          <button
            type="button"
            className={i === step ? "current" : ""}
            aria-current={i === step ? "step" : undefined}
            key={label}
            disabled={i === 0 || i > step || busy || publishing}
            onClick={() => change(d, i)}
          >
            <span>{i + 1}</span>
            {label}
          </button>
        ))}
      </nav>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {session.issue && (
        <div role="alert" className="alert">
          <p>
            {session.issue} Your current edits remain on this page. Export them
            before leaving or reloading.
          </p>
          <div className="cta-row">
            <button className="secondary" onClick={save}>
              Retry save
            </button>
            <button className="secondary" onClick={() => downloadDraft(draft)}>
              Export current edits
            </button>
            <button
              className="secondary"
              onClick={() => {
                setSession(load(owner, draftId));
                setPreview(null);
                setAccepted(false);
              }}
            >
              Reload saved draft
            </button>
          </div>
        </div>
      )}
      <div className="wizard-layout">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            advance();
          }}
        >
          <fieldset disabled={busy || publishing}>
            {step === 1 && (
              <section className="panel">
                <h2>Project & scope</h2>
                <p className="muted">
                  Be specific about what is included, what is excluded and what
                  the client can check.
                </p>
                <Field
                  label="Project name"
                  value={d.title}
                  onChange={(v) => update("title", v)}
                />
                <Field
                  label="Client wallet address · required before publishing"
                  required={false}
                  value={d.client}
                  placeholder="G…"
                  onChange={(v) => update("client", v)}
                />
                <p className="field-help">
                  You can add this later. The client address is fixed when you
                  publish.
                </p>
                <Field
                  area
                  label="Included work"
                  value={d.scope}
                  onChange={(v) => update("scope", v)}
                />
                <Field
                  area
                  label="Excluded work"
                  value={d.exclusions}
                  onChange={(v) => update("exclusions", v)}
                />
                <Field
                  area
                  label="Deliverables"
                  value={d.deliverables}
                  onChange={(v) => update("deliverables", v)}
                />
              </section>
            )}
            {step === 2 && (
              <section className="panel">
                <h2>Milestones, in order</h2>
                <p className="muted">
                  One to three sequential stages. The client funds the total
                  before work starts.
                </p>
                {d.stages.map((s, i) => (
                  <div className="milestone-form" key={i}>
                    <div className="row">
                      <h3>Milestone {i + 1}</h3>
                      {d.stages.length > 1 && (
                        <button
                          type="button"
                          className="text"
                          onClick={() =>
                            update(
                              "stages",
                              d.stages.filter((_, j) => j !== i),
                            )
                          }
                        >
                          Remove milestone {i + 1}
                        </button>
                      )}
                    </div>
                    <Field
                      label={`Milestone ${i + 1} name`}
                      value={s.name}
                      onChange={(v) => stage(i, "name", v)}
                    />
                    <div className="two">
                      <Field
                        label={`Milestone ${i + 1} amount · DemoUSD`}
                        value={s.amount}
                        onChange={(v) => stage(i, "amount", v)}
                      />
                      {!d.fast && (
                        <Field
                          label={`Milestone ${i + 1} delivery · days (1–30)`}
                          value={s.duration}
                          onChange={(v) => stage(i, "duration", v)}
                        />
                      )}
                    </div>
                    <Field
                      area
                      label={`Milestone ${i + 1} acceptance checklist · one item per line`}
                      value={s.checklist}
                      onChange={(v) => stage(i, "checklist", v)}
                    />
                  </div>
                ))}
                {d.stages.length < 3 && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() =>
                      update("stages", [
                        ...d.stages,
                        { name: "", amount: "", duration: "7", checklist: "" },
                      ])
                    }
                  >
                    ＋ Add milestone
                  </button>
                )}
              </section>
            )}
            {step === 3 && (
              <section className="panel">
                <h2>Cooperation rules</h2>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={d.fast}
                    onChange={(e) => update("fast", e.target.checked)}
                  />
                  Use fast Testnet windows · 120s delivery / 60s review / 30s
                  grace
                </label>
                {d.fast ? (
                  <div className="warning">
                    Every milestone has only 120 seconds for delivery, 30
                    seconds of grace and 60 seconds for review. These windows
                    are fixed at publication.
                  </div>
                ) : (
                  <>
                    <Field
                      label="Review window · hours (24–168)"
                      value={d.review}
                      onChange={(v) => update("review", v)}
                    />
                    <p>Delivery grace: 24 hours for each stage.</p>
                  </>
                )}
                <Field
                  label="Offer validity · hours (maximum 48)"
                  value={d.offer}
                  onChange={(v) => update("offer", v)}
                />
                <p>
                  The next stage starts after the previous stage settles. Review
                  expiry enables a developer transaction; it does not settle
                  automatically.
                </p>
                <div className="warning">
                  <strong>
                    The fixed resolver can divide the current stage and end the
                    project.
                  </strong>
                  <p>
                    Future stages refund to the client. Past settlements remain.
                    There is no response deadline or automatic fallback.
                  </p>
                  <code>
                    {config?.roles?.resolver ||
                      "The fixed resolver is shown when the deployment configuration is available."}
                  </code>
                </div>
              </section>
            )}
            {step === 4 && (
              <section className="panel wizard-review">
                <div className="section-heading">
                  <h2>Client preview</h2>
                  <span className="muted">Draft · not published</span>
                </div>
                <h3>{d.title}</h3>
                <dl className="template-scope">
                  <dt>Included</dt>
                  <dd>{d.scope}</dd>
                  <dt>Excluded</dt>
                  <dd>{d.exclusions}</dd>
                  <dt>Deliverables</dt>
                  <dd>{d.deliverables}</dd>
                </dl>
                {d.stages.map((s, i) => (
                  <article className="review-milestone" key={i}>
                    <strong>
                      {i + 1}. {s.name}
                    </strong>
                    <span>{s.amount || "—"} DemoUSD</span>
                    <p>
                      {d.fast ? "120 seconds" : `${s.duration} days`} after
                      activation
                    </p>
                    <ul>
                      {s.checklist
                        .split("\n")
                        .filter(Boolean)
                        .map((c, j) => (
                          <li key={j}>{c}</li>
                        ))}
                    </ul>
                  </article>
                ))}
                <p>
                  Client:{" "}
                  <code>
                    {d.client ||
                      "Add the fixed client wallet in Project & scope before publishing."}
                  </code>
                </p>
                <p>
                  Full escrow: {total} DemoUSD. Review:{" "}
                  {d.fast ? "60 seconds" : d.review + " hours"}. Grace:{" "}
                  {d.fast ? "30 seconds" : "24 hours"}.
                </p>
                <p className="muted">
                  The offer expiry is set when you prepare the final terms
                  below.
                </p>
                {!wallet ? (
                  <button type="button" onClick={connect}>
                    Connect wallet to prepare final terms
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={
                      !config?.token || !!session.issue || session.dirty
                    }
                    onClick={() => {
                      try {
                        setPreview({
                          terms: draftTerms(d, wallet, config),
                          createdAt: Date.now(),
                        });
                        setAccepted(false);
                        setError("");
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    {preview ? "Refresh final terms" : "Prepare fixed terms"} →
                  </button>
                )}
                {preview && (
                  <div className="final-terms">
                    <h3>Final terms for your signature</h3>
                    <TermsView t={preview.terms} />
                    {!previewCurrent && (
                      <p className="warning">
                        Refresh and review the final terms before publishing.
                        The preview is valid for five minutes.
                      </p>
                    )}
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={accepted}
                        onChange={(e) => setAccepted(e.target.checked)}
                      />
                      I reviewed these fixed terms, full escrow and the timeout
                      and resolver rules.
                    </label>
                    <button
                      type="button"
                      disabled={
                        !previewCurrent ||
                        !accepted ||
                        !!session.issue ||
                        session.dirty
                      }
                      onClick={publish}
                    >
                      Sign & publish project →
                    </button>
                  </div>
                )}
              </section>
            )}
            <div className="wizard-controls">
              {step > 1 && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => change(d, step - 1)}
                >
                  ← Back
                </button>
              )}
              <button type="button" className="secondary" onClick={save}>
                Save draft
              </button>
              {step < 4 && <button type="submit">Continue →</button>}
            </div>
          </fieldset>
        </form>
        <aside className="panel wizard-summary">
          <p className="eyebrow">AGREEMENT SUMMARY</p>
          <h2>{d.title || "Untitled project"}</h2>
          <dl>
            <div>
              <dt>Milestones</dt>
              <dd>{d.stages.length} sequential</dd>
            </div>
            <div>
              <dt>Full escrow</dt>
              <dd>{total} DemoUSD</dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd>Stellar Testnet</dd>
            </div>
            <div>
              <dt>Platform fee</dt>
              <dd>0%</dd>
            </div>
          </dl>
          <p>
            Client pays every milestone in one deposit. Settlement assigns
            funds; a separate withdrawal sends them to the fixed wallet.
          </p>
          <p className="draft-storage-note">
            {wallet
              ? "Saved for this wallet in this browser."
              : "Saved locally before sign-in. Connect and explicitly copy it to your wallet before publishing."}{" "}
            Drafts contain private project text and are not synced to other
            devices.
          </p>
          <button
            type="button"
            className="text"
            onClick={() => downloadDraft(draft)}
          >
            Export draft JSON
          </button>
        </aside>
      </div>
    </div>
  );
}

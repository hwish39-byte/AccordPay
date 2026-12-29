import { useEffect, useState } from "react";
import { api } from "../lib/api.ts";
import { projectPath } from "../routes.ts";
import { workspaceState } from "../../../shared/workspace.ts";
import { display } from "../../../shared/amounts.ts";
import { digest, matchTerms, type Terms } from "../../../shared/snapshot.ts";
export default function Published({ id, wallet, refresh }: any) {
  const [loaded, setLoaded] = useState<any>(null),
    [error, setError] = useState(""),
    [copied, setCopied] = useState("");
  const [retry, setRetry] = useState(0);
  const context = JSON.stringify([id, wallet]);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    setLoaded(null);
    setError("");
    setCopied("");
    api("/orders/" + id, undefined, { signal: controller.signal })
      .catch(async () => ({
        order: await (await import("../../../shared/chain.ts")).read(id),
      }))
      .then(async (data) => {
        let terms: Terms | undefined;
        if (
          wallet &&
          [
            data.order.config.provider,
            data.order.config.client,
            data.order.config.resolver,
          ].includes(wallet)
        ) {
          try {
            const t = await api(
              "/snapshots/" + data.order.config.terms_hash,
              undefined,
              { signal: controller.signal },
            );
            matchTerms(t, data.order, await digest(t));
            terms = t;
          } catch {
            /* Public status remains usable without private terms. */
          }
        }
        if (live) setLoaded({ context, order: data.order, terms });
      })
      .catch((e) => {
        if (live) setError((e as Error).message);
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [id, wallet, refresh, retry]);
  if (!loaded || loaded.context !== context)
    return (
      <section className="panel">
        <h1>Checking your project.</h1>
        <p role={error ? "alert" : "status"}>
          {error || "Reading the confirmed project state…"}
        </p>
        {error && (
          <button onClick={() => setRetry((n) => n + 1)}>
            Retry project read
          </button>
        )}
      </section>
    );
  const o = loaded.order,
    status = workspaceState(o, wallet, Math.floor(Date.now() / 1000)).status;
  const clientUrl = location.origin + "/orders/" + id + "/confirm",
    projectUrl = location.origin + projectPath(id);
  const provider = wallet === o.config.provider;
  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label + " copied.");
    } catch {
      setCopied("Clipboard unavailable. Select and copy the link below.");
    }
  };
  return (
    <div className="published-page">
      <div className="workspace-title">
        <div>
          <p className="eyebrow">CONFIRMED PROJECT · STELLAR TESTNET</p>
          <h1>
            {status === "Published"
              ? "Your agreement is published."
              : "Your project is on chain."}
          </h1>
          <p>
            {status === "Published"
              ? "The fixed client can now review the terms and escrow the full price."
              : `Current status: ${status}. Open the project to follow its next step.`}
          </p>
        </div>
        <a className="button-link" href={projectPath(id)}>
          Open project →
        </a>
      </div>
      <div className="sharing-layout">
        <section className="panel share-card">
          <p className="eyebrow">
            {status === "Published"
              ? "NEXT · SHARE WITH YOUR CLIENT"
              : "PROJECT LINKS"}
          </p>
          <h2>{loaded.terms?.title || "Fixed project agreement"}</h2>
          <p>
            Share the review link with the fixed client. The link locates the
            project; private terms still require a participant wallet login.
          </p>
          <label className="field">
            <span>Client review link</span>
            <input
              readOnly
              value={clientUrl}
              onFocus={(e) => e.currentTarget.select()}
            />
          </label>
          <div className="cta-row">
            <button onClick={() => copy(clientUrl, "Client review link")}>
              Copy client review link
            </button>
            <a className="inline-link" href={"/orders/" + id + "/confirm"}>
              Open client review page ↗
            </a>
          </div>
          <label className="field">
            <span>Project workspace link</span>
            <input
              readOnly
              value={projectUrl}
              onFocus={(e) => e.currentTarget.select()}
            />
          </label>
          <button
            className="secondary"
            onClick={() => copy(projectUrl, "Project workspace link")}
          >
            Copy project link
          </button>
          {copied && (
            <p role="status" className="notice">
              {copied}
            </p>
          )}
          {!provider && (
            <p className="muted">
              Connect the publishing developer’s wallet to view its private
              project details. Only the fixed client can fund this agreement.
            </p>
          )}
        </section>
        <aside className="panel share-facts">
          <h2>Fixed before funding.</h2>
          <dl>
            <dt>Client</dt>
            <dd>
              <code>{o.config.client}</code>
            </dd>
            <dt>Full escrow</dt>
            <dd>{display(o.total)} DemoUSD</dd>
            <dt>Milestones</dt>
            <dd>{o.stages.length} sequential</dd>
            <dt>Offer expires</dt>
            <dd>
              {new Date(
                Number(o.config.offer_expires_at) * 1000,
              ).toLocaleString()}
            </dd>
            <dt>Status</dt>
            <dd>{status}</dd>
          </dl>
          <p>
            Published terms cannot be edited. The client funds the total in one
            transaction; stage settlement and wallet withdrawal remain separate.
          </p>
          {status === "Expired" && (
            <p className="warning">
              The unpaid offer expired. This review link can no longer be used
              to fund it.
            </p>
          )}
          <a className="inline-link" href="/app/drafts">
            View your saved drafts →
          </a>
        </aside>
      </div>
    </div>
  );
}

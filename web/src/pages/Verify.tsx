import { useEffect } from "react";
import data from "../data/public-evidence.json";
import type { PublicPath } from "../../../shared/public-evidence.ts";
import { display } from "../../../shared/amounts.ts";
import FundsFlow from "../components/FundsFlow.tsx";
import { TxLink, Limits } from "../components/PublicCommon.tsx";
import contractLog from "../../../evidence/contract-tests.txt?url";
import serviceLog from "../../../evidence/service-tests.txt?url";
import publicRecord from "../data/public-evidence.json?url";
export default function Verify() {
  useEffect(() => {
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  const paths: PublicPath[] = data.paths,
    d = data.deployment;
  return (
    <div className="public-page verify-page">
      <div className="page-intro">
        <h1>Evidence you can follow.</h1>
        <p className="lead">
          Recorded transactions, final allocations and the limits of what has
          been verified.
        </p>
        <p>
          Historical archive. This page does not query Testnet or report live CI
          status.
        </p>
        <p>
          Current source and local verification are documented separately in
          README.md, docs/verification-index.md and deliverables/manifest.json.
          The manifest's base commit does not include uncommitted local changes.
        </p>
        <p>
          <a
            className="inline-link"
            href="https://github.com/hwish39-byte/AccordPay"
            target="_blank"
            rel="noreferrer"
          >
            Source repository · configured Git origin ↗
          </a>{" "}
          Latest local changes may still be awaiting commit and push.
        </p>
        <a className="inline-link" href={publicRecord} download>
          Download selected public ledger records →
        </a>
      </div>
      <section className="deployment-section">
        <h2>One order. One escrow contract.</h2>
        <dl className="provenance">
          <div>
            <dt>Network</dt>
            <dd>Stellar Testnet · {d.network}</dd>
          </div>
          <div>
            <dt>Asset</dt>
            <dd>
              DemoUSD · 7 decimals · no real USD value or redemption promise
            </dd>
          </div>
          <div>
            <dt>Token contract</dt>
            <dd>
              <a
                className="evidence-link"
                href={
                  "https://stellar.expert/explorer/testnet/contract/" + d.token
                }
                target="_blank"
                rel="noreferrer"
              >
                {d.token} ↗
              </a>
            </dd>
          </div>
          <div>
            <dt>Issuer</dt>
            <dd>
              <code>{d.issuer}</code>
            </dd>
          </div>
          <div>
            <dt>WASM hash</dt>
            <dd>
              <code>{d.wasm_hash}</code>
            </dd>
          </div>
          <div>
            <dt>Source + Cargo.lock hash</dt>
            <dd>
              <code>{d.source_hash}</code>Source digest, not a Git commit and
              not a digest of this updated frontend.
            </dd>
          </div>
          <div>
            <dt>Built</dt>
            <dd>{d.built_at} · deployments/testnet.json</dd>
          </div>
          <div>
            <dt>Upload transaction</dt>
            <dd>
              <TxLink hash={d.wasm_upload_tx} />
            </dd>
          </div>
        </dl>
      </section>
      <section>
        <h2>What each verification level means.</h2>
        <div className="verification-levels">
          <article>
            <h3>Contract SDK tests</h3>
            <p>
              18 test groups passed in the archived log: authorization,
              settlement, rollback and persistent snapshot/TTL recovery.
            </p>
            <a className="evidence-link" href={contractLog}>
              evidence/contract-tests.txt
            </a>
            <p className="muted">
              Execution timestamp absent in log; captured by
              source-manifest.json at {data.archiveCapturedAt}.
            </p>
          </article>
          <article>
            <h3>Service & shared logic</h3>
            <p>
              7 tests passed in the archived log: encoding, terms, fees,
              sessions and private access.
            </p>
            <a className="evidence-link" href={serviceLog}>
              evidence/service-tests.txt
            </a>
            <p className="muted">
              Execution timestamp absent in log; archive captured{" "}
              {data.archiveCapturedAt}. These counts precede this UI change.
            </p>
          </article>
          <article>
            <h3>Testnet scripts</h3>
            <p>
              Four completed funds paths. Independent RPC re-query recorded at{" "}
              {data.auditAt}, source: evidence/audit.json. Checkpoints below
              retain their own record times.
            </p>
          </article>
          <article>
            <h3>Browser wallet</h3>
            <p>
              Normal two-stage path complete in Chrome / Varial. User performed
              signing; receipts and state independently checked. Not every
              signing dialog was directly observed.
            </p>
            <p>
              <strong>Pending:</strong> review timeout, delivery overdue and
              dispute browser paths. A successful script is not a browser wallet
              test.
            </p>
            <p className="muted">
              Source: evidence/browser-normal.json and
              browser-verification.json. The latter’s initial date is
              2026-12-26; the detailed completed normal record was checked
              2026-12-27T08:41:16.228Z. Its “four_browser_operated_funds_paths”
              remains false.
            </p>
          </article>
        </div>
      </section>
      <section>
        <h2>Four script paths, plus a separate browser record.</h2>
        <div className="result-summary">
          {paths
            .filter((p) => !p.browser)
            .map((p) => {
              const f = p.checkpoints.at(-1)!.funds;
              return (
                <a key={p.id} href={"#" + p.id}>
                  <strong>{p.title}</strong>
                  <span>
                    Developer {display(f.provider_withdrawn)} / Client{" "}
                    {display(f.client_withdrawn)} DemoUSD withdrawn
                  </span>
                </a>
              );
            })}
        </div>
        {paths.map((p) => {
          const last = p.checkpoints.at(-1)!;
          return (
            <article className="verified-path" id={p.id} key={p.id}>
              <div className="row">
                <h2>{p.title}</h2>
                <span className="record-type">
                  {p.browser ? "Browser wallet execution" : "Script execution"}{" "}
                  · {p.complete ? "Recorded complete" : "Incomplete"}
                </span>
              </div>
              <p>
                Source: {p.source} · {p.checkpoints[0].at} to {last.at}
              </p>
              <p>
                <a className="inline-link" href={"/orders/" + p.contract}>
                  Read current order →
                </a>
              </p>
              <a
                className="evidence-link contract-id"
                href={
                  "https://stellar.expert/explorer/testnet/contract/" +
                  p.contract
                }
                target="_blank"
                rel="noreferrer"
              >
                {p.contract} ↗
              </a>
              <details>
                <summary>
                  Operation sequence & transaction receipts (
                  {p.checkpoints.length})
                </summary>
                <ol className="receipt-list">
                  {p.checkpoints.map((c, i) => (
                    <li key={i}>
                      <strong>{c.label}</strong>
                      <span>
                        {c.actor} · {c.at}
                      </span>
                      {c.tx && <TxLink hash={c.tx} />}
                    </li>
                  ))}
                </ol>
              </details>
              <FundsFlow
                funds={last.funds}
                previous={p.checkpoints.at(-2)?.funds}
                context="Final archived checkpoint"
              />
              <p>
                Total allocation: Developer{" "}
                {display(
                  (
                    BigInt(last.funds.provider_pending) +
                    BigInt(last.funds.provider_withdrawn)
                  ).toString(),
                )}{" "}
                / Client{" "}
                {display(
                  (
                    BigInt(last.funds.client_pending) +
                    BigInt(last.funds.client_withdrawn)
                  ).toString(),
                )}{" "}
                DemoUSD. Final order status: {last.status}. Allocation and
                withdrawals are recorded separately above.
              </p>
              <a className="inline-link" href={"/demo?path=" + p.id}>
                Explore these checkpoints without a wallet →
              </a>
            </article>
          );
        })}
      </section>
      <section>
        <h2>Known limits.</h2>
        <ul className="limitations">
          <li>
            Testnet can reset; RPC history is finite. Explorer links may stop
            resolving while these archived receipts remain historical records.
          </li>
          <li>
            The Resolver has no response deadline or fallback refund; disputed
            funds can remain locked indefinitely.
          </li>
          <li>
            Actual restoration of archived Testnet entries is unverified. SDK
            persistent snapshot restoration and TTL tests are a different
            verification level.
          </li>
          <li>
            The three exception browser wallet paths remain unverified,
            including Resolver browser participation.
          </li>
          <li>
            No externally hosted application or completed demo video is
            supplied. The configured repository link is not proof that this
            local delivery has been pushed.
          </li>
          <li>
            This archive does not attest to the updated frontend. Dated P0, SDK
            and reliability reports are historical stages. Current local checks
            and delivery hashes are indexed in docs/verification-index.md, not
            as live CI or new wallet execution.
          </li>
        </ul>
        <Limits />
      </section>
    </div>
  );
}

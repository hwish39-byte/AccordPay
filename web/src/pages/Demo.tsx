import { useState } from "react";
import data from "../data/public-evidence.json";
import type { PublicPath } from "../../../shared/public-evidence.ts";
import FundsFlow from "../components/FundsFlow.tsx";
import { TxLink } from "../components/PublicCommon.tsx";
const paths: PublicPath[] = data.paths;
const explanation: Record<string, string> = {
  Published:
    "The developer published fixed terms. No funds have been deposited.",
  fund: "The client escrowed the full project price. All deposited funds remain unallocated.",
  submit_delivery:
    "The developer submitted a delivery manifest. Review begins; funds have not moved.",
  approve:
    "The client approved this stage. Its amount becomes developer pending. The next stage activates automatically if one remains.",
  settle_after_review:
    "After the review window elapsed, the developer sent a settlement transaction. Expiry alone did not settle the stage.",
  terminate_overdue:
    "After delivery plus grace elapsed, the client sent a termination transaction assigning unallocated funds back to the client.",
  raise_dispute:
    "The client raised a dispute on stage two. Normal settlement paused; the Resolver has no response deadline.",
  resolve_dispute:
    "The Resolver assigned 4 DemoUSD of stage two to the developer and 6 to the client. Stage three’s 10 was refunded. Stage one’s 10 stayed with the developer. The order terminated.",
  withdraw:
    "The participant withdrew their assigned balance to their fixed wallet. This is separate from settlement.",
};
const browserLabels = [
  "Published",
  "fund",
  "submit_delivery",
  "approve",
  "submit_delivery",
  "approve",
  "withdraw",
];
export default function Demo() {
  const [pathId, setPathId] = useState(() => {
      const requested = new URLSearchParams(location.search).get("path");
      return paths.some((p) => p.id === requested) ? requested! : "normal";
    }),
    [step, setStep] = useState(0),
    [role, setRole] = useState("Developer");
  const path = paths.find((p) => p.id === pathId)!,
    cp = path.checkpoints[step],
    previous = path.checkpoints[step - 1];
  const operation = path.browser ? browserLabels[step] : cp.label;
  const next =
    cp.status === "Published"
      ? "Client: review terms and fund."
      : cp.status === "Disputed"
        ? "Resolver: review evidence and send a resolution; no response deadline."
        : ["Completed", "Terminated"].includes(cp.status)
          ? BigInt(cp.funds.provider_pending) +
              BigInt(cp.funds.client_pending) >
            0n
            ? "Participants with pending funds: send a withdrawal transaction."
            : "No further payment action; all recorded funds have been withdrawn."
          : cp.phase === "Submitted"
            ? "Client: review delivery. Developer may settle after the review window by sending a transaction."
            : "Developer: deliver the next milestone. Client may terminate if delivery plus grace expires.";
  return (
    <div className="public-page demo-page">
      <div className="page-intro">
        <h1>Walk through a project.</h1>
        <p className="lead">
          No wallet, login or signature. Read the recorded steps and see who
          acts next.
        </p>
        <p>
          <strong>Interactive demonstration</strong> · Controls only select
          archived checkpoints. Nothing here sends a transaction.
        </p>
      </div>
      <div className="demo-controls">
        <label>
          Funds path
          <select
            value={pathId}
            onChange={(e) => {
              setPathId(e.target.value);
              setStep(0);
            }}
          >
            {paths.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
                {p.browser ? "" : " · script"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Observation perspective
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {["Developer", "Client", "Resolver"].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="perspective">
        Viewing as {role}.{" "}
        {role === "Developer"
          ? "Track delivery obligations, allocations and separate withdrawals."
          : role === "Client"
            ? "Track full funding, acceptance and refund rights."
            : "Track the current disputed stage; prior allocations cannot be changed."}{" "}
        This does not connect a wallet, impersonate an address or grant
        permissions.
      </p>
      <div className="demo-layout">
        <nav aria-label="Recorded checkpoints" className="checkpoint-nav">
          <ol>
            {path.checkpoints.map((c, i) => (
              <li key={i}>
                <button
                  className={step === i ? "current-step" : "secondary"}
                  aria-current={step === i ? "step" : undefined}
                  onClick={() => setStep(i)}
                >
                  {i + 1}.{" "}
                  {path.browser
                    ? browserLabels[i].replaceAll("_", " ")
                    : c.label.replaceAll("_", " ")}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div>
          <section
            className="checkpoint panel"
            aria-live="polite"
            aria-atomic="true"
          >
            <h2>
              Step {step + 1} / {path.checkpoints.length} ·{" "}
              {operation.replaceAll("_", " ")}
            </h2>
            <p className="record-type">
              Historical on-chain verification record ·{" "}
              {path.browser ? "Browser wallet" : "Script execution"}
            </p>
            <p>
              {cp.status} · Stage {cp.stage}: {cp.phase}
            </p>
            <p>{explanation[operation]}</p>
            <p>
              <strong>Recorded actor:</strong>{" "}
              {cp.actor === "provider" ? "Developer" : cp.actor}
            </p>
            <p>
              <strong>Who acts next:</strong> {next}
            </p>
            <small>
              Recorded {cp.at} · {path.source}
              {path.browser && step === 0
                ? " · first checkpoint has no individual timestamp; showing evidence record time"
                : ""}
            </small>
            <p>
              {cp.tx ? (
                <TxLink hash={cp.tx}>Recorded transaction</TxLink>
              ) : (
                "No transaction receipt provided for this checkpoint."
              )}
            </p>
          </section>
          <FundsFlow
            funds={cp.funds}
            previous={previous?.funds}
            context="Historical checkpoint"
          />
          <div className="step-actions">
            <button
              className="secondary"
              disabled={step === 0}
              onClick={() => setStep((s) => s - 1)}
            >
              Previous
            </button>
            <button
              disabled={step === path.checkpoints.length - 1}
              onClick={() => setStep((s) => s + 1)}
            >
              Next step
            </button>
            <button className="secondary" onClick={() => setStep(0)}>
              Restart
            </button>
          </div>
        </div>
      </div>
      <section className="source-note">
        <h2>Keep the sources separate.</h2>
        <p>
          The ledger above is archived evidence, not a live chain read. Script
          paths used fast Testnet windows; the browser path used normal windows.
          No original private agreement or delivery content is exposed here. The
          portal example on the homepage is teaching material and does not match
          historical contract terms.
        </p>
        <div className="cta-row">
          <a className="inline-link" href={"/orders/" + path.contract}>
            Read this order from Testnet →
          </a>
          <a className="inline-link" href={"/verify#" + path.id}>
            Inspect verification →
          </a>
        </div>
        <code>{path.contract}</code>
      </section>
    </div>
  );
}

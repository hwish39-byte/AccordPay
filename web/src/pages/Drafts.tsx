import { useState } from "react";
import { draftOwner } from "../../../shared/project-drafts.ts";
import { drafts } from "../lib/drafts.ts";
import DraftShelf from "../components/DraftShelf.tsx";
export default function Drafts({ wallet, run, go }: any) {
  const [showLocal, setShowLocal] = useState(false);
  return (
    <>
      <div className="workspace-title">
        <div>
          <p className="eyebrow">PROJECT DRAFTS</p>
          <h1>Pick up where you left off.</h1>
          <p>
            Prepare more than one agreement, with a separate draft for each
            project.
          </p>
        </div>
        <a className="button-link" href="/app/projects/new">
          New draft →
        </a>
      </div>
      <DraftShelf key={draftOwner(wallet)} {...{ wallet, run, go }} />
      {wallet && (
        <section className="panel">
          <h2>Prepared something before sign-in?</h2>
          <p>
            Local drafts are separate from wallet-owned drafts. Review them and
            explicitly copy a draft to this wallet before publishing.
          </p>
          <button className="secondary" onClick={() => setShowLocal((v) => !v)}>
            {showLocal ? "Hide local drafts" : "Review local drafts"}
          </button>
          {showLocal && <DraftShelf wallet="" {...{ run, go }} />}
        </section>
      )}
      <details className="legacy-draft">
        <summary>Import a draft from the earlier editor</summary>
        <p>
          Imports a copy into the current identity. The original single-draft
          record stays unchanged.
        </p>
        <button
          className="secondary"
          onClick={() =>
            run(async () => {
              const d = drafts.importLegacy(draftOwner(wallet));
              go("/app/drafts/" + d.id);
            })
          }
        >
          Import legacy draft
        </button>
      </details>
    </>
  );
}

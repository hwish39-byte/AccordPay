import { useState } from "react";
import { draftOwner } from "../../../shared/project-drafts.ts";
import { drafts, useDraftIndex, downloadDraft } from "../lib/drafts.ts";
export default function DraftShelf({ wallet, compact = false, run, go }: any) {
  const owner = draftOwner(wallet),
    { records, error } = useDraftIndex(owner);
  const [deleting, setDeleting] = useState("");
  const items = [...records]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .filter((d) => !compact || !d.publication);
  return (
    <section className="panel draft-shelf">
      <div className="section-heading">
        <h2>{compact ? "Continue a draft" : "Saved on this device"}</h2>
        {compact ? (
          <a className="inline-link" href="/app/drafts">
            View all →
          </a>
        ) : (
          <span className="muted">
            {records.length} draft{records.length === 1 ? "" : "s"}
          </span>
        )}
      </div>
      <p className="draft-storage-note">
        {wallet
          ? "Drafts for the connected wallet."
          : "Local drafts prepared before sign-in."}{" "}
        Private text is saved in this browser. Other devices do not receive it.
      </p>
      {error ? (
        <p role="alert" className="alert">
          Draft storage unavailable. {error}
        </p>
      ) : !items.length ? (
        <div className="quiet-state">
          <p>No {compact ? "unfinished " : ""}drafts for this identity.</p>
          <a className="inline-link" href="/app/projects/new">
            Prepare a project →
          </a>
        </div>
      ) : (
        (compact ? items.slice(0, 3) : items).map((d) => (
          <article className="draft-row" key={d.id}>
            <div>
              <a
                className="draft-title"
                href={
                  d.publication?.contract
                    ? `/app/projects/${d.publication.contract}/share`
                    : `/app/drafts/${d.id}`
                }
              >
                {d.data.title || "Untitled project"}
              </a>
              <p>
                {d.publication?.state === "published"
                  ? "Published"
                  : d.publication
                    ? "Publication needs confirmation"
                    : `Step ${d.step + 1} of 5`}{" "}
                · {d.data.stages.length} milestone
                {d.data.stages.length > 1 ? "s" : ""}
              </p>
              <small>Saved {new Date(d.updatedAt).toLocaleString()}</small>
            </div>
            <div className="draft-row-actions">
              <a
                className="inline-link"
                href={
                  d.publication?.contract
                    ? `/app/projects/${d.publication.contract}/share`
                    : `/app/drafts/${d.id}`
                }
              >
                {d.publication?.state === "published"
                  ? "Open share page"
                  : d.publication
                    ? "Check publication"
                    : "Continue"}{" "}
                →
              </a>
              {!compact && (
                <>
                  <button className="text" onClick={() => downloadDraft(d)}>
                    Export
                  </button>
                  {d.publication?.state !== "publishing" && (
                    <>
                      <button
                        className="text"
                        onClick={() =>
                          run(async () => {
                            const copy = drafts.create(
                              owner,
                              {
                                ...d.data,
                                title:
                                  (d.data.title || "Untitled project") +
                                  " (copy)",
                              },
                              1,
                            );
                            go("/app/drafts/" + copy.id);
                          })
                        }
                      >
                        Duplicate
                      </button>
                      <button
                        className="text"
                        onClick={() => setDeleting(d.id)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </>
              )}
              {!compact && deleting === d.id && (
                <div className="draft-delete-confirm">
                  <p>
                    Delete this saved draft from this browser? This does not
                    affect an on-chain project.
                  </p>
                  <button className="secondary" onClick={() => setDeleting("")}>
                    Keep draft
                  </button>
                  <button
                    onClick={() =>
                      run(async () => {
                        drafts.remove(owner, d.id);
                        setDeleting("");
                      })
                    }
                  >
                    Delete saved draft
                  </button>
                </div>
              )}
            </div>
          </article>
        ))
      )}
    </section>
  );
}

import TemplatePicker from "../components/TemplatePicker.tsx";
import { drafts } from "../lib/drafts.ts";
import { draftOwner } from "../../../shared/project-drafts.ts";
export default function Templates({ wallet, go, run }: any) {
  return (
    <>
      <div className="workspace-title">
        <div>
          <p className="eyebrow">PROJECT TEMPLATES</p>
          <h1>A clear starting point.</h1>
          <p>
            Start with a scope and acceptance checklist. Make it your own before
            publishing.
          </p>
        </div>
        <a className="inline-link" href="/app/drafts">
          View saved drafts →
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
}

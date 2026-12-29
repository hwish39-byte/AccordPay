import { useState } from "react";
import { projectTemplates } from "../../../shared/project-templates.ts";
import type { DraftData } from "../../../shared/project-drafts.ts";
export default function TemplatePicker({
  onUse,
}: {
  onUse: (data: DraftData) => void;
}) {
  const [selected, setSelected] = useState("website");
  const template = projectTemplates.find((t) => t.id === selected)!;
  return (
    <div className="template-layout">
      <div
        className="template-options"
        role="group"
        aria-label="Project templates"
      >
        {projectTemplates.map((t) => (
          <button
            type="button"
            className={`template-choice ${selected === t.id ? "chosen" : ""}`}
            aria-pressed={selected === t.id}
            key={t.id}
            onClick={() => setSelected(t.id)}
          >
            <span className="eyebrow">{t.category}</span>
            <strong>{t.name}</strong>
            <span>{t.description}</span>
            <small>
              {t.data.stages.length} milestone
              {t.data.stages.length > 1 ? "s" : ""} · editable draft
            </small>
          </button>
        ))}
      </div>
      <section className="panel template-preview">
        <p className="eyebrow">TEMPLATE PREVIEW</p>
        <h2>{template.name}</h2>
        <p>{template.description}</p>
        {selected !== "blank" && (
          <>
            <dl className="template-scope">
              <dt>Included</dt>
              <dd>{template.data.scope}</dd>
              <dt>Excluded</dt>
              <dd>{template.data.exclusions}</dd>
              <dt>Deliverables</dt>
              <dd>{template.data.deliverables}</dd>
            </dl>
            <ol className="template-stages">
              {template.data.stages.map((s) => (
                <li key={s.name}>
                  <strong>{s.name}</strong>
                  <small>
                    {s.duration} days after activation · set your own price
                  </small>
                  <ul>
                    {s.checklist.split("\n").map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </>
        )}
        <p className="muted">
          You can edit the scope and prices before publishing. All milestones
          are funded together; settlement and withdrawal stay separate.
        </p>
        <button onClick={() => onUse(structuredClone(template.data))}>
          {selected === "blank" ? "Create a blank draft" : "Use this template"}{" "}
          →
        </button>
      </section>
    </div>
  );
}

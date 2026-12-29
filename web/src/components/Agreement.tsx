import type { Terms } from "../../../shared/snapshot.ts";
import { display } from "../../../shared/amounts.ts";
import { time } from "../lib/format.ts";
export function Field({
  label,
  value,
  onChange,
  placeholder = "",
  area = false,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
  area?: boolean;
  required?: boolean;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {area ? (
        <textarea
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}
export function TermsView({ t }: { t: Terms }) {
  return (
    <div className="terms">
      <h3>{t.title}</h3>
      <dl>
        <dt>Included</dt>
        <dd>{t.scope}</dd>
        <dt>Excluded</dt>
        <dd>{t.exclusions}</dd>
        <dt>Deliverables</dt>
        <dd>{t.deliverables}</dd>
      </dl>
      {t.stages.map((s, i) => (
        <div className="terms-stage" key={i}>
          <strong>
            {i + 1}. {s.name} <span>{display(s.amount)} DemoUSD</span>
          </strong>
          <p>Delivery within {s.delivery_duration}s of activation</p>
          <ul>
            {s.checklist.map((c, j) => (
              <li key={j}>{c}</li>
            ))}
          </ul>
        </div>
      ))}
      <p>
        Review: {t.review_duration}s · Grace: {t.grace_duration}s · Offer
        expires: {time(t.offer_expires_at)}
      </p>
      <p>
        {t.fast ? "Fast Testnet demo windows. " : ""}Review expiry requires a
        provider transaction to settle.
      </p>
      <p>
        Provider <code>{t.provider}</code>
      </p>
      <p>
        Client <code>{t.client}</code>
      </p>
      <p>
        Resolver <code>{t.resolver}</code>
      </p>
      <p>
        Fixed DemoUSD asset <code>{t.token}</code>
      </p>
      <div className="warning">
        The resolver can allocate the current milestone between both parties,
        refund future milestones and end the order. If they do not respond,
        funds may remain locked. No automatic fallback.
      </div>
      <p className="muted">
        Version 1 · Immutable terms · Testnet only · No redemption promise
      </p>
    </div>
  );
}

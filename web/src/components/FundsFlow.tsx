import { fundsModel, signedAmount, type Funds } from "../../../shared/funds.ts";
import { display } from "../../../shared/amounts.ts";
const labels = {
  locked: "Unallocated escrow",
  provider_pending: "Developer · settled, awaiting withdrawal",
  client_pending: "Client · settled, awaiting withdrawal",
  provider_withdrawn: "Developer · withdrawn to fixed wallet",
  client_withdrawn: "Client · withdrawn to fixed wallet",
};
export default function FundsFlow({
  funds,
  previous,
  context,
}: {
  funds?: Funds | null;
  previous?: Funds;
  context: string;
}) {
  if (!funds)
    return (
      <section className="fund-flow panel" aria-label="Funds allocation">
        <h2>Funds temporarily unavailable · 暂不可用</h2>
        <p>Retry the chain read. Unavailable values are not zero balances.</p>
      </section>
    );
  let model;
  try {
    model = fundsModel(funds, previous);
  } catch {
    return (
      <section className="panel" role="alert">
        Funds temporarily unavailable · ledger could not be verified.
      </section>
    );
  }
  return (
    <section className="fund-flow panel" aria-label="Funds allocation">
      <div className="row">
        <h2>Where the funds stand</h2>
        <span>{context}</span>
      </div>
      <p className="deposit">
        <strong>{display(funds.deposited)} DemoUSD</strong> recorded deposit{" "}
        {model.depositDelta !== null && (
          <small>({signedAmount(model.depositDelta)} this step)</small>
        )}
      </p>
      <div className="allocation-bar" aria-hidden="true">
        {model.entries.map((e) => (
          <span
            className={"fund-" + e.key}
            key={e.key}
            style={{ width: e.percent + "%" }}
          />
        ))}
      </div>
      {model.deposited === 0n && (
        <p>No payment recorded. No funds are held for this order.</p>
      )}
      <dl className="allocation-list">
        {model.entries.map((e) => (
          <div key={e.key}>
            <dt>
              <i className={"fund-" + e.key} />
              {labels[e.key]}
            </dt>
            <dd>
              {display(e.amount.toString())}
              <small> DemoUSD</small>
              {e.delta !== null && (
                <span className="delta">{signedAmount(e.delta)} this step</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="muted">
        Settlement assigns funds. Withdrawal is a separate transaction.
        Cumulative withdrawals are this order’s history, not current wallet
        balances.
      </p>
      <details>
        <summary>Detailed ledger & conservation</summary>
        <p>D = L + P + C + WP + WC</p>
        <dl className="raw-ledger">
          {(
            ["deposited", ...model.entries.map((e) => e.key)] as (keyof Funds)[]
          ).map((k) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{funds[k]} smallest units</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}

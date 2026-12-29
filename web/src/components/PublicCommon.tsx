export function Boundaries() {
  return (
    <section className="safety-note" aria-label="Testnet boundaries">
      <strong>
        Stellar Testnet · DemoUSD has no real USD value or redemption promise.
      </strong>
      <p>
        Settlement and withdrawal are separate actions. Timeout settlement
        requires a user transaction. The Resolver has no response deadline;
        disputed funds may remain locked indefinitely.
      </p>
    </section>
  );
}
export function TxLink({
  hash,
  children,
}: {
  hash: string;
  children?: React.ReactNode;
}) {
  return (
    <a
      className="evidence-link"
      href={`https://stellar.expert/explorer/testnet/tx/${hash}`}
      target="_blank"
      rel="noreferrer"
    >
      {children || `${hash.slice(0, 10)}…${hash.slice(-8)}`} ↗
    </a>
  );
}
export function Limits() {
  return (
    <div className="boundary-questions">
      {[
        [
          "What if the developer does not deliver?",
          "After the delivery cutoff plus grace, the client can send a termination transaction. The current and future unallocated stages are assigned back to the client; prior allocations remain unchanged. Withdrawal is separate.",
        ],
        [
          "What if the client does not review?",
          "After the review window, the developer can send a settlement transaction. The timer does not move funds automatically.",
        ],
        [
          "What if we disagree?",
          "Either party can raise a dispute while eligible. The fixed Resolver can split the current stage, refund future stages and end the order. They cannot change prior allocations or pay a third party.",
        ],
        [
          "What if the Resolver does not respond?",
          "There is no response deadline or automatic fallback. Funds can stay locked indefinitely. Choose this fixed participant before funding.",
        ],
        [
          "What if the document service is unavailable?",
          "SQLite and the frontend cannot change escrow ownership. Known contracts can still be read directly from Testnet when RPC is available. Private terms may be unavailable; funding stays disabled without verified terms. Keep copies of your agreement and material manifests.",
        ],
      ].map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}

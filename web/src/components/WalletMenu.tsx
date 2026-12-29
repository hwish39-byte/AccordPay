import { useEffect, useId, useRef, useState } from "react";
import { short } from "../lib/format.ts";

export default function WalletMenu({
  address,
  busy,
  onLeave,
}: {
  address: string;
  busy: boolean;
  onLeave: (switchWallet: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="wallet-menu" ref={root}>
      <button
        ref={trigger}
        className="wallet"
        aria-label={`Wallet menu ${short(address)}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {short(address)} <span aria-hidden="true">⌄</span>
      </button>
      {open && (
        <section id={id} className="wallet-popover" aria-label="Wallet account">
          <p className="eyebrow">CONNECTED · STELLAR TESTNET</p>
          <h3>Your wallet</h3>
          <code className="wallet-address">{address}</code>
          <button
            className="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(address);
                setFeedback("Address copied");
              } catch {
                setFeedback(
                  "Copy unavailable. Select and copy the address above.",
                );
              }
            }}
          >
            Copy address
          </button>
          <hr />
          <button
            className="secondary"
            disabled={busy}
            onClick={() => onLeave(true)}
          >
            Switch wallet
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => onLeave(false)}
          >
            Sign out
          </button>
          <p className="muted">
            Signing out ends your AccordPay session. Local project drafts and
            transaction recovery records stay on this browser. Submitted
            transactions continue on chain; extension permissions stay
            unchanged.
          </p>
          {busy && (
            <p role="status">
              Finish the current wallet action before signing out.
            </p>
          )}
          {feedback && <p role="status">{feedback}</p>}
        </section>
      )}
    </div>
  );
}

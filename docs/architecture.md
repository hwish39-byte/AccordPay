# Architecture and trust boundaries

AccordPay (约付) binds a fixed-scope project agreement to an isolated Soroban escrow. The original [PRD](MVP-PRD.md) is preserved as the requirement baseline. This document describes the current frontend, API recovery and unchanged escrow rules.

```mermaid
flowchart LR
  W[Freighter / Testnet wallet] -->|login message and transaction signature| U[React frontend]
  U -->|private snapshot and index requests| A[Express API]
  A --> D[(SQLite persistent volume)]
  A -->|simulate, submit, query| R[Stellar Testnet RPC]
  U -. public read fallback .-> R
  R --> E[One escrow per order]
  E --> T[Fixed DemoUSD SAC]
```

## On-chain execution

`contracts/escrow/src/lib.rs` implements the whole order. `__constructor(config)` is the atomic initialization operation: Provider authorization, role separation, stage count, positive bounded integer totals, timing rules, schema and immutable asset/network checks run inside contract creation. There is no standalone initialize window, admin withdrawal, mutable receiving address, upgrade or arbitrary pause.

`ACCORDPAY_TOKEN` is embedded at build time. The production WASM also compares `ledger.network_id` against the SHA-256 of the fixed Testnet passphrase. Native SDK unit tests use registered test assets instead; actual deployed WASM is additionally exercised by the four network paths.

Order: Published → Active → Completed; Published → Withdrawn; Active → Disputed → Terminated; overdue Active → Terminated. Only the current stage can be acted on. The dispute actor is explicitly passed and must be Provider or Client. Resolver only divides the current amount; all later amounts refund Client. Historical allocations remain intact. No resolver response deadline exists.

All times are ledger timestamp seconds. Submission includes the cutoff second; overdue termination excludes it. Review approval/dispute exclude the deadline second; timeout settlement includes it. Settlement activates the next stage immediately. A withdrawal never starts or postpones work.

The instance entry contains the full order, ledger, hash and initialization state. Successful writes call instance `extend_ttl(100000, 500000)`, which covers instance and code. Permissionless `maintain` extends the same TTL without changing ownership. Read failures and archival are errors, never zero balances. See [operations](operations.md).

The checked conservation equation is `D = L + P + C + WP + WC`. Token transfer failures roll back their containing transaction. Direct token transfers are unaccounted surplus and cannot be allocated or recovered through an admin.

Events contain operation name, current index after the operation, status and both pending balances. For a settlement that advances the order, that index is the newly active stage. Historical stage outcomes are read from `get_order`; the verified transaction envelope is used for the activity timeline. Events are not a document or fund ownership source.

## Off-chain documents

`shared/snapshot.ts` is used by browser and server. Canonical encoding restricts values to strings, booleans, null, arrays and objects; keys are sorted, text is NFC with LF newlines, integers are decimal strings without leading zeros, and UTF-8 bytes are hashed with SHA-256. Contract config uses typed `u32`, `u64`, `i128`, address and fixed 32-byte values; cross-runtime tests compare the decoded execution config against the snapshot.

Snapshots are append-only content-addressed records. Preparation is: persist → read back → recompute digest → simulate → request wallet signature. After confirmed execution, `/sync` verifies the transaction belongs to the order and the hash is present in chain state before associating the material. `/record` validates successful transaction envelopes for timeline entries. `/recover` restores order discovery from immutable terms plus `get_order`; retained browser repair tasks separately retry document and activity associations. It does not reconstruct absent receipts or private documents.

All three fixed participants can access agreement materials. A URL does not grant that access. Wallet sessions use a fresh 32-byte challenge nonce, five-minute expiry, SEP-53 message signature, atomic consume, and one-hour random bearer session. The API never reads the test role key file; the deployment/verification tools are separate local processes. Login and snapshot access were tested over actual HTTP, separately from extension signing.

SQLite WAL mode requires Node 24 and a persistent writable disk, one API process, and backup of the database plus WAL through SQLite-aware tooling. API storage is `work/accordpay.sqlite` by default. Do not delete it for real private demos. The committed evidence seed contains public synthetic demo materials only.

## Frontend and confirmation

Routes: `/` product introduction; `/demo` wallet-free archived walkthrough; `/verify` historical evidence; `/projects` projects with role/state filters; `/create` fixed draft and preview; `/orders/:id/confirm` full agreement and explicit client consent; `/orders/:id` role-driven progress, evidence, resolution and withdrawals. Provider/Client pending funds and received funds are distinct. Resolver metrics never count another role's pending funds as their own.

Freighter is the integration target. Wallet address is checked periodically and immediately before signature; changing wallet invalidates the session. Network passphrase is checked before login and transaction signing. Missing extension has a bounded error path.

The API constructs transactions but cannot authorize them. The wallet signs the simulated XDR. Only RPC SUCCESS produces success UI. A pending transaction hash is saved before submission; page reload queries that exact hash. It is released after failure, success, or proven expiry while the RPC retention window still covers the entire submission interval. Unknown outcomes are never blindly repeated. The versioned `accord.recovery` journal safely migrates legacy pending metadata, quarantines malformed records, and atomically moves confirmed transactions into a separate index-repair queue. Repair progress survives reload and requires the original wallet login; recovery updates the page without discarding the session. Historical stages come from immutable material hashes or transaction-time events, with `unknown` used when evidence is absent. The server prepares the classic DemoUSD trustline separately from Soroban transactions.

Public chain execution state can be read directly from browser RPC if the API read fails. Private documents remain unavailable and payment stays disabled. The database is a discovery aid, not a balance authority.

## Reuse

Stellar SDK implements transaction/XDR encoding, signatures and RPC transport; Soroban SDK provides contract host, storage, token clients and test utilities. Freighter API supplies wallet calls. No cryptographic implementation was written or modified. The escrow state machine and ledger are project code. Public Stellar example files are referenced only as explicitly attributed, pinned synthetic delivery materials; they are not represented as original AccordPay deliverables.

## XLM fee preflight

Before requesting a signature, preparation reads the live account ledger entry and base reserve, subtracts minimum reserve (including sponsored/sponsoring entries) and selling liabilities, and compares remaining stroops against the assembled maximum fee. DemoUSD balance is checked separately for funding. Account reserves and available balance follow the [official Stellar lumens documentation](https://developers.stellar.org/docs/learn/fundamentals/lumens). Final Core admission and contract execution remain authoritative.

## Public-page and editing boundaries

Home/demo/verify do not automatically request deployment configuration. SDK and wallet modules remain deferred; configuration-dependent routes/actions validate the Testnet config and expose scoped retry. API reads and association requests support cancellation and a 15-second default timeout, with no automatic funds-submit retry. Consent is bound to wallet/order/verified terms hash. Private material drafts are memory-only, separated by wallet/order/stage/kind; old async responses cannot replace a newer context. See [operations](operations.md), [current verification](verification-index.md) and [limitations](known-limitations.md).

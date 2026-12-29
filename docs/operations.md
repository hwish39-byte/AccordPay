# Operations and recovery

## Local services and persistence

Run `npm run dev` from the repository root. It starts Vite at `http://127.0.0.1:5173` and the API at `http://127.0.0.1:3001`. Ctrl-C stops both child processes. Do not start a second API against the same database. Browser private document access requires wallet login each session. `.env` is loaded by the Node entry points; the default `.env.example` contains no secrets.

Keep `work/accordpay.sqlite` on a persistent volume. For a consistent backup use SQLite backup tooling, or stop the API cleanly before copying the database and WAL. Losing snapshots makes payment unavailable; on-chain balances and hashes remain authoritative. Imported demo evidence can be rebuilt using `npm run seed:demo`.

## Unknown transaction result

The browser keeps a versioned Testnet recovery journal under `accord.recovery`. A valid legacy `accord.pending` is migrated by committing the journal before removing the old key. It contains only transaction/role/order/method/snapshot-hash metadata and index-repair progress, not session tokens, private documents, keys or signed XDR.

Unknown transactions remain `pending`: query the original hash through `/api/transactions/:hash`. NOT_FOUND alone is not failure. The block is released only after SUCCESS, FAILED, or proven expiry while RPC history still covers the possible submission interval. New transactions use the actual prepared transaction expiry returned by the API. Do not rebuild a funds transaction because a request timed out.

A SUCCESS atomically moves the original identity into a separate index-repair queue before releasing the funds-action block. Document synchronization and activity recording are independent, durable steps. Use **Retry index synchronization** after logging in with the original transaction wallet. Refresh, logout, API failure and missing RPC history retain unfinished work. Retry never signs or submits a transaction; completed steps are not repeated. Unrelated legal transactions can continue once chain success is known and the journal is writable.

Malformed, unsupported or unreadable storage pauses funds actions while public pages remain available. The original bytes stay untouched and can be downloaded. **Retry storage** reloads the durable record. If the original metadata is available, use **Restore original record**, then query the original receipt. Replacement first backs up quarantined bytes under `accord.recovery.quarantine`. There is no “clear unknown and pay again” control. An empty replacement journal is rejected. If identity cannot be recovered, inspect the original receipt, sequence and chain state before reconstructing the original metadata. Another tab's journal changes cannot be silently overwritten; disappearance of a known journal retains the in-memory identity and reports a recovery issue.

**Recover order discovery index** only registers the known order from its immutable terms and chain state. It does not reconstruct missing transaction receipts or document associations, and does not reload the app or discard the wallet session. Missing terms or RPC receipts are reported explicitly. The queue repairs materials through `/api/sync` and activity through `/api/record`, both backed by successful envelopes and chain hashes.

Timeline records are unique per order and transaction. On API startup, a transactional migration consolidates legacy duplicate `/sync` + `/record` rows, preserving the material association. Historical stages come from immutable material hashes or transaction-time events, correcting the existing settlement event's post-advance index; unavailable historical stages are stored as `unknown`, never inferred from the order's current stage.

Private delivery, dispute and decision drafts stay in the mounted Order component's memory, keyed by wallet, order, stage and material kind. A same-context data refresh or rejected signature preserves them. Confirmed submission clears only the corresponding draft. Leaving the order workspace or reloading the full document discards these private drafts; switching between order routes keeps each in its own memory context. Clause acceptance is bound to the wallet, order and verified terms hash and must be re-established after a context change.

Public `/`, `/demo` and `/verify` do not request deployment configuration. Configuration is validated and loaded when opening an order/create route or explicitly connecting/acting. Failures are scoped to the service-dependent action and can be retried without reloading. API requests time out after 15 seconds by default, support cancellation and do not automatically retry submissions. Existing known-order direct RPC read fallback remains unchanged.

See [reliability verification](reliability-verification.md) for isolated fixture tests and reproduction instructions. These tests do not add wallet-signing or Testnet transaction evidence.

## TTL, archival and restoration

Every mutating contract operation and permissionless `maintain` extends the instance and code to 500,000 ledgers when below 100,000 ledgers. TTL is ledger count, not seconds. `evidence/audit.json` records actual instance and code live-until values observed after the network run. Keep sufficient Testnet XLM for maintenance and restoration.

For an already configured maintenance identity in the **project-local** CLI config, these are the CLI 30.1.0 forms verified with `--help`:

```sh
bash scripts/stellar.sh contract invoke --network testnet \
  --id "$ORDER_ID" --source-account accordpay-maintenance -- maintain
bash scripts/stellar.sh contract extend --network testnet \
  --id "$ORDER_ID" --source-account accordpay-maintenance \
  --ledgers-to-extend 500000
bash scripts/stellar.sh contract extend --network testnet \
  --wasm-hash "$WASM_HASH" --source-account accordpay-maintenance \
  --ledgers-to-extend 500000
```

If the instance or code is archived, an invocation or simulation may fail or return a restoration preamble. Stop that action, retain the original order ID and ledger, and restore the archived footprint with the official CLI:

```sh
bash scripts/stellar.sh contract restore --network testnet \
  --id "$ORDER_ID" --source-account accordpay-maintenance
bash scripts/stellar.sh contract restore --network testnet \
  --wasm-hash "$WASM_HASH" --source-account accordpay-maintenance
```

Restore the instance and code as applicable; do not initialize again. Refresh `get_order` and compare its immutable config and ledger with earlier evidence, then simulate and sign the original legal operation. SDK persistent ledger snapshot restoration and TTL renewal are unit tested. An actually archived Testnet entry was **not** forced or restored during this run; CLI restore examples are recovery instructions, not claimed execution evidence. The frontend does not auto-sign restoration transactions.

The wrapper always uses `work/stellar-config`, avoiding unrelated Stellar identities. A maintenance account may be created there with `keys generate --network testnet --fund accordpay-maintenance`; confirm the funded network and public address before using it. No maintenance private key is required by the application API.

## Testnet assets and resets

DemoUSD is a classic asset wrapped by the standard SAC. Classic wallet accounts need a trustline to receive it. Connect the wallet and click Enable DemoUSD, sign that classic transaction, then mint test units locally with `npm run mint:demo -- G...` if this machine has the matching fresh demo issuer. The API never has the issuer secret. Friendbot supplies Testnet XLM; it does not supply DemoUSD.

Never use a direct transfer to fund an order. Only `fund(expected_terms_hash)` records a deposit. Accidental direct transfers are stranded surplus.

Testnet resets can invalidate accounts, contracts and explorer references. Preserve old evidence, then `npm run deploy -- --fresh` creates new keys/asset/WASM and archives replaced public manifests and keys under ignored `work/archive-*`. Run `npm run verify:testnet` on the new deployment to produce new order evidence. Never point an existing order at a new asset or network.

If the verification script stops after an included transaction, inspect `evidence/testnet.json` and query the recorded hash before proceeding. It deliberately refuses to restart a partially executed funds path. The known order UI can finish legal remaining actions, or a separately archived fresh run can create new evidence; there is no automatic duplicate payment retry.

## Current boundaries

The local API binds to loopback, with no CORS opening or deployment domain configured. Public hosting, TLS, rate limiting and operations hardening were not part of this local Testnet delivery. Do not expose the development server or test key directory. DemoUSD, resolver response and link accessibility have no real-world guarantees.

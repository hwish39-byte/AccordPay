# Operations and recovery

## Local services and persistence

Run `npm run dev` from the repository root. It starts Vite at `http://127.0.0.1:5173` and the API at `http://127.0.0.1:3001`. Ctrl-C stops both child processes. Do not start a second API against the same database. Browser private document access requires wallet login each session. `.env` is loaded by the Node entry points; the default `.env.example` contains no secrets.

Keep `work/accordpay.sqlite` on a persistent volume. For a consistent backup use SQLite backup tooling, or stop the API cleanly before copying the database and WAL. Losing snapshots makes payment unavailable; on-chain balances and hashes remain authoritative. Imported demo evidence can be rebuilt using `npm run seed:demo`.

## Unknown transaction result

A browser transaction is stored under `accord.pending` with source, hash, method, order and snapshot. The UI queries `/api/transactions/:hash`, which queries the original RPC transaction. No new operation can be prepared while it remains pending. A NOT_FOUND result alone is not failure. Only when the latest ledger is past the signed transaction's conservative expiry and the RPC still retains its full possible submission interval is that pending item released. When it has aged beyond retention, inspect the chain and sequence before manually clearing local state.

If the chain succeeded but indexing failed, use Recover index on the known order page. The original immutable terms must still exist. Material association can be retried with an authenticated `POST /api/sync` containing `{id,hash,tx}`; timeline reconstruction uses `/api/record` with `{id,tx}`. These endpoints inspect successful envelopes and immutable chain hashes, not a client-supplied success flag. Retrying association does not send a funds transaction.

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

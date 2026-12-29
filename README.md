# AccordPay · 约付

**Agree first. Deliver with confidence. Get paid by milestone.**

AccordPay puts scope, price, acceptance rules and escrow in one agreement for independent developers serving overseas clients. Stellar **Testnet only**, using a clearly marked **DemoUSD test asset**, with no real-dollar backing or redemption promise.

## Current delivery and verification

Start with the [documentation guide](docs/README.md) for architecture, operations, wallet demonstrations and verification.

The workspace navigation, project portal and overview tasks have a separate [implementation and verification note](docs/workspace-verification.md). The subsequent [creation wizard, templates, local drafts and confirmed-project sharing](docs/creation-verification.md) are documented separately. The [funds overview and per-project withdrawals](docs/payments-verification.md) have their own implementation and verification note. The current reports under `deliverables/` have been refreshed for this working tree; dated reports under `docs/` and `evidence/` retain their original scope.

Implemented: isolated Soroban escrow; wallet-connected creation, funding, delivery, acceptance, dispute and withdrawal; immutable participant-only documents; SQLite discovery/timeline index; transaction simulation/signature/query flow; durable recovery for unknown transactions and confirmed-but-unindexed work.

Public routes are `/` (product introduction), `/demo` (wallet-free archived walkthrough) and `/verify` (historical verification). The workspace starts at `/app` (role-specific tasks), with `/app/projects`, `/app/projects/new` and `/app/projects/:id` (project overview, milestones, agreement/files, activity and dispute sections). The funds overview is `/app/payments`. Templates live at `/app/templates`, wallet-separated local drafts at `/app/drafts` and `/app/drafts/:id`, and confirmed-project sharing at `/app/projects/:id/share`. Legacy `/projects`, `/create`, `/orders/:id` and client links `/orders/:id/confirm` remain supported. Public home/demo/verification browsing does not require API configuration, a wallet or a signature. Known-order current reads need Testnet RPC; private materials and funds actions need the API and an authorized wallet.

| Verification | Recorded result | Scope |
| --- | --- | --- |
| Current shared/service tests | See the [latest run](deliverables/verification.json) | Local automated tests; includes recovery, ACL, exact amounts and bundle boundaries |
| Contract SDK tests | 19 passed | Current contract test suite; existing event API deprecation warning |
| Current TypeScript / production build | Passed in the reliability run; refreshed for this delivery | SDK and wallet remain deferred; exact latest sizes are in the current bundle report |
| Isolated production browser | Reliability regression passed, zero page errors | API and wallet responses are fixtures; no new chain transaction |
| Clean source-copy installation | Install, 55 tests, build and startup passed | Empty npm cache and fresh database on the same host; [scope and commands](docs/clean-install-verification.md) |
| Four Testnet funds paths | Recorded complete | Historical script execution: normal, review timeout, delivery overdue, dispute |
| Normal browser wallet path | Seven transactions recorded complete | Historical Chrome/Varial user-signed deploy, fund, two deliveries, two approvals and withdrawal |
| Three exception browser wallet paths | Pending | Separate real wallets/orders/signatures still needed |
| Actually archived Testnet restoration | Unverified | SDK persistent snapshot and TTL tests are a different verification level |

Use the [current verification index](docs/verification-index.md) for the latest results and their sources. The [delivery manifest](deliverables/manifest.json) hashes the source, docs and evidence captured before the delivery commit; its Git commit field identifies the **base commit**, not the later commit containing that snapshot. The older [source manifest](evidence/source-manifest.json) and every original `evidence/` file are preserved as historical records. They do not attest to the updated frontend or API.

The normal historical browser run ended with 20 DemoUSD withdrawn by Provider, zero contract/pending balances and actual Provider balance 44 → 64; details are in [browser-normal.json](evidence/browser-normal.json). These are recorded balances, not a live wallet balance query.

## Quick start

Requires Node **24.15.0 or later in Node 24** and npm 11. Rust is needed for contract tests or a fresh deployment, not public walkthrough browsing.

```sh
git clone https://github.com/hwish39-byte/AccordPay.git
cd AccordPay
npm ci
cp .env.example .env
npm run dev
```

Open **http://127.0.0.1:5173**. The API listens on 127.0.0.1:3001 and Vite proxies `/api`. Check whether ports are occupied before starting another copy; Ctrl-C stops both processes. Source, public deployment configuration and archived demo data are included in the repository; local dependencies, databases and private test identities are not.

Choose the appropriate path:

- **No wallet / offline chain:** `/`, `/demo` and `/verify` explain the product and archived evidence. They do not contact Testnet merely to play a walkthrough. Installing dependencies and external fonts can still require network access.
- **Inspect known orders:** follow the historical contract links. Current state needs network access to Testnet RPC. Optional `npm run seed:demo` imports explicitly public synthetic materials into the local database; it does not modify the chain or grant a stranger access to participant-only documents.
- **Create/fund new orders:** use distinct Testnet participant wallets, XLM and DemoUSD trustlines. New wallets do not inherit the historical roles or issuer credentials. See the wallet walkthrough below; a clone needs its own fresh deployment/identities for a reproducible funds run.

For public frontend preview only:

```sh
npm run build
node node_modules/vite/bin/vite.js preview --config web/vite.config.ts --host 127.0.0.1 --port 5176 --strictPort
```

A frontend-only preview supports the public pages; it does not start the API or provide private documents and transaction operations. No externally hosted site or completed demo video is included. A [recording script](docs/demo-script.zh-CN.md) is available.

## Versions and installation

| Component                 | Verified version                                                                 |
| ------------------------- | -------------------------------------------------------------------------------- |
| Rust / WASM target        | 1.88.0 / wasm32v1-none                                                           |
| Soroban SDK               | 23.5.3                                                                           |
| Stellar CLI               | 30.1.0                                                                           |
| Node / npm                | 24.15.0 / 11.12.1                                                                |
| Stellar JS SDK            | 17.5.0                                                                           |
| Freighter API             | 6.0.2 (package deprecation warning; normal Chrome/Varial path recorded, exception paths pending) |
| React / Vite / TypeScript | 19.2.3 / 7.3.8 / 5.9.3                                                           |

For a local Rust and CLI installation under ignored `work/`:

```sh
bash scripts/bootstrap.sh
```

The script downloads from official Rust and Stellar releases, does not edit the system PATH, installs the target, and runs `npm ci`. A matching global toolchain also works through `scripts/cargo.sh`. `Cargo.lock`, `package-lock.json` and `rust-toolchain.toml` are included inputs. `work/cargo` and `work/rustup` are local installation locations. Current upstream broad Rust dependency selection required pinning ed25519-dalek to 2.2.0 in the lockfile; no cryptography was changed.

`.env.example` describes `PORT`, `DB_PATH`, `APP_ORIGIN`, optional fixed demo commit and the compile-time token binding. Default SQLite storage is `work/accordpay.sqlite`; it needs Node 24's built-in SQLite and a persistent writable volume. Use one API process and a SQLite-consistent backup. The API never reads deployment secrets.

## Tests and delivery tools

```sh
npm test
npm run test:contract
npm run build
npm run test:browser:reliability  # separate local preview + Playwright/Chromium required
npm run verify:delivery         # refresh local test/build logs; no chain operations
npm run report                  # regenerate a new historical-evidence index under deliverables/
npm run manifest:delivery       # current snapshot + pending-file inventory; preserves evidence/
npm run check:delivery          # verify bytes, coverage and aggregate without rewriting files
```

The [latest verification report](deliverables/verification.json) contains actual execution times, outcomes, a source digest and log locations. Browser runner prerequisites and fixture boundaries are in [reliability verification](docs/reliability-verification.md). Historical SDK/service logs remain under `evidence/`; their old test counts are intentionally unchanged.

Network tools are separate and are **not** part of local delivery verification: `test:api` needs local services and matching local Testnet identities; `audit:testnet` queries historical network receipts; `test:network-negative` simulates production WASM. They can depend on RPC retention and do not substitute for browser extension signing. Do not run funds scripts just to refresh documentation.

The original `evidence/audit.json` records 30 successful transactions/four orders. A later read-only review in [hackathon-review-chain.json](docs/hackathon-review-chain.json), at its recorded time, covers 37 receipts/five orders including the browser run. Neither is a promise that Testnet links remain queryable indefinitely, and neither is a new query made by this documentation update.

## Testnet deployment and test roles

The current public configuration is [deployments/testnet.json](deployments/testnet.json). The escrow is built for one fixed Testnet DemoUSD SAC:

`CAZCQ7QUED6CPSJFQZJFMK3LAREJGYJUXNSTBOK3CHIVMSGOBVCCO7WD`

There is one separate escrow instance per order. See the evidence index for all four actual contract IDs, deployments and transaction hashes. The manifest records issuer, all role public keys, WASM hash, upload transaction and source digest. `source_hash` is SHA-256 of escrow source plus Cargo.lock, not an invented Git commit. The original file hashes remain in `evidence/source-manifest.json`; current delivery hashes and coverage are in `deliverables/manifest.json`.

To reproduce with **your own new Testnet identities**, preserving the old public evidence in ignored `work/archive-*`:

```sh
npm run deploy -- --fresh
npm run verify:testnet
npm run audit:testnet
```

On this original machine, `npm run deploy` resumes the matching existing deployment without reissuing keys or assets; `verify:testnet` skips already completed paths. A clone has no private keys for the committed manifest, so use `--fresh` for a new funds run. The script stops rather than automatically repeating a partially executed funds path; query recorded hashes and see [recovery](docs/operations.md).

Deployment uses official SDK host functions: fresh roles funded by Friendbot, classic DemoUSD SAC deployment, trustlines, test mint, compile with the fixed SAC address, then WASM upload. Each order is created using a single createContractV2 operation with constructor args and Provider authorization; there is no uninitialized public contract window. Keys are freshly generated only for this task, stored mode 0600 in ignored `work/testnet-keys.json`, and never written to source, evidence or logs. Do not paste them into chat or use unrelated mainnet identities.

## Four reproducible funds paths

`npm run verify:testnet` creates isolated orders, persists/read-verifies snapshots before submitting hashes, signs real transactions using the new local Testnet identities, waits for real ledger timestamps, and records before/after states and token balances after every operation.

| Path              | Operations                                                                                            | Verified final allocation / withdrawal |
| ----------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Normal, 2 stages  | fund → submit/approve twice → provider withdraw                                                       | 20 DemoUSD to Provider                 |
| Review timeout    | fund → submit → wait 60s chain review window → provider settles → withdraw                            | 10 DemoUSD to Provider                 |
| Delivery overdue  | fund → wait past 120s delivery + 30s grace → client terminates → withdraw                             | 10 DemoUSD refunded to Client          |
| Dispute, 3 stages | fund → stage 1 approved → stage 2 disputed → Resolver allocates 4/6 → stage 3 refunds → both withdraw | Provider 14, Client 16 DemoUSD         |

Every checkpoint verifies `D = L + P + C + WP + WC`, sufficient escrow asset coverage, and exact wallet balance deltas relative to the order's baseline. All four final escrow balances and all pending balances are zero. The script checks settlement and withdrawal separately. Full smallest-unit values, hashes, ledger numbers and outcomes are in [evidence/testnet.json](evidence/testnet.json).

## Wallet-operated demonstration

For a step-by-step Chinese handoff (normal historical browser path complete; exception paths pending) with role preparation and required signatures, see [browser handoff](docs/browser-handoff.zh-CN.md). Run `npm run preflight:browser` for a read-only fresh network/trustline/balance check; it never signs or sends a transaction.

Use a regular browser with Freighter installed, choose **Testnet**, fund a new wallet with Friendbot, and click **Connect wallet**. Login uses a one-time signed message. Never enter private keys in AccordPay or chat. Test identities may be imported by the owner through their wallet's own secure import UI, or use newly created wallet identities and prepare the test asset:

1. Connect and sign the login challenge. Click **Enable DemoUSD** and sign the trustline transaction.
2. With matching local demo issuer, run `npm run mint:demo -- G...` for the Client wallet. This issues 1,000 DemoUSD test units, no real currency. Provider also needs the trustline to receive withdrawal.
3. Provider creates 1–3 milestones, enters the Client address, previews the fixed Resolver authority, and signs deploy/constructor. Refused/failed signing leaves the browser draft intact.
4. Client opens `/orders/:id/confirm`, reads/downloads the full terms, verifies the matching badge, explicitly accepts timeout and dispute rules, and signs full funding. Wrong hash/config, unreadable documents or insufficient balance prevent it.
5. Use the four operation sequences above, switching wallets for each role. The predefined Resolver must be accessible in its own Testnet wallet for the dispute case.

The details page explains who acts next, local/UTC deadlines, allocation vs received funds, private material versions, and transaction links. Review expiry only enables the Provider to send a settlement transaction. It never runs a background settlement. Follow [the detailed browser checklist](docs/browser-verification.md) and record fresh wallet transaction evidence before declaring browser E2E complete.

## Rules and limitations

Normal mode: delivery 1–30 days per stage, review 24–168 hours (72 default), grace fixed 24 hours, offer at most 48 hours. Explicit fast Testnet mode fixes 120s / 60s / 30s in the constructor. Order parameters, roles and asset cannot be edited after publication.

Resolver may split the **current** stage, refund every future stage and terminate; they cannot touch historical allocations or send to a third party. If they stop responding, funds can remain locked indefinitely. No fallback refund rule is hidden in the code. Extra direct transfers do not increase the order ledger and have no admin recovery path.

No mainnet, real stablecoin, cross-chain, fiat, instalment funding, AI arbitration, wallet passkeys, sponsored fees or automated settlement is implemented. Public hosting and a demo video are not provided; local run instructions and a [three-minute live demo script](docs/demo.md) are provided. The three remaining exception browser paths mean the complete P0 acceptance bar is **not yet met**.

See [architecture](docs/architecture.md), [decisions](docs/decisions.md), [operations and TTL recovery](docs/operations.md), [original PRD](docs/MVP-PRD.md), and [known limitations](docs/known-limitations.md).

## Official references and reused components

- [Soroban constructor example](https://developers.stellar.org/docs/build/smart-contracts/example-contracts/constructor) and [SDK source/docs](https://github.com/stellar/rs-soroban-sdk).
- [Stellar JavaScript SDK](https://stellar.github.io/js-stellar-sdk/) for typed XDR, deployment, simulation, authorization and RPC.
- [Freighter API source](https://github.com/stellar/freighter) for wallet interfaces. Its package warns of deprecation in favor of Varial. The normal Chrome/Varial browser workflow is recorded separately; exception wallet paths remain unverified.
- [State archival](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/state-archival).
- [Pinned public Stellar example material](https://github.com/stellar/soroban-examples/tree/2c482d3eafba836731fcde04569bf07aeac0aeaa) used as attributed synthetic delivery evidence. Its files are not claimed as AccordPay-authored code.

Project code is MIT licensed; third-party packages retain their own licenses.

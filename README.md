# AccordPay · 约付

**Agree first. Deliver with confidence. Get paid by milestone.**

AccordPay puts scope, price, acceptance rules and escrow in one agreement for independent developers serving overseas clients. Stellar **Testnet only**, using a clearly marked **DemoUSD test asset**, with no real-dollar backing or redemption promise.

## Delivery status

Implemented: isolated Soroban escrow, wallet-connected React routes, immutable/private document snapshots, wallet login, SQLite order index, transaction simulation/signature/submission/query flow, and recovery tools. All four Testnet **script** funds paths completed. Browser checks verified live chain reads, private-document boundaries, draft persistence and missing-extension feedback.

**Browser progress:** the normal two-stage workflow is complete in Google Chrome / Varial with user-performed wallet signing: deploy → fund 20 DemoUSD → submit/approve both stages → withdraw 20 DemoUSD. Seven successful transactions, fixed roles, the full ledger and actual asset changes are recorded in [browser evidence](evidence/browser-normal.json). Provider increased from 44 to 64 DemoUSD; Client decreased from 9,956 to 9,936; escrow and pending balances ended at zero. The three exception browser paths (review timeout, delivery overdue, dispute resolution) still require separate new orders and manual signatures, so **full P0 browser acceptance is not yet complete**. Actual archived Testnet restoration was also not exercised; persistent snapshot restoration and TTL renewal were unit tested. See [known limitations](docs/known-limitations.md) and [browser checklist](docs/browser-verification.md).

## Quick start: inspect this deployment

Requires Node **24.15.0 or later in Node 24**, npm 11, and network access to Stellar Testnet RPC. Rust is only needed to run contract tests or create a deployment.

```sh
cd /Users/quanpiao/project/Github/my_project/AccordPay
npm ci
cp .env.example .env
npm run seed:demo
npm run dev
```

Open **http://127.0.0.1:5173**. The API runs on 127.0.0.1:3001; Vite proxies `/api`. The services are already running in the development session that created this delivery; check the ports before starting a second copy. Ctrl-C stops both.

Public on-chain state can be opened without a wallet using the known contract links in the [evidence index](evidence/README.md). Private scope and evidence require a participant wallet login. Importing the seed recreates the local index from explicitly public synthetic demo materials, not user data. It never alters chain state.

The four routes are `/` (projects and filters), `/create` (draft/preview), `/orders/:id/confirm` (customer agreement/payment), and `/orders/:id` (milestones, evidence, disputes, withdrawals).

## Versions and installation

| Component                 | Verified version                                                                 |
| ------------------------- | -------------------------------------------------------------------------------- |
| Rust / WASM target        | 1.88.0 / wasm32v1-none                                                           |
| Soroban SDK               | 23.5.3                                                                           |
| Stellar CLI               | 30.1.0                                                                           |
| Node / npm                | 24.15.0 / 11.12.1                                                                |
| Stellar JS SDK            | 17.5.0                                                                           |
| Freighter API             | 6.0.2 (upstream deprecated, integration awaiting browser signature verification) |
| React / Vite / TypeScript | 19.2.3 / 7.3.8 / 5.9.3                                                           |

For a local Rust and CLI installation under ignored `work/`:

```sh
bash scripts/bootstrap.sh
```

The script downloads from official Rust and Stellar releases, does not edit the system PATH, installs the target, and runs `npm ci`. A matching global toolchain also works through `scripts/cargo.sh`. `Cargo.lock`, `package-lock.json` and `rust-toolchain.toml` are included inputs. `work/cargo` and `work/rustup` are local installation locations. Current upstream broad Rust dependency selection required pinning ed25519-dalek to 2.2.0 in the lockfile; no cryptography was changed.

`.env.example` describes `PORT`, `DB_PATH`, `APP_ORIGIN`, optional fixed demo commit and the compile-time token binding. Default SQLite storage is `work/accordpay.sqlite`; it needs Node 24's built-in SQLite and a persistent writable volume. Use one API process and a SQLite-consistent backup. The API never reads deployment secrets.

## Tests actually executed

```sh
npm run test:contract   # 18 passing SDK test groups, including exact authorization trees
npm test               # 7 passing snapshot / XDR / fees / login / ACL / index tests
npm run build          # strict TypeScript + production Vite build
npm run test:api        # requires running local services and matching local Testnet keys
npm run audit:testnet  # independent RPC re-query of recorded network transactions
npm run test:network-negative # production WASM rejects wrong asset / invalid fast timing in RPC simulation
```

[Contract results](evidence/contract-tests.txt), [service results](evidence/service-tests.txt), [HTTP checks](evidence/api-smoke.json), [negative Testnet simulations](evidence/testnet-negative.json), [network re-audit](evidence/audit.json), and [browser observations](evidence/browser-verification.json) distinguish their verification levels. `test:api` tests signed login and real deployment **simulation**, not wallet-extension signing. `audit:testnet` checked 30 successful transactions and four final contract states; RPC history retention limits later re-query, so preserve the original receipts/explorer links.

Contract cases cover constructor authorization/takeover protection, invalid roles/params, sum bounds, all time boundaries, wrong/absent authorization, duplicate operations, sequential stages, 0/partial/100% resolution, three-stage historical/current/future isolation, overdue refunds, failed fund/withdraw rollback, retries, terminal withdrawals, extra token transfers, invariant checks, TTL renewal and persistent ledger snapshot restoration.

## Testnet deployment and test roles

The current public configuration is [deployments/testnet.json](deployments/testnet.json). The escrow is built for one fixed Testnet DemoUSD SAC:

`CAZCQ7QUED6CPSJFQZJFMK3LAREJGYJUXNSTBOK3CHIVMSGOBVCCO7WD`

There is one separate escrow instance per order. See the evidence index for all four actual contract IDs, deployments and transaction hashes. The manifest records issuer, all role public keys, WASM hash, upload transaction and source digest. `source_hash` is SHA-256 of escrow source plus Cargo.lock, not an invented Git commit. Full deliverable file hashes are in `evidence/source-manifest.json`.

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

For a deferred, step-by-step Chinese handoff with the three prepared roles and every required signature, see [browser handoff](docs/browser-handoff.zh-CN.md). Run `npm run preflight:browser` for a read-only fresh network/trustline/balance check; it never signs or sends a transaction.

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
- [Freighter API source](https://github.com/stellar/freighter) for wallet interfaces. Its package currently warns of deprecation in favor of Varial; integration remains explicitly unverified for browser signing.
- [State archival](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/state-archival).
- [Pinned public Stellar example material](https://github.com/stellar/soroban-examples/tree/2c482d3eafba836731fcde04569bf07aeac0aeaa) used as attributed synthetic delivery evidence. Its files are not claimed as AccordPay-authored code.

Project code is MIT licensed; third-party packages retain their own licenses.

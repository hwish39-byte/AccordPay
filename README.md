# AccordPay · 约付

**Agree first. Deliver with confidence. Get paid by milestone.**

AccordPay helps independent developers working with overseas clients agree on scope, pricing and acceptance criteria before work begins. Clients fund an isolated escrow in full, developers deliver by milestone, and recipients withdraw their allocated funds after settlement.

> **Stellar Testnet demonstration only.** DemoUSD is a test asset with no real-dollar backing or redemption promise. Full real-wallet acceptance is incomplete. The public frontend is deployed on Vercel; the backend and production database are not deployed.

[Live frontend](https://accord-pay.vercel.app/) · [Quick start](#quick-start) · [Wallet walkthrough](#wallet-walkthrough) · [Architecture](#architecture-and-repository-layout) · [Tests and verification](#tests-and-verification) · [Documentation](docs/README.md) · [Demo video](deliverables/demo-video/final/accordpay-demo-en-final.mp4)

## Online frontend preview

**Website:** [https://accord-pay.vercel.app/](https://accord-pay.vercel.app/)

Explore the [interactive archived demo](https://accord-pay.vercel.app/demo) and [verification page](https://accord-pay.vercel.app/verify) without installing the project or connecting a wallet.

**Only the frontend is deployed.** The online site does not provide the backend needed for wallet login, private agreement storage, on-chain project publication or payment operations. To experience the complete project creation and publication workflow, **clone this repository and follow [Quick start](#quick-start) to run both the frontend and API locally**. Then prepare the Testnet wallets and assets described in the [wallet walkthrough](#wallet-walkthrough).

## Features

- **Agreement before funding:** templates and a creation wizard support 1–3 milestones with fixed participants, a Resolver, amounts and deadlines. Published projects include a client confirmation link.
- **Isolated escrow per order:** each order has its own Soroban contract instance. The Client reviews the agreement and deposits the full amount; funds are allocated by milestone.
- **Versioned delivery and acceptance records:** agreement, delivery, dispute and decision materials are stored as immutable snapshots, with their hashes linked to on-chain records. Private materials are accessible only to the three participants.
- **Exception handling:** review-timeout settlement, overdue-delivery termination and dispute resolution. Allocated funds require a separate signed withdrawal.
- **Role-specific workspace:** project lists, next-action tasks, agreements and files, activity history, a funds overview and wallet-separated local project drafts.
- **Transaction recovery:** pending transaction hashes survive reloads. Confirmed transactions with incomplete document or activity associations enter a repair queue.
- **Wallet-free browsing:** the home, demo and verification pages explain the product and archived evidence without login or signatures.

## Demo and verification status

The repository includes a [final English demo video](deliverables/demo-video/final/accordpay-demo-en-final.mp4), [subtitles](deliverables/demo-video/final/accordpay-demo-en-final.srt) and [production notes](deliverables/demo-video/final/README.md). The recording follows a real two-milestone Testnet order, with waits shortened in the edit. Its [receipt table](deliverables/demo-video/evidence-en.md) records seven transactions and a 20 DemoUSD withdrawal. The demo is also available on [YouTube](https://www.youtube.com/watch?v=A4LdJgJvois).

| Verification layer                             | Recorded result                                                            | Scope                                                                                      |
| ---------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Shared logic and service tests                 | 55 passed                                                                  | Results apply to the source captured in the [local report](deliverables/verification.json) |
| Soroban contract tests                         | 19 passed                                                                  | SDK unit tests; an event API deprecation warning remains                                   |
| TypeScript and frontend build                  | Passed                                                                     | See the same report and its logs                                                           |
| Isolated browser regression                    | Passing runs recorded                                                      | API and wallet responses are fixtures; no real signatures or chain transactions            |
| Four Testnet script funds paths                | Normal, review timeout, overdue delivery and dispute recorded              | Script signing does not establish browser-wallet acceptance                                |
| Normal real-wallet workflow                    | Seven transactions recorded; additional receipts accompany the video order | The three exception paths still require separate real-wallet acceptance                    |
| Restoration of actually archived Testnet state | Unverified                                                                 | SDK TTL and snapshot tests do not establish this capability                                |

These are retained verification records, not live chain queries. Testnet resets and RPC retention can affect historical receipt availability. See the [verification index](docs/verification-index.md) and [known limitations](docs/known-limitations.md) for current local checks, video provenance and acceptance gaps.

## Quick start

### Requirements

- **Node.js 24.15.0 or newer within Node 24**, with npm 11. The repository pins the Node major to `24.x`; the API uses Node's built-in SQLite.
- Rust, Stellar CLI and a wallet are unnecessary for public browsing and frontend development.
- Contract tests, compilation and a fresh Testnet deployment additionally require Rust 1.88.0 and the `wasm32v1-none` target.

```sh
git clone https://github.com/hwish39-byte/AccordPay.git
cd AccordPay
npm ci
cp .env.example .env
npm run dev
```

If `.env` already exists, preserve your configuration and skip the copy. Open **[http://127.0.0.1:5173](http://127.0.0.1:5173)**.

`npm run dev` starts Vite on port 5173 and the Express API on port 3001. Vite proxies `/api` to the API; `Ctrl-C` stops both processes. Check for occupied ports before starting another instance.

### Choose an experience

| Goal                          | Entry points and prerequisites                                                                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Explore without a wallet      | `/`, `/demo` and `/verify` display archived content; the page walkthrough does not require Testnet access                                            |
| Inspect a known order         | Open its contract link; current state reads require access to Testnet RPC                                                                            |
| Use the full transaction flow | Run the API and prepare Testnet wallets, test XLM, DemoUSD trustlines and balances; create your own deployment or obtain test assets from its issuer |

Dependency installation and external fonts may still require network access. The public demo does not grant roles in historical orders. Private agreements and funds actions require a participant's wallet login.

To import explicitly public synthetic demo materials into the local database:

```sh
npm run seed:demo
```

This does not change chain state or grant nonparticipants access to private documents.

### Preview the frontend build

```sh
npm run build
node node_modules/vite/bin/vite.js preview --config web/vite.config.ts --host 127.0.0.1 --port 5176 --strictPort
```

Open [http://127.0.0.1:5176](http://127.0.0.1:5176). This previews public pages without starting the API. Private documents and transaction operations require the full service. `dist/` is generated output ignored by Git. Video production has a separate toolchain; running the application does not require dependencies from `demo-video/`.

### Deploy the public frontend to Vercel

Import this repository's `main` branch into Vercel. Keep **Root Directory at the repository root**, choose Vite, and use Node 24.x. The root [vercel.json](vercel.json) sets `npm ci`, `npm run build`, output `dist`, and the single-page-app rewrite needed for direct `/demo`, `/verify` and workspace links. Do not select `web/` as the Vercel project root: the build also reads shared code, scripts and public evidence outside that directory.

No environment variables or wallet secrets are required for the public frontend. Vercel regenerates `dist/`; it is not committed. The [project emblem](deliverables/branding/accordpay-logo.png) and demo video remain repository delivery assets, not frontend public URLs.

The public frontend is available at [accord-pay.vercel.app](https://accord-pay.vercel.app/). Its homepage, `/demo` and `/verify` have been checked for rendering and direct-page refresh; this was a frontend-only check. After each redeployment, check these pages again in a private browser window and confirm the production domain does not require a Vercel login.

This is a **frontend-only deployment**. Wallet login, participant documents, publishing, funding and withdrawals require a separately hosted API and persistent database. The current Vite development proxy is local-only; `vercel.json` does not route `/api` to a backend. See [deployment notes](docs/vercel-deployment.md) before enabling real business actions.

## Wallet walkthrough

The **Provider** is the developer, the **Client** commissions the work, and the **Resolver** is fixed when the order is published. All three addresses must differ.

### Prepare accounts

1. Use a wallet extension compatible with the current Freighter API integration and select **Stellar Testnet**. The repository retains a normal Chrome / Varial workflow; compatibility with other wallets requires verification.
2. Fund new accounts with test XLM through Friendbot for reserves and transaction fees.
3. Connect the wallet, check its account and network, and sign the one-time login message. Choose **Enable DemoUSD** when prompted and sign the trustline transaction.
4. The Client needs enough DemoUSD to fund the order. The Provider also needs a trustline to receive withdrawals. A fresh clone does not include the issuer keys for the committed deployment.

If you hold the **local test issuer identity matching the current deployment**, you can mint 1,000 DemoUSD to the Client's public key:

```sh
npm run mint:demo -- G_REPLACE_WITH_CLIENT_PUBLIC_KEY
```

Replace the placeholder with a complete, valid Stellar public key. Back up or import wallets through the extension's own secure interface. Never enter private keys in the application, commit them to the repository or paste them into chat.

### Complete a normal two-milestone order

1. **Provider publishes:** open `/app/projects/new`, choose a template or enter the scope, acceptance criteria and 1–3 milestones. Verify the Client, fixed Resolver and amounts, then sign publication.
2. **Client confirms and funds:** open `/orders/:id/confirm`, read the complete agreement, verify the material-matching status and accept the timeout and dispute rules. Sign full funding.
3. **Provider delivers:** save the current milestone's delivery description, links and version, then sign submission.
4. **Client accepts:** inspect the materials and sign approval. The amount becomes available for the Provider to withdraw; the next milestone starts immediately if one remains.
5. **Continue and withdraw:** complete the remaining milestone, then sign withdrawal to transfer tokens from escrow to the wallet. The funds overview is at `/app/payments`.

To switch roles, choose **Switch wallet**, select the intended account in the extension, then reconnect and log in. A normal two-milestone order has seven order transactions: publication, funding, two deliveries, two approvals and withdrawal. Login signatures and trustline transactions are additional.

See the [wallet handoff guide (Chinese)](docs/browser-handoff.zh-CN.md), [guided demo materials (Chinese)](docs/demo-video/README.md) and [wallet acceptance checklist](docs/browser-verification.md). `npm run preflight:browser` checks network access, trustlines and balances without signing or sending transactions.

### Deadlines and exception rules

| Parameter                     | Normal mode                       | Explicit fast Testnet mode |
| ----------------------------- | --------------------------------- | -------------------------- |
| Delivery period per milestone | 1–30 days                         | 120 seconds                |
| Review period                 | 24–168 hours; UI default 72 hours | 60 seconds                 |
| Delivery grace period         | Fixed at 24 hours                 | 30 seconds                 |
| Offer validity                | At most 48 hours                  | At most 48 hours           |

- **Review timeout:** the Provider must sign a settlement transaction. No background process automatically pays out.
- **Overdue delivery:** after the delivery period and grace period, the Client can terminate an order whose current delivery has not been submitted. Current and future milestone amounts become refundable balances.
- **Dispute:** either party can raise a dispute while the contract permits it. The Resolver can split only the current milestone, refunds all future milestones to the Client and terminates the order. Historical allocations remain intact.
- **Unresponsive Resolver:** there is no replacement, response deadline or automatic refund fallback. Disputed funds may remain locked indefinitely.

Allocation and withdrawal are separate steps. Do not transfer tokens directly to the contract: extra transfers do not enter the order ledger and have no admin recovery interface. See [architecture](docs/architecture.md) for exact deadline boundaries and state transitions.

## Architecture and repository layout

```mermaid
flowchart LR
  W[Testnet wallet] -->|Login and transaction signatures| U[React / Vite frontend]
  U -->|Materials, index and transaction requests| A[Express API]
  A --> D[(SQLite)]
  A -->|Simulate, submit and query| R[Stellar Testnet RPC]
  U -. Public state read fallback .-> R
  R --> E[Isolated Soroban escrow per order]
  E --> T[Fixed DemoUSD test asset]
```

The contract enforces role authorization, deadlines, allocation and withdrawal, and stores agreement and material hashes. The API stores immutable materials, a discovery index and activity history. It builds transactions but cannot replace wallet authorization. The database is not the authority for balances, and on-chain hashes cannot restore lost private documents.

Pending transactions are queried by their original hash, and success is shown only after confirmation. Confirmed transactions with incomplete material or activity associations enter a repair queue, avoiding blind resubmission after reloads or API interruptions. See [operations](docs/operations.md) for recovery procedures and limits.

```text
AccordPay/
├── contracts/escrow/    # Rust / Soroban contract and unit tests
├── web/                # React pages, routing, wallet and recovery UI
├── server/             # Express API, SQLite storage and index recovery
├── shared/             # Amounts, snapshots, chain integration and tests
├── scripts/            # Development, build, deployment and verification tools
├── deployments/        # Committed public Testnet deployment configuration
├── docs/               # Architecture, operations and acceptance guides
├── evidence/           # Original historical chain evidence and source capture
├── deliverables/       # Reports, manifests and demo video
├── demo-video/         # Separate recording and editing toolchain
└── work/               # Local database, toolchains and test identities; ignored
```

The application lockfiles pin React 19.2.3, Vite 7.3.8, TypeScript 5.9.3, Express 5.2.1, Stellar JS SDK 17.5.0, Freighter API 6.0.2 and Soroban SDK 23.5.3. The Rust toolchain is 1.88.0; the bootstrap script uses Stellar CLI 30.1.0. The Freighter API package emits a deprecation warning; real-wallet coverage is described above.

### Routes

| Page                                        | Path                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------- |
| Introduction / archived demo / verification | `/`, `/demo`, `/verify`                                                         |
| Workspace / projects / creation             | `/app`, `/app/projects`, `/app/projects/new`                                    |
| Project detail                              | `/app/projects/:id`; subpages: `milestones`, `agreement`, `activity`, `dispute` |
| Funds overview                              | `/app/payments`                                                                 |
| Templates / local drafts                    | `/app/templates`, `/app/drafts`, `/app/drafts/:id`                              |
| Published project sharing                   | `/app/projects/:id/share`                                                       |
| Client confirmation                         | `/orders/:id/confirm`                                                           |

Legacy `/projects`, `/create` and `/orders/:id` routes remain supported. Project drafts are stored in the browser and separated by wallet. Private delivery/dispute editing drafts and login sessions are held in memory: a full reload requires login again and can discard unsubmitted materials.

## Local configuration

Use [.env.example](.env.example) as the reference. Keep your local `.env` out of Git.

| Variable          | Default                 | Purpose                                                                                                                   |
| ----------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `PORT`            | `3001`                  | API port; the combined development command also uses it for Vite's API proxy                                              |
| `DB_PATH`         | `work/accordpay.sqlite` | SQLite file location                                                                                                      |
| `APP_ORIGIN`      | `http://127.0.0.1:5173` | Site identity included in wallet login challenges                                                                         |
| `ACCORDPAY_TOKEN` | Empty                   | Fixed DemoUSD SAC address embedded when compiling the contract; the build script can read it from the deployment manifest |
| `DEMO_COMMIT`     | Empty                   | Optional pinned version for public demo materials                                                                         |

The network is fixed to Stellar Testnet; see [shared/network.ts](shared/network.ts) for RPC configuration and [deployments/testnet.json](deployments/testnet.json) for public deployment metadata. The asset is fixed at WASM compilation time and cannot be changed through a payment page.

The API listens on `127.0.0.1` by default. SQLite uses WAL and requires persistent writable storage and one API process. Use SQLite-consistent backups. Do not delete a database containing private materials merely to restart a demo. Multiple service instances, public HTTPS hosting and production request limiting are not configured.

## Tests and verification

Run local checks with:

```sh
npm test                 # Shared logic, service and storage tests
npm run test:contract    # Rust / Soroban SDK tests; requires Rust
npm run build            # Public evidence generation, TypeScript and frontend build
```

Browser regression additionally requires Playwright / Chromium and a separate local production preview. Follow the [browser regression guide](docs/reliability-verification.md), then run `npm run test:browser:reliability`. Mock API and wallet results do not establish real-wallet acceptance.

### Delivery reporting tools

| Command                     | Purpose                                                                                                     |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm run verify:delivery`   | Run local tests, contract tests, build and diff checks; update reports and logs                             |
| `npm run report`            | Generate a derived historical evidence index under `deliverables/`                                          |
| `npm run manifest:delivery` | Capture file hashes and a pending-file inventory; requires matching source verification and browser reports |
| `npm run check:delivery`    | Read-only validation of manifest bytes, coverage and verification provenance                                |

Editing this README makes its previous manifest hash stale. To produce a complete delivery snapshot, follow the [verification sequence](docs/verification-index.md#reproduce-the-current-snapshot) and regenerate the manifest. Its Git field records the base commit at capture time, not a later commit containing the delivery files. These tools do not commit or push changes.

### Network checks and historical evidence

`test:api` requires local services and matching Testnet identities; `audit:testnet` queries historical chain receipts; `test:network-negative` simulates production WASM. These network-dependent commands are separate from ordinary local tests. Funds workflows are unnecessary for README updates.

Historical script results are recorded in [evidence/testnet.json](evidence/testnet.json):

| Path                    | Recorded final allocation / withdrawal |
| ----------------------- | -------------------------------------- |
| Normal, two milestones  | Provider: 20 DemoUSD                   |
| Review timeout          | Provider: 10 DemoUSD                   |
| Overdue delivery        | Client refund: 10 DemoUSD              |
| Three-milestone dispute | Provider: 14; Client: 16 DemoUSD       |

At checkpoints, the script verifies that deposits equal locked funds plus both parties' pending and withdrawn balances, and checks actual token balance deltas. The original audit's 30 transactions / four orders, the later historical review's 37 receipts / five orders, and the video's seven receipts have different observation times and scopes. They are not one current audit.

## Deploy your own Testnet instance

Public browsing requires no deployment. Independently reproducing the funds flow requires your own test identities and test asset issuer access.

Optionally install Rust and Stellar CLI under the ignored `work/` directory and install npm dependencies:

```sh
bash scripts/bootstrap.sh
```

The script downloads the toolchains without changing the system PATH. A matching global Rust installation also works through `scripts/cargo.sh`. To compile only the contract, run `npm run build:contract`.

Use a separate repository copy for a fresh funds demonstration:

```sh
npm run deploy -- --fresh
npm run verify:testnet
npm run audit:testnet
```

**These commands create test identities and send real Testnet transactions.** `--fresh` first backs up the existing deployment manifest, script evidence and local identities to ignored `work/archive-*`, then creates a new deployment. Subsequent commands write new deployment and evidence files. Use a separate copy to retain the original records.

Deployment prepares accounts through Friendbot, creates the DemoUSD SAC, establishes trustlines, mints test assets, then compiles and uploads asset-bound WASM. Each order is initialized atomically with constructor arguments. Generated test private keys are stored only in ignored `work/testnet-keys.json` with mode `0600`; the API does not read this file.

With matching local identities, `npm run deploy` can resume the existing deployment and `verify:testnet` skips completed paths. A clone does not include the private keys for the committed manifest. Partially executed paths stop for review: check original transaction hashes and follow [recovery procedures](docs/operations.md) before retrying.

## Current limitations

- Mainnet, real stablecoins, fiat payments, cross-chain transfers, instalment funding, AI arbitration, passkeys, sponsored fees and background settlement are not implemented.
- An unresponsive Resolver can leave disputed funds locked indefinitely. No operating arbitration service is provided.
- Three exception browser-wallet paths and restoration of actually archived Testnet state remain unverified. Full P0 wallet acceptance is incomplete.
- Browser storage is not a cross-device transaction lock. Expired RPC history can prevent index repair; archived state requires the operations procedures.
- No verified public application deployment is provided. The independent source-copy installation record used the same host and does not prove reproduction on another machine.
- Material hashes bind versions, not remote file availability or delivery quality. Lost private materials cannot be recovered from hashes alone.

See [known limitations](docs/known-limitations.md) and the [wallet lifecycle review (Chinese)](docs/wallet-and-lifecycle-review.zh-CN.md).

## Development and documentation

Read the relevant implementation and existing tests before making changes. Shared rules live in `shared/`, API and persistence code in `server/`, and funds rules in `contracts/escrow/`. Run checks appropriate to your changes; extend contract tests for funds state-machine changes and follow the browser guide for transaction UI changes.

Keep historical `evidence/` records intact and write new local delivery reports under `deliverables/`. Record fixture tests, script-signed transactions and real-extension signatures separately. Do not relabel old reports as new executions.

| Task                                  | Documentation                                                                                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documentation entry point             | [Documentation guide](docs/README.md)                                                                                                                               |
| Architecture and design choices       | [Architecture](docs/architecture.md), [decisions](docs/decisions.md), [original PRD](docs/MVP-PRD.md)                                                               |
| Installation, operations and recovery | [Source-copy installation record](docs/clean-install-verification.md), [operations](docs/operations.md)                                                             |
| Workspace implementation              | [Navigation and tasks](docs/workspace-verification.md), [creation and drafts](docs/creation-verification.md), [funds](docs/payments-verification.md)                |
| Verification and wallets              | [Verification index](docs/verification-index.md), [browser regression](docs/reliability-verification.md), [wallet handoff (Chinese)](docs/browser-handoff.zh-CN.md) |
| Demo production                       | [Recording script (Chinese)](docs/demo-script.zh-CN.md), [recording tools](demo-video/README.md), [final video notes](deliverables/demo-video/final/README.md)      |

## License and attribution

Project code is licensed under the [MIT License](LICENSE). Third-party dependencies retain their own licenses.

The contract uses Soroban SDK; transaction encoding, signatures and RPC use Stellar JS SDK; wallet integration uses Freighter API. Demo materials reference a [pinned version of the official Stellar examples](https://github.com/stellar/soroban-examples/tree/2c482d3eafba836731fcde04569bf07aeac0aeaa) as attributed synthetic delivery materials, not AccordPay-authored code.

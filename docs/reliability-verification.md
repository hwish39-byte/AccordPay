# Automated browser regression guide

Current results: [browser-results.json](../deliverables/browser-results.json). Local test/build results and their source digest: [verification.json](../deliverables/verification.json). These are recorded runs, not live CI or real-wallet acceptance.

## Scope

`scripts/reliability-browser.mjs` runs against a localhost production preview using disposable, extension-disabled Chromium contexts. It intercepts API and wallet responses with explicit fixtures and blocks external requests. Signature and transaction-XDR values are invalid placeholders. It does not use the live application database, send chain transactions or sign with a real wallet.

The runner covers public pages without an API; configuration failures and retry; transaction-storage errors and recovery; wallet/order-bound consent and private drafts; confirmed-but-unindexed repair; workspace tasks and navigation; project drafts and publication recovery; funds and withdrawals; sign-out and lifecycle boundaries. Exact scenarios and page errors are recorded in the results file. Public-page responsive checks remain; newer workspace checks are desktop-only.

Runtime recovery behavior and its limits are documented in [operations](operations.md), [architecture](architecture.md) and [known limitations](known-limitations.md). Real wallet procedures are separate: [wallet checklist](browser-verification.md).

## Reproduce

First refresh local tests, contract tests and production build:

```sh
npm run verify:delivery
node node_modules/vite/bin/vite.js preview --config web/vite.config.ts --host 127.0.0.1 --port 5176 --strictPort
```

In another terminal, with Playwright and Chromium available, run:

```sh
RELIABILITY_BASE_URL=http://127.0.0.1:5176 \
RELIABILITY_SOURCE_REPORT=deliverables/verification.json \
RELIABILITY_OUTPUT=/tmp/accordpay-browser-check \
npm run test:browser:reliability
```

Use a new output directory for each run. `RELIABILITY_SOURCE_REPORT` binds the run to the verified source; the runner checks file hashes before and after execution. After a successful run, copy its `results.json` to `deliverables/browser-results.json`, then regenerate and check the delivery manifest as described in the [verification index](verification-index.md). Do not relabel old results as new executions.

When Playwright comes from the environment, set `PLAYWRIGHT_MODULE` to its absolute `playwright-core/index.mjs` path. Set `BROWSER_EXECUTABLE` to the Chromium/Chrome executable if bundled Chromium is unavailable. These settings belong to the test runner; ordinary `npm run dev` and `npm run build` do not require Playwright.

## Public data and bundle boundaries

`npm run build` regenerates `web/src/data/public-evidence.json` from retained public deployment/evidence files. Selection allowlists public ledger fields, checks recorded receipts and conservation, and excludes private snapshots and local database contents. Demo/Verify display archived checkpoints; current order reads are a separate workflow.

Routes, wallet access and chain/RPC code are deferred. `scripts/client-bundle.ts` checks Rollup's static dependency graphs and fails the build if Stellar SDK or wallet modules enter protected public/workspace entries. Latest byte/gzip sizes are in [bundle-report.json](../deliverables/bundle-report.json); they measure code size, not page-load speed.

`dist/` is disposable build output and may be removed after verification. Run `npm run build` again before preview or deployment. Removing it does not affect development startup or the retained verification reports.

Three exception real-wallet paths and restoration of actually archived Testnet state remain unverified. Fixture results do not establish those capabilities.

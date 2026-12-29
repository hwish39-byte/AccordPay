# Desktop funds overview and per-project withdrawals

This describes the funds overview and per-project withdrawals, alongside the [workspace](workspace-verification.md) and [creation/drafts/sharing](creation-verification.md) flows. It adds no screen-size breakpoints or phone-viewport checks. No contract, transaction API, asset or funds rule changed.

## Navigation and data

- `/app/payments` is the workspace Funds page. It is reachable from the sidebar, the overview's assigned-funds section and the project list.
- Before sign-in it provides a wallet connection entry and makes no API calls. After login it uses the existing participant project index and order read API.
- Summary figures distinguish project unallocated escrow, this wallet's assigned funds and this wallet's cumulative project withdrawals. Service payments and client refunds have separate breakdowns. Project escrow can include projects the wallet supervises as resolver; it is explicitly not a personal spendable balance.
- Only fixed developer/client addresses receive personal pending/withdrawn amounts and a withdrawal destination. A resolver can inspect project custody but cannot withdraw either party's balance.
- Each project must use the configured DemoUSD asset and pass the existing exact-integer funds conservation check. Duplicate index entries, malformed/inconsistent ledgers, wrong assets, unknown status or unavailable reads are excluded and listed explicitly.
- Partial coverage displays known subtotals with the project count. Completely unavailable reads are not displayed as zero. An empty successful index is distinguished from a failed index read. Totals do not claim to cover undiscovered projects or the current wallet balance.
- Project search, role and funds-view filters affect rows and indexed activity, while the summary scope stays all verified project reads. Known project links remain accessible when discovery is incomplete.

## Withdrawal flow

1. Select a project's Review withdrawal action.
2. Inspect the last-read assigned amount, role, project and fixed destination. Confirm that the action withdraws the full assigned balance at execution.
3. Read the project again before calling the transaction flow. If the balance or role/destination changed, show the updated balance and require renewed confirmation. Failed reads and invalid ledgers never trigger signing.
4. Call the existing `transact("withdraw", {id})` flow. The request carries no editable destination, requested amount or batch instruction. Existing preparation, simulation, fee display, wallet/network checks, signature and journal handling remain in use.
5. Read balances again after confirmation. There is no optimistic debit or inference that a settlement was a withdrawal. Failed or refused transactions preserve the last-read balance. Unknown transactions retain their original query and block further funds actions.

Active, disputed and closed projects can all have assigned funds. Withdrawal eligibility is independent of stage progress, as in the existing contract. Each project is withdrawn in its own transaction and signature; no batch withdrawal was added.

The contract withdraws the full assigned balance when it executes. The page rechecks the reviewed balance immediately before preparation and states this execution-time behavior; it does not invent a fixed-amount guarantee or change concurrent settlement rules.

## Activity and receipt evidence

The page groups the existing indexed funding, allocation and withdrawal records. It deduplicates by project/transaction and excludes malformed or mismatched references. Funding is labelled across all milestones; withdrawals concern the project balance rather than being attributed to today's current milestone. Historical stage information that is missing or invalid remains unknown.

The existing index does not store historical transaction amounts or execution times. These are not reconstructed from today's balances. Explorer links and on-demand queries use the existing transaction endpoint to inspect available receipt status/ledger information. Unavailable/expired receipts do not alter balance figures. Missing activity indexing is distinct from unavailable on-chain funds.

Confirmed withdrawals with a failed activity-recording step retain the existing repair queue. Repair does not sign or resend a withdrawal. Changing wallets removes the prior review and clears in-flight context; resolver views never inherit another participant's confirmation.

## Verification

- `npm test`: 53 tests passed, including role-scoped aggregation, exact large amounts, missing/wrong-asset/inconsistent ledgers, duplicates, independent withdrawal eligibility and indexed activity boundaries.
- `npm run build`: TypeScript, production output and static dependency guard passed. Funds remains a deferred SDK-free view; wallet and chain code are loaded by the existing action paths.
- The isolated browser suite passed 17 scenario groups with zero page errors and zero real transactions.
- Browser coverage extends the existing suite with desktop funds totals, filters, indexed receipt inspection, refused signatures, changed-balance reconfirmation, developer/service and terminal-client/refund withdrawals, initial/partial/all-unavailable reads, missing activity, wallet switching, resolver permissions, verified failure, unknown-transaction reload and index repair.

Browser checks use disposable extension-disabled Chromium contexts against a separate localhost preview, with intercepted API/wallet fixtures and blocked external requests. They send no real transactions and write no real application database. Output is under `/tmp/accordpay-payments-final/`; unit/build logs are `/tmp/accordpay-payments-unit.log` and `/tmp/accordpay-payments-build.log`, and the browser log is `/tmp/accordpay-payments-final-browser.log`. Screenshots show fixtures, not actual user balances.

Earlier evidence, delivery manifests and verification reports remain historical snapshots. Real-wallet exception paths and archived-Testnet restoration retain their previously recorded limitations. No deployment, commit or push is performed by this change.

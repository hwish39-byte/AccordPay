# Workspace navigation, project portal and overview tasks

This describes workspace navigation, the project portal and overview tasks. The creation wizard, templates, local multi-draft storage and sharing flow have a separate [implementation and verification note](creation-verification.md). The [funds overview](payments-verification.md) aggregates project balances and exposes the existing single-project withdrawal operation. Notifications and batch withdrawals are not implemented.

## Delivered

- Public navigation and the operating workspace have separate layouts. `/app` is the overview, `/app/projects` is the project list, and `/app/projects/new` uses the existing creation flow. Example and verification pages remain available as supporting resources.
- The project portal uses `/app/projects/:id`, with `/milestones`, `/agreement`, `/activity` and `/dispute` sections. Fixed client review links stay at `/orders/:id/confirm`. Existing `/projects`, `/create` and `/orders/:id` links continue working without losing the in-memory login during internal navigation.
- The overview derives tasks from the recorded chain state, the fixed participant wallet and local time: client funding, developer delivery, client review, developer timeout settlement, client overdue termination and resolver decisions. These are presentation rules, not transaction authorization.
- Assigned funds have a separate per-project withdrawal entry, including active, disputed and closed projects. Settlement is never presented as wallet receipt or automatic withdrawal.
- The portal groups the current stage, funds flow, milestones, fixed agreement, material snapshots and confirmed activity. It shows the current participant role and next responsible party. Future refunded stages are labelled cancelled; future pending stage deadlines remain unset until activation.
- Secondary dispute forms are collapsed when a participant is waiting on the other party. Existing dispute eligibility is retained, including the current Active-stage rule after the delivery cutoff.
- The existing transaction preparation, simulation, signatures, recovery journal, consent binding and server ACL are reused. No contract, API transaction method or funds rule was changed by this implementation.
- Project list reads are cancelled on wallet/context changes and refreshed on returning focus or explicit refresh. Failed reads never become zero balances or stale actionable overview tasks. Partial and completely unavailable project reads are distinguished from a successful empty list.
- Project links can be opened from the overview/list using an existing same-site link or contract ID. Client review links can be copied from a published project's action panel.

## Verification

The additional workspace screen-size breakpoints and workspace phone-viewport checks were removed at the owner’s request. Desktop navigation, portal actions, wallet switching and draft preservation remain in scope. Pre-existing public-page responsive styles and historical browser checks are retained.

- `npm test`: **34 passed**, including seven new workspace/route tests for role-specific tasks, inclusive offer/delivery boundaries, exclusive overdue eligibility, review deadline hand-off and independent withdrawals.
- `npm run build`: TypeScript, public evidence selection, production build and static dependency guard passed. Overview is deferred and is included in the SDK/wallet dependency guard.
- Browser runner: `scripts/reliability-browser.mjs`, using a separate localhost production preview, disposable extension-disabled Chromium contexts and intercepted wallet/API fixtures. External requests are blocked; all signature/XDR placeholders are fake.
- Existing browser coverage remains: public pages without an API, configuration failure/retry, transaction-storage recovery, wallet/order-bound consent, cancelled old reads, isolated material drafts and confirmed-but-unindexed repair tasks.
- Added browser coverage: API-free unconnected overview, developer/client/resolver tasks, independent withdrawal entries, portal tabs preserving session and drafts, browser back/forward, withdrawal deep links after asynchronous reads, initial/partial/complete read failures and retry, accessible project-list navigation and desktop overview/portal overflow checks.
- Successful browser runs report zero page errors. These tests do not add real wallet, on-chain transaction or mainnet evidence.

Local output for this change is under `/tmp/accordpay-workspace-desktop/` and logs under `/tmp/accordpay-workspace-unit.log`, `/tmp/accordpay-workspace-build.log` and `/tmp/accordpay-workspace-desktop-browser.log`. Browser screenshots depict fixtures, not actual user projects or balances.

## Continuing boundaries

- Workspace tasks are based on the last successful read and local time. Transaction preparation and contract execution recheck eligibility; a ticking countdown does not refresh chain state.
- Private materials require a participant's signed login. Shared URLs do not grant document access. Full document reload still requires logging in again.
- Delivery/dispute drafts remain memory-only and scoped to wallet, project, stage and material type. Portal tab switches preserve them; leaving the project workspace or reloading discards them as before.
- Three real-browser exception wallet paths and actually archived Testnet restoration remain pending at their existing verification level.
- Resolver nonresponse still has no response deadline or fallback. Full funding, fixed roles, 1–3 milestones, immutable published terms, current/future refund rules and separate withdrawal transactions are unchanged.
- Earlier `evidence/`, delivery reports and source manifests remain historical snapshots. They are not regenerated to claim coverage of these newer source changes.

To review locally, run the existing development server and open `/app`. Real participant actions still require Testnet wallets and the matching asset configuration; the regression runner uses no live wallet or application database.

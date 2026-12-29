# Known limitations and completion boundary

This is the current working-tree boundary. For dated checks, use [verification index](verification-index.md) and the [latest local report](../deliverables/verification.json). Reports under `evidence/` remain historical and unchanged.

## Real wallet and network acceptance

- **Full P0 browser wallet acceptance is incomplete.** The normal two-stage Chrome/Varial workflow has seven recorded user-signed transactions, including actual withdrawal of 20 DemoUSD. Review timeout, delivery overdue and three-stage dispute still need separate real browser-wallet orders and signatures, including Resolver participation. Four successful script paths do not complete those browser checks.
- Freighter API 6.0.2 produces a package deprecation warning. Its interfaces worked with Varial in the recorded Provider/Client normal path. Current isolated tests simulate the wallet, refusal and account changes; they do not establish real-extension coverage for all error/exception paths. Not every historical signing dialog was directly observed.
- SDK TTL renewal and persistent snapshot restoration passed. An actually archived Testnet instance/code entry was not forced or restored. The frontend reports restoration-required errors rather than automatically signing a restoration transaction.
- Testnet resets, finite RPC history and explorer availability can invalidate live links. Archived receipt/status/balance records describe their own observation times. This delivery preparation does not re-query old network receipts.

## Funds and product rules

- DemoUSD is an unbacked test asset, with no Circle affiliation, real-dollar value or redemption promise. The issuer can mint test units; the application API does not hold that issuer secret. Classic accounts need a trustline to receive it.
- The fixed Resolver has no response deadline, replacement or automatic fallback. Losing the identity or nonresponse can lock disputed funds indefinitely. This is not an operating arbitration service.
- Either party may dispute while the contract permits it. The current Active-stage dispute rule has no delivery-cutoff check; the interaction of overdue termination and dispute is governed by chain execution order. This policy has not been redesigned in the reliability fixes.
- Direct token transfers are unaccounted surplus and have no admin recovery interface. Only the order's `fund` operation records deposits. Settlement allocates ownership; a separate withdrawal transfers funds.
- No mainnet, real stablecoin, fiat rails, cross-chain flow, instalment funding, AI arbitration, passkeys, fee sponsorship or background settlement is implemented. Client full-escrow willingness and Resolver operations remain user-research questions.

## Local storage, documents and operations

- The API is a loopback demo service with one persistent SQLite writer. Public HTTPS hosting, production request limiting and multiple-instance operation are not configured. The static public pages can be previewed without the API; that does not make private documents or transaction services available.
- Private documents remain participant-only. Their loss is not repaired from a chain digest. Snapshots bind the manifest version, not remote file contents, accessibility or delivery quality. The committed seed contains only attributed public synthetic materials.
- Malformed/unavailable transaction storage conservatively pauses funds actions while public browsing continues. Unknown original metadata cannot be invented. RPC receipts outside retention may prevent completing index repair even when a transaction previously succeeded. See [operations](operations.md).
- Consent is bound to wallet, order and verified terms. Private material drafts are held in the mounted Order workspace's memory, isolated by wallet/order/stage/kind; full reload or leaving the workspace discards them. Login is also in memory and must be repeated after full reload. Recovery metadata and step progress are durable in the browser.
- Explicit sign-out or detected wallet/network changes clear the private workspace and revoke the current server token when the service is reachable. Sign-out retains saved local project drafts and transaction recovery records. If revocation fails, local access still ends but the previous server token may remain valid until its one-hour expiry. See the [wallet and lifecycle review](wallet-and-lifecycle-review.zh-CN.md) for current findings and real-wallet acceptance gaps.
- Browser localStorage is not a cross-device transaction lock. Detected stale-tab writes are blocked; it is not a guarantee against every simultaneous multi-tab race or external deletion of browser data. Order state is read on entry/action/manual refresh; the local countdown does not continuously refresh chain state.
- API startup consolidates legacy duplicate timeline rows per order/transaction and prefers verified material links. The migration passed a temporary-database test; documentation preparation does not migrate the user's existing database. Historical stages lacking reliable receipt/hash evidence are recorded as `unknown`, not inferred from today's stage.

## Delivery and provenance

- The original SDK large-entry warning has been addressed with route, wallet and chain/XDR splitting. Reliability controls add some entry code; use the current [bundle report](../deliverables/bundle-report.json) for exact bytes. Transfer-size measurements are not measured page-load speedups.
- The delivery manifest and pending-file inventory capture the working tree before its delivery commit. Their base commit does not contain the later snapshot, and the inventory retains the status observed at generation time. The delivery tools do not stage, commit or push; those are separate Git operations.
- `evidence/source-manifest.json` describes an earlier capture. It is intentionally not rewritten and does not cover later code. `deliverables/manifest.json` covers the current files, includes the historical files as inputs and excludes itself to avoid self-reference. Its checker detects changed, missing and newly added in-scope files.
- A [final English demo video](../deliverables/demo-video/final/accordpay-demo-en-final.mp4), [subtitles](../deliverables/demo-video/final/accordpay-demo-en-final.srt) and [seven-transaction evidence table](../deliverables/demo-video/evidence-en.md) are supplied. The video records one normal Testnet workflow with shortened waits; it does not complete the three exception real-wallet paths. The [recording script](demo-script.zh-CN.md) remains supporting documentation. A [separate source-copy check](clean-install-verification.md) passed installation with an empty npm cache, 55 tests, production build and API/frontend startup without copied keys or database. It used the same host, not another machine or a fresh GitHub clone. An externally hosted application and public deployment remain unverified.

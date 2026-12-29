# Current and historical verification index

Use this index to distinguish the delivery snapshot from dated evidence. Reports and the manifest were captured before the delivery commit; they are not live CI or a new Testnet execution.

Latest wallet/session and lifecycle review: [Chinese findings and pre-delivery checklist](wallet-and-lifecycle-review.zh-CN.md), [dated isolated browser results](wallet-lifecycle-browser-results.json). The reports and manifest below have been regenerated for the current working tree, including the subsequent changes. The [clean-install verification](clean-install-verification.md) records independent dependency installation and startup in a separate source directory on the same host.

| Layer | Source | Meaning |
| --- | --- | --- |
| Current local code verification | [verification.json](../deliverables/verification.json), [logs](../deliverables/logs/) | Fresh tests, contract tests, production build and diff checks; includes UTC start/end times and the exact source-input digest |
| Current isolated production browser | [browser-results.json](../deliverables/browser-results.json), [runner](../scripts/reliability-browser.mjs) | Current built UI with mocked API/wallet and blocked external requests; no real signatures or funds transactions |
| Current bundle | [bundle-report.json](../deliverables/bundle-report.json) | Rollup's static dependency graphs and actual byte/gzip counts, not a speed benchmark |
| Vercel frontend preparation | [Deployment guide](vercel-deployment.md), [official schema check](../deliverables/logs/vercel-config.txt), [independent install](../deliverables/logs/vercel-clean-install.txt), [independent build](../deliverables/logs/vercel-clean-build.txt), [local route checks](../deliverables/logs/vercel-preview.txt) | Node 24 major pinned; frontend configuration validated; separately installed source copy builds and serves public/deep routes locally. Vercel import and actual cloud deployment remain owner steps |
| Clean source-copy installation | [clean-install.json](../deliverables/clean-install.json), [scope and commands](clean-install-verification.md) | Empty npm cache, no copied keys/database/build outputs, 55 tests, production build and real local API/Vite startup; same host, no new chain transactions |
| Current full delivery | [manifest.json](../deliverables/manifest.json) | Exact current file bytes and coverage, base Git commit, historical-manifest identity; does not invent a new commit |
| Pending submission inventory | [submission-files.md](../deliverables/submission-files.md), [JSON](../deliverables/submission-files.json) | Changed/new/deleted files grouped for review; no staging, commit or push |
| Original Testnet scripts | [testnet.json](../evidence/testnet.json), [original index](../evidence/README.md) | Four completed script funds paths and their checkpoints/actual token balances |
| Original independent RPC audit | [audit.json](../evidence/audit.json) | 30 recorded successful hashes and four final order states, at the file's own observation time |
| Normal real browser wallet run | [browser-normal.json](../evidence/browser-normal.json), [browser-verification.json](../evidence/browser-verification.json) | Seven user-signed transactions; normal two-stage flow complete; other three real browser paths incomplete |
| Later read-only network review | [hackathon-review-chain.json](hackathon-review-chain.json) | 37 receipts/five orders at the recorded review time; no new query is implied by this index |
| Original source capture | [source-manifest.json](../evidence/source-manifest.json) | Historical file hashes; some current files differ and later files are absent by design |
| Final English demo | [Video](../deliverables/demo-video/final/accordpay-demo-en-final.mp4), [subtitles](../deliverables/demo-video/final/accordpay-demo-en-final.srt), [receipt table](../deliverables/demo-video/evidence-en.md), [recorded evidence](demo-video/recorded-evidence.json) | A separate normal Testnet order with seven recorded transactions and a 20 DemoUSD withdrawal; video edits shorten waits, and this cleanup does not re-query RPC or replay transactions |
| Packaging checks | [Final video decode](../deliverables/logs/final-video-check.txt), [temporary-database startup](../deliverables/logs/startup-check.txt) | Local checks of the retained media and real API startup using a new SQLite database; no wallet signatures or chain submissions |
| Browser regression guide | [reliability-verification.md](reliability-verification.md) | Current reproduction commands, fixture boundaries and bundle isolation; results are under deliverables |

## Historical preservation

Every existing file under `evidence/` is preserved byte-for-byte; see [preservation check](../deliverables/historical-preservation.json). The old index's references to “current deliverable” and old test totals are statements of that earlier capture, not today's release. Current documentation and manifests take precedence for current source/version status; original receipts retain their own historical meaning.

Historical local reports that remain are labelled by stage and are not relabelled as new executions. Superseded P0/SDK reports, the old reliability result copy, the design proposal and the historical competition score were removed during documentation cleanup; current test, browser and bundle reports live under `deliverables/`. Original `evidence/` files remain unchanged. `npm run report` writes a derived index under `deliverables/`, not over the original index. `npm run manifest:delivery` likewise writes a new manifest instead of replacing the old source capture.

The delivery manifest also covers the separate `demo-video/` production sources and retained video files. Dependency directories, Python caches, local recordings and editing intermediates under `work/` are excluded. Superseded large video/audio exports and temporary app recording pages were removed; the final MP4, matching SRT and transaction evidence are retained.

## Remaining acceptance gaps

Review timeout, delivery overdue and dispute still require real browser-wallet testing. Actual archived-Testnet restoration and an externally hosted site remain unprovided. The final video covers a normal workflow only. The source-copy installation check does not establish reproduction on another machine or independently verify a fresh GitHub clone. Target-user feedback remains unverified. See [known limitations](known-limitations.md).

## Reproduce the current snapshot

1. Finish any source/document edits.
2. Run `npm run verify:delivery` to capture new local logs, report and bundle metadata. It does not start the API or send network transactions.
3. Run the isolated production browser runner against local preview as documented in [reliability verification](reliability-verification.md). Bind the run to the fresh source report with `RELIABILITY_SOURCE_REPORT=deliverables/verification.json`, set `RELIABILITY_OUTPUT` to a new temporary directory and copy its `results.json` to `deliverables/browser-results.json`; do not overwrite dated reports. The runner checks the bound file bytes before and after the run.
4. Run `npm run report`, then `npm run manifest:delivery` to update the derived historical index and submission inventory.
5. Run `npm run check:delivery`. It verifies source/test provenance, current file coverage and bytes without rewriting the snapshot.

If in-scope code changes after verification, the source digest no longer matches and the delivery checker requires a new verification run. Document-only edits require manifest regeneration but do not masquerade as re-executed wallet checks. Review the pending inventory before later choosing to stage/commit/push; none of those actions is part of these commands.

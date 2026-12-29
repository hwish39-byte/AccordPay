# Pending submission inventory

Generated 2026-12-29T14:30:58.668Z; base commit `cb8e98376a34e04b565a5aab833891cd5e5135ab`.

This is a review list. Nothing was staged, committed or pushed. Status codes are from the working tree at generation time. The three generated inventory/manifest outputs are planned new files on a first run.

| Group | Status | File | Recommendation |
| --- | --- | --- | --- |
| documentation | ` M` | [README.md](../README.md) | include |
| delivery artifacts | `??` | [deliverables/branding/accordpay-logo.png](../deliverables/branding/accordpay-logo.png) | include |
| delivery artifacts | ` M` | [deliverables/browser-results.json](../deliverables/browser-results.json) | include |
| delivery artifacts | ` M` | [deliverables/logs/contract-tests.txt](../deliverables/logs/contract-tests.txt) | include |
| delivery artifacts | ` M` | [deliverables/logs/diff-check.txt](../deliverables/logs/diff-check.txt) | include |
| delivery artifacts | ` M` | [deliverables/logs/service-tests.txt](../deliverables/logs/service-tests.txt) | include |
| delivery artifacts | `??` | [deliverables/logs/vercel-clean-build.txt](../deliverables/logs/vercel-clean-build.txt) | include |
| delivery artifacts | `??` | [deliverables/logs/vercel-clean-install.txt](../deliverables/logs/vercel-clean-install.txt) | include |
| delivery artifacts | `??` | [deliverables/logs/vercel-config.txt](../deliverables/logs/vercel-config.txt) | include |
| delivery artifacts | `??` | [deliverables/logs/vercel-preview.txt](../deliverables/logs/vercel-preview.txt) | include |
| delivery artifacts | ` M` | [deliverables/logs/web-build.txt](../deliverables/logs/web-build.txt) | include |
| delivery artifacts | `??` | [deliverables/manifest.json](../deliverables/manifest.json) | include |
| delivery artifacts | `??` | [deliverables/submission-files.json](../deliverables/submission-files.json) | include |
| delivery artifacts | `??` | [deliverables/submission-files.md](../deliverables/submission-files.md) | include |
| delivery artifacts | ` M` | [deliverables/verification.json](../deliverables/verification.json) | include |
| documentation | ` M` | [docs/README.md](../docs/README.md) | include |
| documentation | ` M` | [docs/known-limitations.md](../docs/known-limitations.md) | include |
| documentation | `??` | [docs/vercel-deployment.md](../docs/vercel-deployment.md) | include |
| documentation | ` M` | [docs/verification-index.md](../docs/verification-index.md) | include |
| implementation and tests | ` M` | [package-lock.json](../package-lock.json) | include |
| implementation and tests | ` M` | [package.json](../package.json) | include |
| implementation and tests | ` M` | [shared/delivery.ts](../shared/delivery.ts) | include |
| implementation and tests | `??` | [vercel.json](../vercel.json) | include |

Keep the implementation, tests, current docs and delivery artifacts together. Historical evidence is preserved as already tracked input; it does not need an unrelated rewrite. Deleted files are listed as plain paths without links.

Excluded from submission scope: `.env` except `.env.example`, key/credential exports, SQLite and WAL files, local `work/`, `node_modules/`, `target/`, `dist/` and temporary browser profiles/screenshots. No broad `git add .` is executed by these tools.

Before a later commit: rerun `npm run check:delivery`, review `git diff` and `git status`, then choose explicit paths to stage. A subsequent commit/push is a separate owner action.

# Pending submission inventory

Generated 2026-12-29T14:47:28.198Z; base commit `ed70db45ffbc94b9191267a4cd18198b90f66498`.

This is a review list. Nothing was staged, committed or pushed. Status codes are from the working tree at generation time. The three generated inventory/manifest outputs are planned new files on a first run.

| Group | Status | File | Recommendation |
| --- | --- | --- | --- |
| documentation | ` M` | [README.md](../README.md) | include |
| delivery artifacts | `??` | [deliverables/manifest.json](../deliverables/manifest.json) | include |
| delivery artifacts | `??` | [deliverables/submission-files.json](../deliverables/submission-files.json) | include |
| delivery artifacts | `??` | [deliverables/submission-files.md](../deliverables/submission-files.md) | include |

Keep the implementation, tests, current docs and delivery artifacts together. Historical evidence is preserved as already tracked input; it does not need an unrelated rewrite. Deleted files are listed as plain paths without links.

Excluded from submission scope: `.env` except `.env.example`, key/credential exports, SQLite and WAL files, local `work/`, `node_modules/`, `target/`, `dist/` and temporary browser profiles/screenshots. No broad `git add .` is executed by these tools.

Before a later commit: rerun `npm run check:delivery`, review `git diff` and `git status`, then choose explicit paths to stage. A subsequent commit/push is a separate owner action.

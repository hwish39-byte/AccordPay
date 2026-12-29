# Clean source-copy installation and startup

Checked on 2026-12-29 with Node 24.15.0 and npm 11.12.1. Results and source digest: [clean-install.json](../deliverables/clean-install.json).

A separate temporary directory received the current delivery files. It started without `node_modules/`, `work/`, `target/`, `dist/`, `.env`, author keys or a database. Only `.env.example` was copied to `.env`. Dependencies were downloaded using a new empty npm cache; the application created its own SQLite database. The public `deployments/testnet.json` configuration was retained.

| Check | Result |
| --- | --- |
| `npm ci --cache <empty temporary cache> --no-audit --no-fund` | Passed; [installation log](../deliverables/logs/clean-install.txt) |
| `npm test` | 55 passed, 0 failed; [test log](../deliverables/logs/clean-service-tests.txt) |
| `npm run build` | TypeScript and production build passed; [build log](../deliverables/logs/clean-web-build.txt) |
| API and Vite startup | Passed on unused loopback ports 3301 and 5317; `/api/config` returned the retained Testnet asset configuration through the Vite proxy |
| Browser rendering | `/`, `/demo`, `/verify` and `/app` returned HTTP 200 and rendered without page errors; [startup/browser log](../deliverables/logs/clean-startup.txt) |

The startup check used these commands in separate processes because the normal development ports were already occupied:

```sh
PORT=3301 npm run server
PORT=3301 npm run web -- --host 127.0.0.1 --port 5317 --strictPort
```

Both temporary processes were stopped after the check. The existing development services were left running. The API startup banner currently prints its default port even when `PORT` overrides it; the configured port was verified by an actual proxied response.

The full isolated production-browser regression was also rerun against the current build, with its source digest bound to [verification.json](../deliverables/verification.json). Its [results](../deliverables/browser-results.json) use simulated API and wallet responses and record zero real transactions. Contract tests passed separately in the original workspace using its existing Rust toolchain.

This verified the source snapshot on the same macOS host, not another machine or a fresh GitHub clone. At the time of this check, the snapshot had not yet been committed or pushed; subsequent Git publication is separate from this installation result. No new deployment, wallet signatures, funds transactions or public hosting were performed. See [known limitations](known-limitations.md) for real-wallet acceptance gaps.

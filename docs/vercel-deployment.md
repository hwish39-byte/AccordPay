# Vercel frontend deployment

The root `vercel.json` configures a Vite static frontend build. It does not deploy the Express API or SQLite database.

| Vercel setting | Value |
| --- | --- |
| Git repository | `hwish39-byte/AccordPay` |
| Production branch | `main` |
| Root Directory | Repository root, not `web/` |
| Framework | Vite |
| Node.js | 24.x |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Frontend environment variables | None required |

`package.json` and the root lockfile both select Node 24.x. Local verification uses Node 24.15.0 with npm 11. Vercel chooses an available Node 24 minor/patch version, so this configuration pins the major rather than an exact binary version.

## Import and verify

1. In Vercel, choose Add New → Project and import the repository.
2. Confirm the settings above. Keep the root at the directory containing `package.json` and `vercel.json`.
3. Deploy and wait for Ready. No wallet keys, author database or Rust toolchain are needed for the frontend build.
4. Open `/`, `/demo` and `/verify` on the production domain and reload each URL. The SPA rewrite serves `index.html` for client-side routes.
5. Check access in a private browser window. Give judges a public production URL rather than an access-protected preview URL. `/demo` is the wallet-free archived walkthrough.

Only `dist/` is served as frontend output. Final videos, source files and the logo under `deliverables/` are available from GitHub, not automatically from the deployed static site. The demo video is also on [YouTube](https://www.youtube.com/watch?v=A4LdJgJvois).

## Backend boundary

The configured deployment supports public browsing and local draft preparation. Actual wallet login, participant-only materials and on-chain publication/payment operations still require the API.

For full functionality, host the API with a persistent database, configure its network listener and `APP_ORIGIN`, and add an API rewrite **before** the SPA fallback pointing to the actual HTTPS backend. The local Vite proxy does not apply to Vercel production. A local SQLite file is not durable storage for ordinary Vercel Functions; do not point the app at `/tmp` as a persistent database.

The cloud deployment itself is not executed or verified by these repository changes. Current automated results are indexed in [verification-index.md](verification-index.md); [known limitations](known-limitations.md) still apply.

## Repository preparation checks

The configuration passed the [official Vercel JSON schema check](../deliverables/logs/vercel-config.txt). A separate source directory installed dependencies from an existing isolated npm cache and passed the [frontend build](../deliverables/logs/vercel-clean-build.txt); its [installation log](../deliverables/logs/vercel-clean-install.txt) is retained. No author `.env`, database, keys, build output or `node_modules/` was copied into that directory before installation.

The independently built frontend served `/`, `/demo`, `/verify`, `/app` and `/app/projects/new` through a local Vite preview. [Route checks](../deliverables/logs/vercel-preview.txt) and the [source-bound browser regression](../deliverables/browser-results.json) are local evidence, not a Vercel CDN or hosted backend test. The application package-lock dependency graph is unchanged; only its root Node engine selection changed.

## Official references

- [Vite SPA routing](https://vercel.com/docs/frameworks/frontend/vite)
- [Static configuration](https://vercel.com/docs/project-configuration/vercel-json)
- [Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
- [Function filesystem and persistence](https://vercel.com/docs/functions/runtimes#file-system-support)
- [Deployment protection](https://vercel.com/docs/deployment-protection)

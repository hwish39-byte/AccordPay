# Desktop project preparation, drafts and sharing

This describes the creation wizard, built-in templates, local project drafts and share page after confirmed deployment. No new screen-size breakpoints or phone-viewport tests were added. The contract, asset, authorization and funds rules remain unchanged.

## Pages and workflow

- `/app/projects/new` and legacy `/create`: choose a template, then create a saved draft.
- `/app/templates`: preview blank, website, MVP and API-integration starting points. Each template creates an independent editable copy; prices and client addresses require user input.
- `/app/drafts`: list drafts for the current identity, continue, export JSON, duplicate or delete a local record. The overview and project list also show unfinished drafts.
- `/app/drafts/:id`: five-step workflow, including the template selection that created the draft: template → project/scope → milestones → cooperation rules → client preview/final terms.
- `/app/projects/:id/share`: re-read the on-chain project, show its current status, fixed client, amount and offer expiry, and provide client-review/workspace links with copy buttons. The page remains reachable after reload. Private titles are loaded only through the existing participant-authorized snapshot API and verified against the contract.

The client review link stays `/orders/:id/confirm`; it locates the project and grants no private-document access. The creator sends the copied link themselves. No messages, emails, new notifications or automatic payments were added.

## Draft persistence and ownership

Project drafts use a versioned `accord.project-drafts.v1:<owner>` browser record. Owner is the connected wallet, or `local` for preparation before sign-in. The editor saves fields and progress as they change and supports multiple independent drafts.

Connecting a wallet does not silently take ownership of a local draft. The user explicitly copies it to that wallet; the local original remains. A wallet cannot open another wallet's draft through the normal interface. This is local browser separation, not encryption or a server-side access guarantee: private text is stored in the site's browser storage and is not synchronized across devices.

Malformed records remain untouched. Storage denial, quota failures and readback failures are explicit states. Current unsaved edits remain in the editor and can be exported; a failed write is not labelled saved. A stale-tab write cannot replace a changed index. The user can export current edits and reload the saved version. Unsaved edits trigger a leave prompt on in-app link navigation and document unload; a blocked storage write must still be resolved or exported before changing context.

The earlier `accord.draft` single record is imported only through an explicit action. Importing preserves its original bytes. Draft deletion never deletes transaction recovery records or on-chain projects. Delivery/dispute/decision drafts retain their existing separate memory-only behavior.

## Fixed terms and publication

- Draft scope, exclusions, deliverables, one to three stages and acceptance lists are editable until publication. A client address can be omitted during drafting, but is required and validated with the other fixed roles for final terms.
- Normal timing is the initial choice. Fast Testnet timing is explicitly selected and displayed: 120s delivery, 60s review and 30s grace. Existing normal-mode ranges and fixed 24h grace remain intact.
- Amounts use the existing seven-decimal integer conversion and overflow validation. The client still funds all milestones in one deposit; allocation and withdrawal remain separate actions.
- The client-style draft preview works before login. Final executable terms require the wallet and fixed deployment configuration. Preparing final terms sets the offer expiry; the final preview is valid for five minutes and must be reviewed again after refresh, editing or a wallet change. Existing server simulation and contract checks remain authoritative.
- Publication persists and re-reads the immutable snapshot before signing. A local publication lock is written before transaction preparation. Draft identifiers are local UI metadata and are not sent in the `/prepare` request or constructor.
- The existing transaction journal optionally records `draftId` for deploy operations. Older journal records remain valid. Rejected signing or a verified failed/expired transaction releases the matching attempt. Unknown results remain locked, with the original transaction retained for querying; deletion and duplication are unavailable while the result is unknown.
- Only successful receipt processing marks the draft published and opens the share page. Failed indexing retains the existing repair queue and does not turn a confirmed deployment into a failure. A late failure cannot unlock a draft already associated with a confirmed project.
- The draft's original-publication query uses the pending journal when available. For a retained receipt outside that pending flow, it checks the deployment result and matches the resulting contract's provider and terms hash before associating the project. It never signs or redeploys. Missing metadata is not reconstructed; an unresolved draft stays locked for inspection.

## Validation

`npm test` passed **44 tests**. `npm run build` passed TypeScript and the public static-dependency guard. The isolated browser suite passed **13 scenario groups**, with zero page errors. These checks are separate from live Testnet operations. The browser runner uses an isolated localhost production preview, disposable extension-disabled Chromium contexts, mocked API/wallet responses and blocked external requests. Dummy signatures and XDR are invalid placeholders.

Creation coverage includes:

- Template browsing without login or API reads; full anonymous drafting, exact prices, persisted progress and reload.
- Explicit adoption into the connected wallet with the local original retained.
- Fixed-term preview, rejected signing with retained editable draft, confirmed deployment and refresh-safe sharing links.
- Private title hidden after a full reload until participant login; published draft duplication/deletion affecting local records only.
- Stale-tab conflict prevention, current edits retained during quota failure, retry and untouched malformed originals.
- Wallet-bound draft/consent isolation, final-preview expiry and renewed confirmation.
- Unknown publication results surviving reload, original receipt recovery, no duplicate deployment and confirmed deployment with a retained indexing repair task.

Run output for this change is under `/tmp/accordpay-creation-final/`; unit/build logs are `/tmp/accordpay-creation-unit.log` and `/tmp/accordpay-creation-build.log`. Browser screenshots show fixtures, not real user data or balances. Existing historical evidence and delivery manifests were not rewritten to claim coverage of this work.

Real-wallet exception paths and actual archived-Testnet restoration remain at their previously recorded verification level. No live chain transaction, mainnet deployment, commit or push is part of this change.

# Browser validation checklist — remaining acceptance work

## Latest follow-up

The user-signed normal two-stage browser workflow is complete. Seven transactions are independently confirmed SUCCESS: deployment, full funding, both deliveries, both Client approvals and Provider withdrawal. Contract `CAVTY2FUN56T5DYQYPHYDHTBVS4DZ6KBENZBVNGDF5IU3MSFY5VQRK5G` is Completed with zero locked and pending funds, 20 DemoUSD Provider cumulative withdrawal and zero actual escrow tokens. Provider actual balance increased 44 → 64 DemoUSD; Client decreased 9,956 → 9,936. The invariant holds. Withdrawal transaction: `84e3c1a009823c476b6910c4732cee024feaafabd5118a1ba887e93adcfcea29`, ledger 6467426.

The user performed signing in Chrome/Varial. Browser app states were directly observed for early steps; later signing dialogs were not observed. Their hashes were read from the application's confirmed timeline after the user-reported actions, and receipts, methods, source/recipient addresses, contract state and actual balance deltas were independently queried from Testnet. Complete checkpoints are in `evidence/browser-normal.json`.

The review-timeout, delivery-overdue and dispute-resolution browser paths remain pending. They need separate new orders; the completed normal order cannot be funded or reopened. The historical script evidence is separate.

## Initial observations

The in-app browser loaded the real local Vite app. It read all four deployed orders without a wallet and displayed the exact chain terminal balances: normal 20/0, review timeout 10/0, overdue 0/10, dispute 14/16 DemoUSD to Provider/Client. Private scope and material content stayed hidden; transaction links, role addresses and on-chain digests remained visible. Creating three draft milestones disabled Add milestone; a reload retained the draft title and count.

Clicking Connect wallet ultimately showed:

> Freighter extension not detected. Open this app in a browser with Freighter installed and select Testnet.

The first unavailable-extension attempt had waited indefinitely; the implementation now probes extension availability with a bounded timeout. Browser tooling also initially timed out on a stale tab; creating a fresh tab recovered page inspection. At that initial stage, no wallet-extension login signature, deployment signature, payment signature, refusal, network-switch or funds transaction had been completed in a browser. `evidence/browser-verification.json` records this boundary. Script/API signatures are not browser evidence.

A fault-injection check stopped only the API process while leaving Vite alive. A fresh browser tab still loaded the dispute order directly from public Testnet RPC and retained its exact 30 / 14 / 16 DemoUSD ledger; private materials and signing stayed unavailable. The API was restored after this check.

For the user-requested deferred manual setup and exact new-order inputs, see [Chinese browser handoff](browser-handoff.zh-CN.md). Fresh read-only preparation results are in `evidence/browser-preflight.json`. That preparation report predates the completed normal Chrome/Varial run. Resolver participation and the three exception real-wallet paths remain pending.

## Required setup

Use Chrome/Firefox with Freighter, Testnet selected, three distinct **new Testnet** wallet identities, Testnet XLM, and DemoUSD trustlines. Never import unrelated mainnet keys. Keep the default Resolver in a wallet controlled by the demo operator; a new configuration needs its own fresh orders. The app never accepts a substitute resolver at payment time.

Use the Testnet roles in the local deployment through your wallet's secure import flow if you own this machine, or create a fresh Testnet deployment. Private key material stays local; do not paste it into chat, screenshots or evidence. `npm run mint:demo -- G...` supplies test DemoUSD after the Client trustline has been signed.

## Normal two-stage order

1. Provider connects, signs login, creates two milestones, previews and signs deploy/constructor. Note the real contract ID and deploy hash. Cancel once to prove draft retention, then retry publish.
2. Client connects via the order's `/confirm` route, checks full scope, exclusions, current token/roles and matching digest, downloads canonical terms, accepts review expiry and resolver authority, then signs full funding. Inspect successful transaction before marking funded.
3. Provider saves a description + fixed commit + HTTPS manifest and signs submission. Client approves before review expiry. Inspect pending Provider balance while wallet token balance is unchanged.
4. Repeat for stage 2, then Provider withdraws. Inspect exact asset changes and zero pending balance in the final chain state.

## Review timeout

Create a separate one-stage fast demo order; fund and submit. Confirm Client approval/dispute are unavailable at the deadline, Provider settlement is available at/after the chain deadline. Sign settlement, then sign withdrawal. Capture both hashes and before/after pending and actual balances. Local countdown is guidance only.

## Delivery overdue

Create a separate funded one-stage fast order, do not submit. Wait until strictly after 150 chain seconds since activation; Client signs overdue termination and then a separate refund withdrawal. Capture both hashes, ledger times and final zero locked balance. Do not simulate time with browser timers or database writes.

## Three-stage dispute

Fund three stages. Complete stage 1 normally. During stage 2, either party saves and signs a reason/evidence snapshot. Verify settlement, approval and overdue termination are blocked. Resolver logs in, reads scope/materials, saves a decision and assigns a partial amount only from stage 2. Sign resolution; verify stage 1 remains unchanged and stage 3 is fully refunded. Provider and Client each sign their own withdrawal.

## Error and recovery checks

- Wrong wallet and Testnet/mainnet switch: no funds button for an unauthorized role; immediately invalidated login on account change.
- Reject sign request: no published/funded/settled/withdrawn success, draft intact.
- Low DemoUSD or XLM: preparation fails before successful-signature display.
- Delayed RPC confirmation: original transaction stored as pending; reload queries the same hash and blocks funds retry. Inclusion, failure or provable expiry releases it.
- Unreadable/mismatched terms: fund disabled. Change a local draft or fixture, never overwrite the real immutable snapshot to test this.
- Index failure after success: known order still reads public chain state; restore documents, use Recover index and replay association rather than funds.
- Terminal pending balances still expose withdrawal for the fixed recipient.

Add a new evidence file with browser version, wallet version, role public keys, order IDs, hashes, ledger results and asset deltas only after these actions actually occur. No secrets or screenshots of recovery phrases.

## Historical follow-up notes

The notes below were recorded before the final withdrawal. Their “pending” language describes those intermediate checkpoints; the current normal-path completion is stated at the top and in browser-normal.json. Current local fixture checks are indexed separately in [verification-index.md](verification-index.md).

### Second-stage delivery follow-up

Provider reported the second browser delivery as signed. The app timeline hash `d4e5438f7f203853df1c2299e80341b54a09b5767ab784a9167a47e83bcba0e0` was independently verified as SUCCESS for `submit_delivery`, from Provider to the expected escrow, with the second-stage delivery hash matching chain state. Its review deadline is `2026-12-28T08:34:10.000Z`. Client second-stage approval and Provider withdrawal remain manual. The signing dialog was not observed by the agent.

### Second-stage approval follow-up

Client reported signing final approval. Transaction `9e11bccc4c5ef6ad3eed2ed81bd46051a8b2fcdaa20d8386d4751824ae7eb248` was independently verified as SUCCESS for `approve`, from Client to the expected escrow. Both stages are Settled with reason Approved and the order is Completed. Provider still must sign the withdrawal; Completed is an allocation result, not proof of received tokens. The signing dialog was not observed by the agent. Detailed state and balances are recorded in `evidence/browser-normal.json`.

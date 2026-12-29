# Three-minute live demonstration

Use **Testnet** labels on screen throughout. Explain that DemoUSD is an unbacked test asset. The normal browser wallet run is recorded complete; the three exception wallet paths remain pending. Do not describe prerecorded script transactions or isolated fixture tests as live wallet clicks. See the current [verification index](verification-index.md) and [Chinese recording script](demo-script.zh-CN.md).

## Preparation

Run the API/frontend, enable DemoUSD in all three fresh Testnet wallets, fund the Client with test units, and prepare separate fast-mode orders. Keep the evidence index open. Have the Resolver wallet available. Use the pinned public commit from `evidence/demo-snapshots.json` as explicitly attributed example material. Never show secrets during wallet import or recording.

## 0:00–0:30 — the agreement

“AccordPay is for independent developers who already have a client. Agree on included work, exclusions, milestones and review deadlines before funds move.” Show the fixed scope and the Resolver's ability to split only the current stage and end the agreement. Show Testnet, DemoUSD and possible indefinite dispute lock.

## 0:30–1:10 — client funding

Client opens the confirmation route, downloads fixed terms, sees the recomputed parameter match, explicitly accepts the rules and signs full escrow funding. Show simulation → signature → submitted → chain success and open the **actual new** transaction. If confirmation is delayed, show pending and query it; do not pretend it succeeded.

## 1:10–1:50 — deliver, accept, withdraw

Provider submits a saved fixed-commit manifest. Client approves. Point out that “ready to withdraw” is allocated funds still in the contract. Provider signs a separate withdrawal, then show “received” and actual wallet asset delta. The next milestone already started at settlement, independent of withdrawal.

## 1:50–2:30 — an exception

Use a **separate pre-funded** order that has genuinely passed its on-chain review/delivery deadline, or a disputed order. Provider can sign timeout settlement, Client can sign an overdue refund allocation, or Resolver can split the current amount and refund every future stage. Open the real transaction and inspect ledger values. Explain the three-stage example: historical 10 preserved, current 4/6, future 10 refunded, final Provider 14 / Client 16.

## 2:30–3:00 — evidence and boundaries

Show the source repository files, deployment manifest and evidence table. Read the invariant and the final zero balances. State that settlement is user-triggered, this is Testnet only, and Resolver response is not guaranteed. If browser signing remains blocked, demonstrate the live public read views and explicitly label the four script paths as script-verified.

import { readFileSync, writeFileSync } from "node:fs";
import { server, read, addr, state } from "../../shared/chain.ts";
const m = JSON.parse(readFileSync("deployments/testnet.json", "utf8"));
const id = "CAFLM6QDSPR36ER3PQ7QGD6RRQFIBVZOTUN3MSEQIVL6A5RI6JTJDBIR";
const transactions = [
  [
    "deploy",
    "19c858602058b22b7fbc8a2ab25f20778f710699f2f1c798e6fb8db07314d1a6",
  ],
  ["fund", "eeecc9db8d18fc34ab955976eddead69588a18d59331b5760394f7f1448dfff8"],
  [
    "deliver_1",
    "946a37b9b09025ba6cff7659188efe86f3cb72c8af20b698f31b7cf6f602a2f5",
  ],
  [
    "approve_1",
    "1374f179bf24022743571e2146d27db047ab2a1345d43f6cccec159ad17ca910",
  ],
  [
    "deliver_2",
    "d6cab0cef3dd5f6882baf853b6ce6cdfe1d457426dc237344086ba5533f23c21",
  ],
  [
    "approve_2",
    "a5599fe180c1c63d84cd2d2bd7a79adf5b62e9ed643a49394360555bc4a1d34e",
  ],
  [
    "withdraw",
    "3f962684ca39e61e0165025d88a9fb9353145f84bb35f429be65d92e2d3bf465",
  ],
];
async function retry(fn: any) {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= 5) throw e;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}
const out: any = {
  checked_at: new Date().toISOString(),
  mode: "read-only",
  contract: id,
  transactions: [],
  observed_in_browser: {
    provider_before: "64",
    provider_after: "84",
    client_after: "9916",
    signatures: "user performed",
    source: "Chrome application and wallet UI",
  },
  checks: [],
};
const results = await Promise.all(
  transactions.map(async ([action, hash]) => {
    try {
      const r = await retry(() => server.getTransaction(hash));
      return { action, hash, status: r.status, ledger: r.ledger };
    } catch (e) {
      return { action, hash, status: "QUERY_ERROR", error: String(e) };
    }
  }),
);
out.transactions = results;
for (const [name, fn] of Object.entries({
  network: () => server.getNetwork(),
  order: () => read(id),
  escrow_balance: () => read(m.token, "balance", [addr(id)]),
  provider_balance: () => read(m.token, "balance", [addr(m.roles.provider)]),
  client_balance: () => read(m.token, "balance", [addr(m.roles.client)]),
})) {
  try {
    out[name] = await retry(fn);
  } catch (e) {
    out[name] = { error: String(e) };
  }
}
if (out.order?.deposited) {
  const o = out.order;
  out.checks = [
    {
      name: "seven receipts",
      ok: results.every((r) => r.status === "SUCCESS"),
    },
    { name: "Testnet", ok: out.network.passphrase === m.network },
    {
      name: "participants",
      ok:
        o.config.provider === m.roles.provider &&
        o.config.client === m.roles.client &&
        o.config.token === m.token,
    },
    { name: "Completed", ok: state(o.status) === "Completed" },
    {
      name: "final allocation",
      ok:
        o.deposited === "200000000" &&
        o.locked === "0" &&
        o.provider_pending === "0" &&
        o.client_pending === "0" &&
        o.provider_withdrawn === "200000000" &&
        o.client_withdrawn === "0",
    },
    {
      name: "actual token balances",
      ok:
        out.escrow_balance === "0" &&
        out.provider_balance === "840000000" &&
        out.client_balance === "99160000000",
    },
  ];
}
out.verified = out.checks.length === 6 && out.checks.every((c: any) => c.ok);
writeFileSync(
  "work/demo-video/final-verification.json",
  JSON.stringify(out, null, 2) + "\n",
);
console.log(
  JSON.stringify(
    { verified: out.verified, checks: out.checks, receipts: results },
    null,
    2,
  ),
);
process.exit(out.verified ? 0 : 1);

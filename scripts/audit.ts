import { readFileSync, writeFileSync } from "node:fs";
import { Contract, xdr } from "@stellar/stellar-sdk";
import { server, read, addr, state } from "../shared/chain.ts";
const e = JSON.parse(readFileSync("evidence/testnet.json", "utf8")),
  m = JSON.parse(readFileSync("deployments/testnet.json", "utf8"));
const out: any = {
  checked_at: new Date().toISOString(),
  network: await server.getNetwork(),
  latest: await server
    .getLatestLedger()
    .then((l) => ({ sequence: l.sequence, closeTime: l.closeTime })),
  transactions: [],
  orders: [],
};
for (const t of e.transactions) {
  const r = await server.getTransaction(t.hash);
  if (r.status !== "SUCCESS") throw Error(`${t.label}: ${r.status}`);
  out.transactions.push({
    hash: t.hash,
    status: r.status,
    ledger: r.ledger,
    label: t.label,
  });
}
for (const [name, p] of Object.entries(e.paths) as any) {
  const o = await read(p.contract);
  const final = p.checkpoints.at(-1).order;
  if (JSON.stringify(o) !== JSON.stringify(final))
    throw Error("Final order changed: " + name);
  if (
    BigInt(o.deposited) !==
    [
      "locked",
      "provider_pending",
      "client_pending",
      "provider_withdrawn",
      "client_withdrawn",
    ].reduce((sum, k) => sum + BigInt(o[k]), 0n)
  )
    throw Error("Invariant " + name);
  const balance = await read(m.token, "balance", [addr(p.contract)]);
  if (balance !== "0") throw Error("Escrow not empty " + name);
  const entries = await server.getLedgerEntries(
    new Contract(p.contract).getFootprint(),
  );
  out.orders.push({
    name,
    contract: p.contract,
    status: state(o.status),
    deposited: o.deposited,
    provider_withdrawn: o.provider_withdrawn,
    client_withdrawn: o.client_withdrawn,
    asset_balance: balance,
    instance_live_until: entries.entries[0]?.liveUntilLedgerSeq,
  });
}
const code = await server.getLedgerEntries(
  xdr.LedgerKey.contractCode(
    new xdr.LedgerKeyContractCode({ hash: Buffer.from(m.wasm_hash, "hex") }),
  ),
);
out.code_live_until = code.entries[0]?.liveUntilLedgerSeq;
out.wallet_balances = {
  provider: await read(m.token, "balance", [addr(m.roles.provider)]),
  client: await read(m.token, "balance", [addr(m.roles.client)]),
};
writeFileSync("evidence/audit.json", JSON.stringify(out, null, 2) + "\n");
console.log(JSON.stringify(out, null, 2));

import { readFileSync } from "node:fs";
import { Store } from "../server/store.ts";
import { digest } from "../shared/snapshot.ts";
const store = new Store(process.env.DB_PATH || "work/accordpay.sqlite"),
  snapshots = JSON.parse(readFileSync("evidence/demo-snapshots.json", "utf8")),
  ev = JSON.parse(readFileSync("evidence/testnet.json", "utf8"));
for (const { hash, body } of snapshots) {
  if ((await digest(body)) !== hash) throw Error("Evidence snapshot tampered");
  await store.save(body, body.kind === "terms" ? body.provider : body.author);
}
for (const p of Object.values(ev.paths) as any) {
  const o = p.checkpoints.at(-1).order,
    t = store.raw(o.config.terms_hash);
  store.register(p.contract, t, o.config.terms_hash);
  store.link(p.contract, o.config.terms_hash, p.deploy_tx, "terms", "0");
  for (const tx of p.transactions)
    store.link(
      p.contract,
      o.config.terms_hash,
      tx.hash,
      tx.method,
      String(o.current),
    );
}
console.log(
  "Imported public demo materials and order index. Chain state is always read live.",
);

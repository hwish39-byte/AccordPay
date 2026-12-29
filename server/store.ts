import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { mkdirSync, chmodSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { canonical, digest, type Snapshot } from "../shared/snapshot.ts";
export class Store {
  db: DatabaseSync;
  constructor(file = "work/accordpay.sqlite") {
    mkdirSync("work", { recursive: true });
    this.db = new DatabaseSync(file);
    if (file !== ":memory:") chmodSync(file, 0o600);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS challenges(nonce TEXT PRIMARY KEY,address TEXT NOT NULL,message TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,address TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS snapshots(hash TEXT PRIMARY KEY,body TEXT NOT NULL,owner TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,terms TEXT NOT NULL,provider TEXT NOT NULL,client TEXT NOT NULL,resolver TEXT NOT NULL,title TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS links(order_id TEXT NOT NULL,hash TEXT NOT NULL,tx TEXT NOT NULL,kind TEXT NOT NULL,stage TEXT NOT NULL,UNIQUE(order_id,hash,tx));`);
    // One timeline entry per confirmed transaction. Keep material associations
    // when consolidating old /sync + /record duplicates. Existing records stay readable.
    this.db.exec(`BEGIN;
      DELETE FROM links WHERE rowid IN (SELECT rowid FROM (
        SELECT rowid, ROW_NUMBER() OVER (PARTITION BY order_id,tx ORDER BY
          CASE WHEN hash=(SELECT terms FROM orders WHERE id=order_id) THEN 1 ELSE 0 END,rowid) AS n FROM links
      ) WHERE n>1);
      CREATE UNIQUE INDEX IF NOT EXISTS links_transaction ON links(order_id,tx);
      COMMIT;`);
  }
  challenge(address: string) {
    Keypair.fromPublicKey(address);
    const nonce = randomBytes(32).toString("hex"),
      expires = Date.now() + 300000;
    const message = `AccordPay wallet login\nOrigin: ${process.env.APP_ORIGIN || "http://127.0.0.1:5173"}\nNetwork: Test SDF Network ; September 2015\nAddress: ${address}\nNonce: ${nonce}\nExpires: ${new Date(expires).toISOString()}`;
    this.db
      .prepare("INSERT INTO challenges VALUES(?,?,?,?)")
      .run(nonce, address, message, expires);
    return { nonce, message, expires };
  }
  login(nonce: string, signature: string) {
    const c = this.db
      .prepare("SELECT * FROM challenges WHERE nonce=?")
      .get(nonce) as any;
    if (!c || c.expires < Date.now())
      throw Error("Challenge expired or consumed");
    const sig = Buffer.from(signature, "base64");
    if (!Keypair.fromPublicKey(c.address).verifyMessage(c.message, sig))
      throw Error("Invalid wallet signature");
    this.db.prepare("DELETE FROM challenges WHERE nonce=?").run(nonce);
    const token = randomBytes(32).toString("hex");
    this.db
      .prepare("INSERT INTO sessions VALUES(?,?,?)")
      .run(token, c.address, Date.now() + 3600000);
    return { token, address: c.address };
  }
  logout(token: string) {
    this.db.prepare("DELETE FROM sessions WHERE token=?").run(token);
  }
  session(token: string) {
    const s = this.db
      .prepare("SELECT * FROM sessions WHERE token=?")
      .get(token) as any;
    if (!s || s.expires < Date.now()) throw Error("Wallet login required");
    return s.address as string;
  }
  async save(s: Snapshot, owner: string) {
    const body = canonical(s),
      hash = await digest(s);
    this.db
      .prepare("INSERT OR IGNORE INTO snapshots VALUES(?,?,?,?)")
      .run(hash, body, owner, Date.now());
    return hash;
  }
  raw(hash: string) {
    const row = this.db
      .prepare("SELECT body FROM snapshots WHERE hash=?")
      .get(hash) as any;
    if (!row) throw Error("Snapshot unavailable");
    return JSON.parse(row.body);
  }
  order(id: string) {
    return this.db.prepare("SELECT * FROM orders WHERE id=?").get(id) as any;
  }
  register(id: string, t: any, hash: string) {
    this.db
      .prepare("INSERT OR IGNORE INTO orders VALUES(?,?,?,?,?,?)")
      .run(id, hash, t.provider, t.client, t.resolver, t.title);
  }
  allowed(id: string, address: string) {
    const o = this.order(id);
    return o && [o.provider, o.client, o.resolver].includes(address);
  }
  accessible(hash: string, address: string) {
    const row = this.db
      .prepare("SELECT owner FROM snapshots WHERE hash=?")
      .get(hash) as any;
    if (row?.owner === address) return true;
    const s = this.raw(hash);
    if (s.kind === "terms")
      return [s.provider, s.client, s.resolver].includes(address);
    return !!this.allowed(s.order, address);
  }
  list(address: string) {
    return this.db
      .prepare(
        "SELECT * FROM orders WHERE provider=? OR client=? OR resolver=?",
      )
      .all(address, address, address);
  }
  links(id: string) {
    return this.db
      .prepare("SELECT * FROM links WHERE order_id=? ORDER BY rowid")
      .all(id);
  }
  link(id: string, hash: string, tx: string, kind: string, stage: string) {
    const normalized =
      (
        {
          terms: "deploy",
          delivery: "submit_delivery",
          dispute: "raise_dispute",
          decision: "resolve_dispute",
        } as Record<string, string>
      )[kind] || kind;
    const existing = this.db
      .prepare("SELECT * FROM links WHERE order_id=? AND tx=?")
      .get(id, tx) as any;
    const terms = this.order(id)?.terms;
    // /record must not overwrite a previously verified material association.
    const selectedHash = existing && hash === terms ? existing.hash : hash;
    const selectedStage =
      stage === "unknown" && existing?.stage !== "unknown"
        ? existing?.stage || "unknown"
        : stage;
    this.db
      .prepare(
        "INSERT INTO links VALUES(?,?,?,?,?) ON CONFLICT(order_id,tx) DO UPDATE SET hash=excluded.hash,kind=excluded.kind,stage=excluded.stage",
      )
      .run(id, selectedHash, tx, normalized, selectedStage);
  }
}

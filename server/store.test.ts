import { test } from "node:test";
import assert from "node:assert/strict";
import { Keypair } from "@stellar/stellar-sdk";
import { Store } from "./store.ts";
test("logout revokes only the presented session and is idempotent", () => {
  const s = new Store(":memory:"),
    k = Keypair.random();
  const signIn = () => {
    const c = s.challenge(k.publicKey());
    return s.login(
      c.nonce,
      Buffer.from(k.signMessage(c.message)).toString("base64"),
    ).token;
  };
  const first = signIn(),
    second = signIn();
  s.logout(first);
  assert.throws(() => s.session(first), /login required/);
  assert.equal(s.session(second), k.publicKey());
  s.logout(first);
  s.logout("");
  assert.equal(s.session(second), k.publicKey());
  s.db.close();
});
test("one-use expiring wallet challenge, address binding and session", () => {
  const s = new Store(":memory:"),
    k = Keypair.random(),
    other = Keypair.random();
  const c = s.challenge(k.publicKey());
  assert.throws(() =>
    s.login(
      c.nonce,
      Buffer.from(other.signMessage(c.message)).toString("base64"),
    ),
  );
  const r = s.login(
    c.nonce,
    Buffer.from(k.signMessage(c.message)).toString("base64"),
  );
  assert.equal(s.session(r.token), k.publicKey());
  assert.throws(() =>
    s.login(c.nonce, Buffer.from(k.signMessage(c.message)).toString("base64")),
  );
  const exp = s.challenge(k.publicKey());
  s.db.prepare("UPDATE challenges SET expires=0").run();
  assert.throws(() => s.login(exp.nonce, "AA=="));
});
test("immutable snapshots and private access", async () => {
  const s = new Store(":memory:");
  const m: any = {
    kind: "delivery",
    schema_version: "1",
    order: "Ctest",
    stage: "0",
    author: "owner",
    description: "private",
    links: ["https://example.com"],
    commit: "abc",
  };
  const h = await s.save(m, "owner");
  assert.equal(s.accessible(h, "stranger"), false);
  assert.equal(s.accessible(h, "owner"), true);
  m.description = "changed";
  const h2 = await s.save(m, "owner");
  assert.notEqual(h, h2);
  assert.equal(s.raw(h).description, "private");
});
test("order index keeps distinct participants and idempotent associations", () => {
  const s = new Store(":memory:");
  const terms = { provider: "p", client: "c", resolver: "r", title: "Demo" };
  s.register("order", terms, "hash");
  s.register("order", terms, "hash");
  assert.equal(s.list("p").length, 1);
  assert.equal(s.list("c").length, 1);
  assert.equal(s.list("r").length, 1);
  assert.equal(s.list("stranger").length, 0);
  assert.equal(s.allowed("order", "stranger"), false);
  s.link("order", "hash", "tx", "terms", "0");
  s.link("order", "hash", "tx", "terms", "0");
  assert.equal(s.links("order").length, 1);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DraftRepository,
  blankDraft,
  draftKey,
  validateDraftStep,
} from "./project-drafts.ts";
import { projectTemplates } from "./project-templates.ts";
import { draftTerms } from "./project-terms.ts";
import { validPending } from "../web/src/lib/recovery.ts";
import { resolveRoute } from "../web/src/routes.ts";
const config = JSON.parse(
  readFileSync(new URL("../deployments/testnet.json", import.meta.url), "utf8"),
);
const { provider, client, resolver } = config.roles;
function setup() {
  const values = new Map<string, string>();
  const store = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
  return { values, store, repo: new DraftRepository(() => store) };
}
function complete() {
  const d = structuredClone(projectTemplates.find((t) => t.id === "api")!.data);
  d.client = client;
  d.stages.forEach((s, i) => (s.amount = i ? "10.0000001" : "20"));
  return d;
}
test("project drafts persist multiple projects and isolate fixed wallet identities", () => {
  const { repo } = setup();
  repo.create(provider, blankDraft(), 1, "a");
  repo.create(provider, complete(), 2, "b");
  repo.create(client, blankDraft(), 1, "c");
  repo.create("local", blankDraft(), 1, "d");
  assert.deepEqual(
    repo.read(provider).drafts.map((d) => d.id),
    ["a", "b"],
  );
  assert.deepEqual(
    repo.read(client).drafts.map((d) => d.id),
    ["c"],
  );
  assert.deepEqual(
    repo.read("local").drafts.map((d) => d.id),
    ["d"],
  );
});
test("draft stale-tab writes, deleted records and malformed storage never silently replace source", () => {
  const { repo, values } = setup();
  const d = repo.create(provider, blankDraft(), 1, "a"),
    old = repo.read(provider);
  repo.save({ ...d, data: { ...d.data, title: "Other tab" } }, old.raw);
  assert.throws(
    () => repo.save({ ...d, data: { ...d.data, title: "Stale" } }, old.raw),
    /another tab/,
  );
  assert.equal(repo.read(provider).drafts[0].data.title, "Other tab");
  repo.remove(provider, d.id);
  assert.throws(
    () => repo.save(d, repo.read(provider).raw),
    /no longer exists/,
  );
  values.set(draftKey(provider), "{broken");
  assert.throws(() => repo.create(provider, blankDraft()));
  assert.equal(values.get(draftKey(provider)), "{broken");
});
test("storage failures leave transaction recovery keys and original drafts untouched", () => {
  const { repo, values, store } = setup();
  repo.create(provider, blankDraft(), 1, "a");
  values.set("accord.recovery", "retained");
  const before = values.get(draftKey(provider));
  const denied = new DraftRepository(() => ({
    ...store,
    setItem: () => {
      throw Error("Quota exceeded");
    },
  }));
  assert.throws(() => denied.create(provider, blankDraft()), /Quota/);
  assert.equal(values.get(draftKey(provider)), before);
  assert.equal(values.get("accord.recovery"), "retained");
});
test("legacy draft import and explicit local adoption create separate copies without deleting originals", () => {
  const { repo, values } = setup();
  const source = complete();
  values.set("accord.draft", JSON.stringify(source));
  const imported = repo.importLegacy("local");
  const adopted = repo.create(provider, imported.data, imported.step);
  assert.notEqual(imported.id, adopted.id);
  assert.equal(repo.read("local").drafts.length, 1);
  assert.equal(repo.read(provider).drafts.length, 1);
  assert.equal(values.get("accord.draft"), JSON.stringify(source));
});
test("publication locks drafts, retains unknown receipts and only releases the matching attempt", () => {
  const { repo } = setup();
  const d = repo.create(provider, complete(), 4, "a"),
    hash = "a".repeat(64);
  repo.begin(provider, d.id, hash, repo.read(provider).raw);
  assert.throws(() => repo.save(d, repo.read(provider).raw), /locked/);
  assert.throws(() => repo.remove(provider, d.id), /original publication/);
  repo.publication(provider, d.id, "b".repeat(64), null);
  assert.equal(repo.read(provider).drafts[0].publication?.state, "publishing");
  repo.publication(provider, d.id, hash, { tx: "c".repeat(64) });
  assert.equal(repo.read(provider).drafts[0].publication?.tx, "c".repeat(64));
  repo.publication(provider, d.id, hash, null);
  assert.equal(repo.read(provider).drafts[0].publication, undefined);
});
test("confirmed publication retains project link and cannot be unlocked by a late failure", () => {
  const { repo } = setup();
  const d = repo.create(provider, complete(), 4, "a"),
    hash = "a".repeat(64),
    contract = "C" + "A".repeat(55);
  repo.begin(provider, d.id, hash, repo.read(provider).raw);
  repo.publication(provider, d.id, hash, { contract, tx: "b".repeat(64) });
  repo.publication(provider, d.id, hash, null);
  assert.equal(repo.read(provider).drafts[0].publication?.contract, contract);
  assert.equal(repo.read(provider).drafts[0].publication?.state, "published");
});
test("templates have valid structure, independent copies and require user-set positive prices", () => {
  for (const template of projectTemplates) {
    assert.ok(template.data.stages.length <= 3);
    assert.equal(template.data.client, "");
    assert.equal(template.data.fast, false);
    assert.throws(() => validateDraftStep(template.data, 2));
  }
  const copy = structuredClone(projectTemplates[1].data);
  copy.stages[0].name = "Changed";
  assert.notEqual(projectTemplates[1].data.stages[0].name, "Changed");
});
test("final terms preserve full escrow, exact amounts, fixed roles and both time modes", () => {
  const d = complete(),
    t = draftTerms(d, provider, config, 1000);
  assert.equal(t.provider, provider);
  assert.equal(t.client, client);
  assert.equal(t.resolver, resolver);
  assert.equal(t.token, config.token);
  assert.equal(t.stages[1].amount, "100000001");
  assert.equal(t.offer_expires_at, String(1000 + 48 * 3600));
  assert.equal(t.review_duration, "259200");
  assert.equal(t.grace_duration, "86400");
  const fast = draftTerms({ ...d, fast: true }, provider, config, 1000);
  assert.equal(fast.review_duration, "60");
  assert.equal(fast.grace_duration, "30");
  assert.ok(fast.stages.every((s) => s.delivery_duration === "120"));
  assert.equal(d.stages[1].amount, "10.0000001");
});
test("final terms reject missing/duplicate roles, fractional seconds, overflow and invalid time ranges", () => {
  const d = complete();
  for (const change of [
    { client: "" },
    { client: provider },
    { offer: "0" },
    { offer: "49" },
    { offer: "0.00001" },
    { review: "23" },
    { review: "169" },
    { stages: [{ ...d.stages[0], amount: "0" }] },
    { stages: [{ ...d.stages[0], duration: "31" }] },
  ])
    assert.throws(() => draftTerms({ ...d, ...change }, provider, config));
});
test("publication metadata is optional, deploy-only and keeps older transaction journals valid", () => {
  const p = {
    hash: "a".repeat(64),
    address: provider,
    snapshot: "b".repeat(64),
    method: "deploy",
    expires: 1000,
  };
  assert.ok(validPending(p));
  assert.ok(validPending({ ...p, draftId: "draft-a" }));
  assert.equal(validPending({ ...p, draftId: "../bad" }), false);
  assert.equal(
    validPending({
      ...p,
      method: "fund",
      id: "C" + "A".repeat(55),
      draftId: "draft-a",
    }),
    false,
  );
  assert.equal(resolveRoute("/app/drafts/draft-a").kind, "draft");
  assert.equal(resolveRoute("/app/templates").kind, "templates");
  assert.equal(resolveRoute("/app/projects/C123/share").kind, "share");
});

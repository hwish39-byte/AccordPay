import test from "node:test";
import assert from "node:assert/strict";
import {
  RecoveryJournal,
  synchronizeJob,
  type Pending,
} from "../web/src/lib/recovery.ts";
import { NETWORK } from "./network.ts";
const pending: Pending = {
  hash: "a".repeat(64),
  address: "G" + "A".repeat(55),
  id: "C" + "A".repeat(55),
  snapshot: "b".repeat(64),
  method: "submit_delivery",
  expires: 1800000000000,
};
function storage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}
test("legacy pending migrates atomically; malformed records stay quarantined without permitting funds", () => {
  const s = storage();
  s.setItem("accord.pending", JSON.stringify(pending));
  const j = new RecoveryJournal(() => s);
  assert.deepEqual(j.state.pending, pending);
  assert.equal(s.getItem("accord.pending"), null);
  assert.deepEqual(new RecoveryJournal(() => s).state.pending, pending);
  for (const raw of [
    "{bad",
    JSON.stringify({ ...pending, expires: "tomorrow" }),
    JSON.stringify({ version: 99 }),
  ]) {
    const broken = storage();
    broken.setItem("accord.pending", raw);
    const q = new RecoveryJournal(() => broken);
    assert.ok(q.state.issue);
    assert.equal(q.state.raw, raw);
    assert.equal(broken.getItem("accord.pending"), raw);
    assert.throws(() => q.assertWritable());
    assert.throws(() =>
      q.restore(
        JSON.stringify({
          version: 1,
          network: NETWORK,
          pending: null,
          jobs: [],
        }),
      ),
    );
    q.restore(JSON.stringify(pending));
    assert.equal(broken.getItem("accord.recovery.quarantine"), raw);
    assert.equal(q.state.pending?.hash, pending.hash);
  }
});
test("storage read/write/delete failure blocks funds and never submits or silently discards pending", () => {
  const s = storage();
  let j = new RecoveryJournal(() => {
    throw Error("denied");
  });
  assert.ok(j.state.issue);
  j = new RecoveryJournal(() => ({
    ...s,
    setItem() {
      throw Error("quota");
    },
  }));
  assert.throws(() => j.setPending(pending), /quota/);
  assert.equal(j.state.pending?.hash, pending.hash);
  assert.ok(j.state.issue);
  s.setItem("accord.pending", JSON.stringify(pending));
  const d = new RecoveryJournal(() => ({
    ...s,
    removeItem() {
      throw Error("delete denied");
    },
  }));
  assert.ok(d.state.issue);
  assert.equal(d.state.pending?.hash, pending.hash);
});
test("SUCCESS persists a repair task before releasing pending; failed sync survives reload and login change", async () => {
  const s = storage(),
    j = new RecoveryJournal(() => s);
  j.setPending(pending);
  j.confirmed(pending, pending.id);
  assert.equal(j.state.pending, null);
  assert.equal(j.state.jobs.length, 1);
  const calls: string[] = [];
  await assert.rejects(
    synchronizeJob(j, j.state.jobs[0], pending.address, async (path) => {
      calls.push(path);
      if (path === "/sync") throw Error("API down");
    }),
    /API down/,
  );
  const restored = new RecoveryJournal(() => s);
  assert.equal(restored.state.jobs[0].error, "API down");
  await assert.rejects(
    synchronizeJob(restored, restored.state.jobs[0], "", async () => {
      throw Error("must not request");
    }),
    /log in/,
  );
  assert.equal(restored.state.jobs.length, 1);
  await synchronizeJob(
    restored,
    restored.state.jobs[0],
    pending.address,
    async (path) => {
      calls.push(path);
    },
  );
  assert.equal(new RecoveryJournal(() => s).state.jobs.length, 0);
  assert.ok(
    calls.every((path) => ["/recover", "/sync", "/record"].includes(path)),
  );
});
test("partial association retries only unfinished work; history errors retain tasks and independent pending is allowed", async () => {
  const s = storage(),
    j = new RecoveryJournal(() => s);
  j.setPending(pending);
  j.confirmed(pending, pending.id);
  await assert.rejects(
    synchronizeJob(j, j.state.jobs[0], pending.address, async (path) => {
      if (path === "/record") throw Error("Receipt outside retention");
    }),
    /retention/,
  );
  assert.equal(j.state.jobs[0].syncDone, true);
  j.setPending({ ...pending, hash: "c".repeat(64) });
  const paths: string[] = [];
  await synchronizeJob(j, j.state.jobs[0], pending.address, async (path) => {
    paths.push(path);
  });
  assert.deepEqual(paths, ["/recover", "/record"]);
  assert.equal(j.state.pending?.hash, "c".repeat(64));
  assert.equal(j.state.jobs.length, 0);
});
test("unknown journal versions remain untouched; write failure during confirmation preserves a recoverable identity", () => {
  const s = storage();
  const raw = JSON.stringify({ version: 7, pending });
  s.setItem("accord.recovery", raw);
  const q = new RecoveryJournal(() => s);
  assert.ok(q.state.issue);
  assert.equal(s.getItem("accord.recovery"), raw);
  s.removeItem("accord.recovery");
  let fail = false;
  const j = new RecoveryJournal(() => ({
    ...s,
    setItem(k, v) {
      if (fail) throw Error("disk full");
      s.setItem(k, v);
    },
  }));
  j.setPending(pending);
  fail = true;
  assert.throws(() => j.confirmed(pending, pending.id), /disk full/);
  assert.ok(j.state.issue);
  assert.equal(j.state.jobs[0].hash, pending.hash);
  assert.equal(new RecoveryJournal(() => s).state.pending?.hash, pending.hash);
});

test("a concurrent tab cannot overwrite a journal, and disappearing storage cannot clear an unknown transaction", () => {
  const s = storage();
  const a = new RecoveryJournal(() => s),
    b = new RecoveryJournal(() => s);
  a.setPending(pending);
  assert.throws(
    () => b.setPending({ ...pending, hash: "c".repeat(64) }),
    /another tab/,
  );
  b.reload();
  assert.equal(b.state.pending?.hash, pending.hash);
  s.removeItem("accord.recovery");
  a.reload();
  assert.ok(a.state.issue);
  assert.equal(a.state.pending?.hash, pending.hash);
});

test("late duplicate confirmation or failure cannot clear a newer pending transaction", () => {
  const s = storage(),
    j = new RecoveryJournal(() => s);
  j.setPending(pending);
  j.confirmed(pending, pending.id);
  const newer = { ...pending, hash: "d".repeat(64) };
  j.setPending(newer);
  j.confirmed(pending, pending.id);
  j.clearPending(pending.hash);
  assert.equal(j.state.pending?.hash, newer.hash);
  assert.equal(new RecoveryJournal(() => s).state.pending?.hash, newer.hash);
});

test("a disappeared known SUCCESS-only queue can restore its exact export without inventing a pending transaction", () => {
  const s = storage(),
    j = new RecoveryJournal(() => s);
  j.setPending(pending);
  j.confirmed(pending, pending.id);
  s.removeItem("accord.recovery");
  j.reload();
  assert.ok(j.state.issue);
  j.restore(j.state.raw!);
  assert.equal(j.state.issue, "");
  assert.equal(j.state.pending, null);
  assert.equal(new RecoveryJournal(() => s).state.jobs[0].hash, pending.hash);
});

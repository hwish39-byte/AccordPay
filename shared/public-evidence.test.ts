import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { selectPublicEvidence } from "./public-evidence.ts";
import { fundsModel } from "./funds.ts";
const load = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const script = load("evidence/testnet.json"),
  browser = load("evidence/browser-normal.json"),
  verification = load("evidence/browser-verification.json");
test("public evidence maps every checkpoint to its receipt, source and execution level", () => {
  const paths = selectPublicEvidence(script, browser, verification);
  assert.equal(paths.length, 5);
  assert.deepEqual(
    paths.map((p) => p.browser),
    [false, false, false, false, true],
  );
  assert.equal(verification.four_browser_operated_funds_paths, false);
  assert.deepEqual(
    paths.map((p) => [
      p.checkpoints.at(-1)!.funds.provider_withdrawn,
      p.checkpoints.at(-1)!.funds.client_withdrawn,
    ]),
    [
      ["200000000", "0"],
      ["100000000", "0"],
      ["0", "100000000"],
      ["140000000", "160000000"],
      ["200000000", "0"],
    ],
  );
  for (const p of paths) {
    assert.equal(p.complete, true);
    p.checkpoints.forEach((c, i) => {
      fundsModel(c.funds, p.checkpoints[i - 1]?.funds);
      assert.match(c.tx!, /^[0-9a-f]{64}$/);
      if (!p.browser) {
        assert.equal(
          c.tx,
          i === 0
            ? script.paths[p.id].deploy_tx
            : script.paths[p.id].transactions[i - 1].hash,
        );
        assert.equal(c.at, script.paths[p.id].checkpoints[i].at);
      } else if (i > 0) assert.equal(c.tx, browser.checkpoints[i].tx_hash);
      assert.equal("config" in c, false);
    });
  }
  assert.deepEqual(load("web/src/data/public-evidence.json").paths, paths);
  const bad = structuredClone(script);
  bad.paths.normal.transactions[0].method = "withdraw";
  assert.throws(
    () => selectPublicEvidence(bad, browser, verification),
    /mismatch/,
  );
});

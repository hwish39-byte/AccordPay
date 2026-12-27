import { test } from "node:test";
import assert from "node:assert/strict";
import { availableXlm, requireAvailableFee } from "./fees.ts";
test("XLM fee preflight preserves reserve, sponsorship and selling liabilities", () => {
  const a = availableXlm(30000000n, 5000000n, 3, 0, 0, 1000000n);
  assert.equal(a, 4000000n);
  requireAvailableFee(a, 4000000n);
  assert.throws(() => requireAvailableFee(a, 4000001n));
  assert.equal(availableXlm(0n, 5000000n, 0, 2, 0, 0n), 0n);
  assert.throws(() => requireAvailableFee(0n, 1n));
  assert.equal(availableXlm(30000000n, 5000000n, 0, 0, 1, 0n), 15000000n);
});

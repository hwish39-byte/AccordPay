import test from "node:test";
import assert from "node:assert/strict";
import { fundsModel, signedAmount, type Funds } from "./funds.ts";
const zero: Funds = {
  deposited: "0",
  locked: "0",
  provider_pending: "0",
  client_pending: "0",
  provider_withdrawn: "0",
  client_withdrawn: "0",
};
test("funds: unpaid, split pending, terminal pending and full withdrawal conserve integer units", () => {
  assert.equal(
    fundsModel(zero).entries.every((e) => e.percent === 0),
    true,
  );
  const funded = { ...zero, deposited: "300000000", locked: "300000000" };
  const split = {
    ...funded,
    locked: "0",
    provider_pending: "140000000",
    client_pending: "160000000",
  };
  const m = fundsModel(split, funded);
  assert.deepEqual(
    m.entries.map((e) => e.delta),
    [-300000000n, 140000000n, 160000000n, 0n, 0n],
  );
  const closed = {
    ...zero,
    deposited: "300000000",
    provider_withdrawn: "140000000",
    client_withdrawn: "160000000",
  };
  assert.equal(fundsModel(closed, split).entries[3].delta, 140000000n);
  assert.equal(signedAmount(-1n), "−0.0000001");
  assert.throws(() => fundsModel({ ...zero, deposited: "1" }));
  assert.throws(() => fundsModel({ ...zero, locked: "-1" }));
  const huge = "900719925474099312345";
  assert.equal(
    fundsModel({ ...zero, deposited: huge, locked: huge }).deposited,
    BigInt(huge),
  );
});

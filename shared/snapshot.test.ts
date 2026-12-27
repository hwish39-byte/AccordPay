import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { canonical, digest, integer, units, matchTerms } from "./snapshot.ts";
test("canonical cross-runtime fixture, normalization and integer precision", async () => {
  const input = {
    z: "e\u0301\r\nx",
    a: ["1700000000", "100000000000000000000000000", true],
  };
  const encoded =
    '{"a":["1700000000","100000000000000000000000000",true],"z":"é\\nx"}';
  assert.equal(canonical(input), encoded);
  assert.equal(
    await digest(input),
    createHash("sha256").update(encoded).digest("hex"),
  );
  assert.throws(() => canonical({ a: 1 }));
  assert.throws(() => integer("01"));
  assert.throws(() => integer((1n << 127n).toString()));
  assert.equal(units("12.0000001"), "120000001");
});

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  aggregateFiles,
  checkManifest,
  deliveryFiles,
  fileMap,
  sourceInputs,
} from "./delivery.ts";
function fixture(fn: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), "accordpay-delivery-fixture-"));
  try {
    fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
function put(root: string, name: string, value: string) {
  mkdirSync(join(root, name, ".."), { recursive: true });
  writeFileSync(join(root, name), value);
}
test("delivery hashes exact bytes, excludes self/private files/caches and preserves historical inputs", () =>
  fixture((root) => {
    for (const [name, value] of Object.entries({
      "README.md": "current",
      "server/main.ts": "source",
      "evidence/source-manifest.json": "historical",
      "deliverables/manifest.json": "self",
      "deliverables/logs/test.txt": "test result",
      ".env": "PRIVATE",
      "web/.env.local": "PRIVATE",
      "web/local-keys.json": "PRIVATE",
      "web/node_modules/a.js": "cache",
    }))
      put(root, name, value);
    const names = deliveryFiles(root);
    assert.deepEqual(names, [
      "README.md",
      "deliverables/logs/test.txt",
      "evidence/source-manifest.json",
      "server/main.ts",
    ]);
    const files = fileMap(root),
      m = { version: 2, files, aggregate: aggregateFiles(files) };
    assert.deepEqual(checkManifest(root, m), []);
    assert.equal(
      aggregateFiles(files),
      aggregateFiles(Object.fromEntries(Object.entries(files).reverse())),
    );
  }));
test("delivery checker detects edits, deletions, additions, aggregate tampering and unsafe manifest paths", () =>
  fixture((root) => {
    put(root, "README.md", "old");
    put(root, "server/main.ts", "source");
    const files = fileMap(root),
      m = { version: 2, files, aggregate: aggregateFiles(files) };
    put(root, "README.md", "new");
    rmSync(join(root, "server/main.ts"));
    put(root, "shared/new.ts", "added");
    assert.deepEqual(checkManifest(root, m), [
      "Changed: README.md",
      "Missing or excluded: server/main.ts",
      "Unlisted: shared/new.ts",
    ]);
    assert.ok(
      checkManifest(root, { ...m, aggregate: "bad" }).includes(
        "Aggregate mismatch",
      ),
    );
    assert.throws(
      () =>
        checkManifest(root, {
          ...m,
          files: { "../outside": { sha256: "", bytes: 0 } },
        }),
      /Unsafe/,
    );
  }));
test("source provenance includes new implementation/tests/config but document-only edits do not claim code re-execution", () =>
  fixture((root) => {
    put(root, "server/main.ts", "source");
    put(root, "docs/current.md", "notes");
    put(root, "package.json", "{}");
    const before = sourceInputs(root).aggregate;
    put(root, "docs/current.md", "new notes");
    assert.equal(sourceInputs(root).aggregate, before);
    put(root, "shared/new.test.ts", "test");
    assert.notEqual(sourceInputs(root).aggregate, before);
  }));

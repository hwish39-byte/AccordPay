import test from "node:test";
import assert from "node:assert/strict";
import type { OutputBundle } from "rollup";
import { clientBundleBoundary } from "../scripts/client-bundle.ts";

test("public bundle guard allows deferred SDK but rejects static transitive SDK and wallet dependencies", async () => {
  const plugin = clientBundleBoundary();
  const hook = plugin.generateBundle;
  assert.ok(hook && typeof hook === "object");
  const handler = hook.handler;
  const emitted: { source: string }[] = [];
  const context = {
    error(message: string): never {
      throw Error(message);
    },
    emitFile(asset: { source: string }) {
      emitted.push(asset);
    },
  };
  const chunk = (
    name: string,
    modules: string[],
    imports: string[] = [],
    isEntry = false,
  ) => ({
    type: "chunk",
    name,
    fileName: name + ".js",
    code: "export {};",
    isEntry,
    imports,
    dynamicImports: isEntry ? ["sdk.js"] : [],
    modules: Object.fromEntries(modules.map((id) => [id, {}])),
  });
  const bundle = {
    "main.js": chunk(
      "main",
      ["/project/web/src/main.tsx"],
      ["public.js"],
      true,
    ),
    "public.js": chunk("public", ["/project/shared/amounts.ts"]),
    "sdk.js": chunk("sdk", [
      "/project/node_modules/@stellar/stellar-sdk/lib/esm/index.js",
    ]),
  } as unknown as OutputBundle;
  await handler.call(context as never, {} as never, bundle, false);
  const report = JSON.parse(emitted[0].source);
  assert.deepEqual(
    report.staticGraphs[0].files.map((f: { file: string }) => f.file),
    ["main.js", "public.js"],
  );
  const dependency = bundle["public.js"];
  assert.equal(dependency.type, "chunk");
  if (dependency.type === "chunk") dependency.imports = ["sdk.js"];
  await assert.rejects(
    async () => handler.call(context as never, {} as never, bundle, false),
    /Stellar dependency entered/,
  );
  const sdk = bundle["sdk.js"];
  assert.equal(sdk.type, "chunk");
  if (sdk.type === "chunk")
    sdk.modules = {
      "/project/node_modules/@stellar/freighter-api/lib/index.js":
        Object.values(sdk.modules)[0],
    };
  await assert.rejects(
    async () => handler.call(context as never, {} as never, bundle, false),
    /Stellar dependency entered/,
  );
});

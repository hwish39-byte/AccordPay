import test from "node:test";
import assert from "node:assert/strict";
import { api, setSession, endSession } from "../web/src/lib/api.ts";
import { validateConfig } from "../web/src/lib/config.ts";
import { readFileSync } from "node:fs";

test("lazy route API calls share the login session and retain request/error behavior", async (t) => {
  const requests: { path: unknown; options: RequestInit }[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (path: unknown, options: RequestInit) => {
      requests.push({ path, options });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  );
  try {
    setSession("unit-test-session");
    await api("/orders");
    await api("/prepare", { method: "fund", accepted: true });
    assert.equal(requests[0].path, "/api/orders");
    assert.equal(requests[0].options.method, "GET");
    assert.equal(
      (requests[0].options.headers as Record<string, string>).Authorization,
      "Bearer unit-test-session",
    );
    assert.equal(requests[1].options.method, "POST");
    assert.equal(
      requests[1].options.body,
      JSON.stringify({ method: "fund", accepted: true }),
    );
    setSession("");
    await api("/config");
    assert.equal("Authorization" in requests[2].options.headers!, false);
    t.mock.method(
      globalThis,
      "fetch",
      async () =>
        new Response(JSON.stringify({ error: "Wallet login required" }), {
          status: 400,
        }),
    );
    await assert.rejects(api("/orders"), /Wallet login required/);
    t.mock.method(
      globalThis,
      "fetch",
      async () => new Response("Service unavailable", { status: 502 }),
    );
    await assert.rejects(
      api("/orders"),
      /Known orders can still be read from Testnet/,
    );
  } finally {
    setSession("");
  }
});

test("API cancellation, timeout, network errors and stale wallet responses are explicit and never retried", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", (_path: unknown, options: RequestInit) => {
    calls++;
    return new Promise((_resolve, reject) => {
      const abort = () => reject(new DOMException("Aborted", "AbortError"));
      if (options.signal?.aborted) abort();
      else options.signal?.addEventListener("abort", abort, { once: true });
    });
  });
  await assert.rejects(
    api("/config", undefined, { timeoutMs: 10 }),
    /timed out/,
  );
  const controller = new AbortController();
  const request = api("/orders", undefined, { signal: controller.signal });
  controller.abort();
  await assert.rejects(request, /cancelled/);
  assert.equal(calls, 2);
  t.mock.method(globalThis, "fetch", async () => {
    throw Error("Network down");
  });
  await assert.rejects(api("/config"), /Network down/);
  let finish!: (response: Response) => void;
  t.mock.method(
    globalThis,
    "fetch",
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  setSession("old-wallet");
  const old = api("/orders");
  setSession("new-wallet");
  finish(new Response("{}", { status: 200 }));
  await assert.rejects(old, /session changed/);
  setSession("");
});

test("deployment configuration rejects incomplete, wrong-network and wrong-asset responses", () => {
  const config = JSON.parse(readFileSync("deployments/testnet.json", "utf8"));
  assert.equal(validateConfig(config), config);
  for (const changes of [
    { blocked: "Deployment not ready" },
    { network: "other" },
    { issuer: "" },
    { token: "" },
    { roles: {} },
    { wasm_hash: "" },
    { asset: "Other" },
    { decimals: 6 },
  ]) {
    assert.throws(() => validateConfig({ ...config, ...changes }));
  }
});

test("logout clears local authorization immediately, revokes only the old token and rejects old responses even after identical-token login", async (t) => {
  let finish!: (response: Response) => void;
  const requests: { path: unknown; options: RequestInit }[] = [];
  t.mock.method(globalThis, "fetch", (path: unknown, options: RequestInit) => {
    requests.push({ path, options });
    if (path === "/api/orders")
      return new Promise<Response>((resolve) => {
        finish = resolve;
      });
    return Promise.resolve(
      new Response("{}", { status: path === "/api/logout" ? 503 : 200 }),
    );
  });
  setSession("same-token");
  const stale = api("/orders");
  const logout = endSession();
  await api("/config");
  assert.equal(requests[1].path, "/api/logout");
  assert.equal(requests[1].options.method, "POST");
  assert.equal(
    (requests[1].options.headers as Record<string, string>).Authorization,
    "Bearer same-token",
  );
  assert.equal("Authorization" in requests[2].options.headers!, false);
  await assert.rejects(logout, /revocation/);
  setSession("same-token");
  finish(new Response("{}"));
  await assert.rejects(stale, /session changed/);
  setSession("");
});

// Production UI regression checks. Every wallet/API response below is a fixture.
// No real wallet, database, RPC or external request is used.
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE
    ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
    : "playwright"
);
const base = process.env.RELIABILITY_BASE_URL || "http://127.0.0.1:5176";
if (!["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw Error("Use an isolated local preview");
const out =
  process.env.RELIABILITY_OUTPUT || "/tmp/accordpay-reliability-browser";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_EXECUTABLE
    ? { executablePath: process.env.BROWSER_EXECUTABLE }
    : {}),
  args: ["--disable-extensions"],
});
const manifest = JSON.parse(readFileSync("deployments/testnet.json", "utf8"));
const archive = JSON.parse(
  readFileSync("evidence/browser-normal.json", "utf8"),
);
const script = JSON.parse(readFileSync("evidence/testnet.json", "utf8"));
const { provider, client, resolver } = manifest.roles;
const A = archive.contract,
  B = script.paths.normal.contract;
// Optional binding to a fresh local verification report for delivery provenance.
const sourceReport = process.env.RELIABILITY_SOURCE_REPORT
  ? JSON.parse(readFileSync(process.env.RELIABILITY_SOURCE_REPORT, "utf8"))
  : null;
function verifyBoundSource() {
  if (!sourceReport) return;
  for (const [path, record] of Object.entries(sourceReport.source_files)) {
    const bytes = readFileSync(path);
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      record.sha256,
      "Source changed since local checks: " + path,
    );
    assert.equal(bytes.length, record.bytes);
  }
}
verifyBoundSource();
const results = [],
  pageErrors = [],
  unexpected = [];
const originalPush = results.push.bind(results);
results.push = (...items) => {
  console.log(...items);
  return originalPush(...items);
};
const canonical = (v) =>
  typeof v === "object" && v !== null
    ? Array.isArray(v)
      ? "[" + v.map(canonical).join(",") + "]"
      : "{" +
        Object.keys(v)
          .sort()
          .map((k) => JSON.stringify(k) + ":" + canonical(v[k]))
          .join(",") +
        "}"
    : JSON.stringify(v);
const digest = (v) => createHash("sha256").update(canonical(v)).digest("hex");
const walletFixture = `
export async function isConnected(){return {isConnected:true}}
export async function requestAccess(){return {address:window.__fixtureAddress}}
export async function getAddress(){return {address:window.__fixtureAddress}}
export async function getNetworkDetails(){return {networkPassphrase:${JSON.stringify(manifest.network)}}}
export async function signMessage(){return {signedMessage:'TEST-FIXTURE-NOT-A-SIGNATURE',signerAddress:window.__fixtureAddress}}
export const i={isConnected,requestAccess,getAddress,getNetworkDetails,signMessage,signTransaction};
export async function signTransaction(){window.__fixtureSigns=(window.__fixtureSigns||0)+1;return window.__fixtureReject!==false ? {error:{message:'Fixture signature rejected'}} : {signedTxXdr:'TEST-FIXTURE-NOT-XDR',signerAddress:window.__fixtureAddress}}
`;
async function fixtureContext(init = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await ctx.addInitScript(
    ({ address, pending, broken, denied }) => {
      window.__fixtureAddress = address;
      if (pending && !sessionStorage.getItem("fixture-seeded")) {
        localStorage.setItem("accord.pending", JSON.stringify(pending));
        sessionStorage.setItem("fixture-seeded", "yes");
      }
      if (broken && !sessionStorage.getItem("fixture-seeded")) {
        localStorage.setItem("accord.pending", broken);
        sessionStorage.setItem("fixture-seeded", "yes");
      }
      if (denied)
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("Fixture storage denied", "SecurityError");
          },
        });
    },
    { address: provider, ...init },
  );
  const state = {
    mode: "ok",
    failSync: false,
    failRecord: false,
    requests: [],
    orders: new Map(),
    snapshots: new Map(),
    submitted: 0,
    failList: false,
    receiptStatus: "SUCCESS",
    receiptError: false,
    lastPrepare: null,
    unavailableOrders: new Set(),
    activity: new Map(),
    missingActivity: new Set(),
    address: provider,
    applyWithdrawals: false,
  };
  for (const [id, title] of [
    [A, "Fixture A"],
    [B, "Fixture B"],
  ]) {
    const t = {
      kind: "terms",
      schema_version: "1",
      title,
      provider,
      client,
      resolver,
      token: manifest.token,
      network: manifest.network,
      scope: "API",
      exclusions: "Hosting",
      deliverables: "Fixed commit",
      fast: false,
      offer_expires_at: String(Math.floor(Date.now() / 1000) + 3600),
      review_duration: "86400",
      grace_duration: "86400",
      stages: [
        {
          name: "Build",
          amount: "100000000",
          delivery_duration: "86400",
          checklist: ["Works"],
        },
        {
          name: "Handoff",
          amount: "100000000",
          delivery_duration: "86400",
          checklist: ["Docs"],
        },
      ],
    };
    const h = digest(t);
    state.snapshots.set(h, t);
    const o = structuredClone(archive.checkpoints[0].order);
    o.config = {
      ...t,
      schema_version: 1,
      terms_hash: h,
      stages: t.stages.map((s) => ({
        amount: s.amount,
        delivery_duration: s.delivery_duration,
      })),
    };
    state.orders.set(id, o);
  }
  await ctx.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== new URL(base).origin) {
      unexpected.push({ kind: "blocked external", host: url.host });
      return route.abort();
    }
    if (/\/assets\/index\.min-.*\.js$/.test(url.pathname))
      return route.fulfill({
        contentType: "application/javascript",
        body: walletFixture,
      });
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const p = url.pathname.slice(4),
      body = req.postDataJSON();
    state.requests.push({
      path: p,
      method: req.method(),
      auth: !!req.headers().authorization,
    });
    const reply = (value, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(value),
      });
    if (p === "/config") {
      if (state.mode === "503")
        return reply({ error: "Fixture deployment service unavailable" }, 503);
      if (state.mode === "html")
        return route.fulfill({
          status: 502,
          contentType: "text/html",
          body: "unavailable",
        });
      if (state.mode === "network") return route.abort("connectionrefused");
      if (state.mode === "timeout") {
        await new Promise((resolve) => (state.releaseConfig = resolve));
        return reply(manifest).catch(() => {});
      }
      return reply(manifest);
    }
    if (p === "/challenge") {
      state.address = body.address;
      return reply({ nonce: "fixture", message: "Isolated wallet test" });
    }
    if (p === "/login")
      return reply({ token: "fixture-session", address: state.address });
    if (p === "/logout")
      return state.failLogout
        ? reply({ error: "Unavailable" }, 503)
        : reply({ ok: true });
    if (p === "/orders" && state.failList)
      return reply({ error: "Fixture project index unavailable" }, 503);
    if (p === "/orders")
      return reply(
        [...state.orders].map(([id, o]) => ({
          id,
          provider,
          client,
          resolver,
          title: state.snapshots.get(o.config.terms_hash).title,
        })),
      );
    if (p.startsWith("/orders/") && state.unavailableOrders.has(p.slice(8)))
      return reply({ error: "Fixture project read unavailable" }, 503);
    if (p.startsWith("/orders/")) {
      const o = state.orders.get(p.slice(8));
      return o
        ? reply({
            order: o,
            detail: state.missingActivity.has(p.slice(8))
              ? null
              : { links: state.activity.get(p.slice(8)) || [] },
          })
        : reply({ error: "Fixture unknown order" }, 404);
    }
    if (p === "/snapshots") {
      const h = digest(body);
      state.snapshots.set(h, body);
      return reply({ hash: h });
    }
    if (p.startsWith("/snapshots/"))
      return state.snapshots.has(p.slice(11))
        ? reply(state.snapshots.get(p.slice(11)))
        : reply({ error: "Fixture material unavailable" }, 404);
    if (p === "/prepare") {
      state.lastPrepare = body;
      return reply({
        hash: "e".repeat(64),
        xdr: "FIXTURE",
        fee: "100",
        expires: Date.now() + 180000,
      });
    }
    if (p === "/submit") {
      state.submitted++;
      if (state.lastPrepare?.method === "deploy") {
        const t = state.snapshots.get(state.lastPrepare.hash),
          o = structuredClone(archive.checkpoints[0].order);
        o.config = {
          ...t,
          schema_version: 1,
          terms_hash: state.lastPrepare.hash,
          stages: t.stages.map((s) => ({
            amount: s.amount,
            delivery_duration: s.delivery_duration,
          })),
        };
        o.total = t.stages
          .reduce((sum, s) => sum + BigInt(s.amount), 0n)
          .toString();
        o.stages = t.stages.map(() => structuredClone(o.stages[0]));
        state.orders.set(A, o);
      }
      if (
        state.applyWithdrawals &&
        state.lastPrepare?.method === "withdraw" &&
        state.receiptStatus !== "FAILED"
      ) {
        const order = state.orders.get(state.lastPrepare.id),
          developer = state.address === order.config.provider;
        const pending = developer ? "provider_pending" : "client_pending",
          withdrawn = developer ? "provider_withdrawn" : "client_withdrawn";
        order[withdrawn] = (
          BigInt(order[withdrawn]) + BigInt(order[pending])
        ).toString();
        order[pending] = "0";
      }
      return reply({ hash: "e".repeat(64), status: "PENDING" });
    }
    if (p.startsWith("/transactions/"))
      return state.receiptError
        ? reply({ error: "Fixture receipt query unavailable" }, 503)
        : reply({ status: state.receiptStatus, returnValue: A });
    if (p === "/recover")
      return reply({
        ok: true,
        discoveryOnly: true,
        message: "Fixture discovery restored; associations are separate",
      });
    if (p === "/sync")
      return state.failSync
        ? reply({ error: "Fixture sync unavailable" }, 503)
        : reply({ ok: true });
    if (p === "/record") {
      if (state.failRecord)
        return reply(
          { error: "Fixture receipt history unavailable; task retained" },
          503,
        );
      if (state.applyWithdrawals && state.lastPrepare?.method === "withdraw") {
        const old = state.activity.get(body.id) || [];
        if (!old.some((row) => row.tx === body.tx))
          state.activity.set(body.id, [
            ...old,
            {
              order_id: body.id,
              kind: "withdraw",
              tx: body.tx,
              stage: "unknown",
            },
          ]);
      }
      return reply({ ok: true });
    }
    throw Error("Unexpected fixture endpoint " + p);
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  return { ctx, page, state };
}
function seedPaymentProjects(state) {
  const a = state.orders.get(A),
    b = state.orders.get(B);
  Object.assign(a, {
    status: ["Active"],
    current: 1,
    deposited: "200000000",
    locked: "100000000",
    provider_pending: "40000000",
    client_pending: "0",
    provider_withdrawn: "60000000",
    client_withdrawn: "0",
  });
  a.stages[0].state = ["Settled"];
  a.stages[0].provider_amount = "100000000";
  a.stages[0].reason = ["Approved"];
  a.stages[1].state = ["Active"];
  a.stages[1].activated_at = String(Math.floor(Date.now() / 1000));
  b.config.provider = client;
  b.config.client = provider;
  Object.assign(b, {
    status: ["Terminated"],
    current: 1,
    deposited: "200000000",
    locked: "0",
    provider_pending: "20000000",
    client_pending: "30000000",
    provider_withdrawn: "100000000",
    client_withdrawn: "50000000",
  });
  b.stages.forEach((stage) => (stage.state = ["Settled"]));
  state.activity.set(A, [
    { order_id: A, tx: "a".repeat(64), kind: "fund", stage: "0" },
    { order_id: A, tx: "b".repeat(64), kind: "approve", stage: "unknown" },
    { order_id: A, tx: "c".repeat(64), kind: "withdraw", stage: "0" },
  ]);
  state.activity.set(B, [
    { order_id: B, tx: "f".repeat(64), kind: "resolve_dispute", stage: "1" },
  ]);
}
async function nav(page, path) {
  await page.evaluate((path) => {
    const a = document.createElement("a");
    a.href = path;
    a.dataset.fixtureNav = "true";
    a.textContent = "Fixture route";
    document.querySelector("main").append(a);
  }, path);
  await page.locator("[data-fixture-nav]").click();
  await page.waitForURL(base + path);
  await page.evaluate(() =>
    document.querySelectorAll("[data-fixture-nav]").forEach((a) => a.remove()),
  );
}
async function login(page, address) {
  await page.evaluate((address) => {
    window.__fixtureAddress = address;
  }, address);
  await page
    .getByRole("button", { name: /^Connect wallet ↗$/ })
    .first()
    .click();
  await page
    .getByRole("status")
    .filter({ hasText: "Connected to Testnet" })
    .waitFor();
}
async function changeWallet(page, address) {
  await page.evaluate((address) => {
    window.__fixtureAddress = address;
  }, address);
  await page
    .getByRole("button", { name: /^Connect wallet ↗$/ })
    .waitFor({ timeout: 7000 });
  await login(page, address);
}
async function refreshOrder(page) {
  const old = await page
    .getByText("Live chain state · last successful read:", { exact: false })
    .innerText();
  const id = new URL(page.url()).pathname.match(
    /\/(?:orders|app\/projects)\/([^/]+)/,
  )[1];
  const nextRead = page.waitForRequest(
    (request) => new URL(request.url()).pathname === "/api/orders/" + id,
  );
  await page.getByRole("button", { name: "Refresh from chain" }).click();
  const request = await nextRead;
  await request.response();
  await page.waitForFunction(
    (old) =>
      Array.from(document.querySelectorAll("p")).some(
        (p) =>
          p.textContent.includes("Live chain state · last successful read:") &&
          p.textContent !== old,
      ),
    old,
  );
  await page.locator(".verified").first().waitFor();
}
try {
  // Public routes do not request config or fetch the chain/wallet when the backend is down.
  {
    const { ctx, page, state } = await fixtureContext();
    state.mode = "503";
    const scripts = [];
    page.on("request", (r) => {
      if (r.resourceType() === "script") scripts.push(r.url());
    });
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/", "/demo", "/verify"]) {
        await page.goto(base + path);
        await page.locator("h1").waitFor();
        assert.equal(await page.getByRole("alert").count(), 0);
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
      }
    }
    assert.equal(state.requests.length, 0);
    assert.equal(
      scripts.some((s) => /stellar-xdr|\/chain-|index\.min-/.test(s)),
      false,
    );
    await page.screenshot({ path: out + "/public-mobile.png", fullPage: true });
    results.push(
      "Public routes: no API or wallet/chain requests; API 503 does not affect browsing; desktop/mobile pass",
    );
    await ctx.close();
  }
  for (const init of [
    { broken: "{broken-json" },
    { broken: JSON.stringify({ version: 99 }) },
    { denied: true },
  ]) {
    const { ctx, page, state } = await fixtureContext(init);
    await page.goto(base + "/demo");
    await page.locator("h1").waitFor();
    await page
      .getByRole("heading", { name: "Transaction record needs recovery" })
      .waitFor();
    assert.equal(state.submitted, 0);
    if (init.broken)
      assert.equal(
        await page.evaluate(() => localStorage.getItem("accord.pending")),
        init.broken,
      );
    await ctx.close();
  }
  results.push(
    "Corrupt JSON, unknown metadata and denied storage: public demo renders; originals retained; no submission",
  );
  {
    const { ctx, page, state } = await fixtureContext();
    state.mode = "503";
    await page.goto(base + "/create");
    await page
      .getByRole("alert")
      .filter({ hasText: "Deployment service unavailable" })
      .waitFor();
    for (const mode of ["html", "network"]) {
      state.mode = mode;
      await page
        .getByRole("button", { name: "Retry deployment configuration" })
        .click();
      await page
        .getByRole("alert")
        .filter({ hasText: "Deployment service unavailable" })
        .waitFor();
    }
    state.mode = "ok";
    await page
      .getByRole("button", { name: "Retry deployment configuration" })
      .click();
    await page
      .getByRole("button", { name: "Retry deployment configuration" })
      .waitFor({ state: "detached" });
    await nav(page, "/demo");
    await page.locator("h1").waitFor();
    assert.equal(await page.getByRole("alert").count(), 0);
    results.push(
      "Configuration: 503, non-JSON, connection failure and retry recovery without document reload",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    await page.goto(base + "/");
    await page.locator("h1").waitFor();
    await page.clock.install();
    state.mode = "timeout";
    await nav(page, "/create");
    await page
      .getByRole("status")
      .filter({ hasText: "Loading Testnet deployment configuration" })
      .waitFor();
    await page.clock.fastForward(16000);
    await page.getByRole("alert").filter({ hasText: "timed out" }).waitFor();
    state.releaseConfig();
    state.mode = "ok";
    await page
      .getByRole("button", { name: "Retry deployment configuration" })
      .click();
    await page
      .getByRole("button", { name: "Retry deployment configuration" })
      .waitFor({ state: "detached" });
    results.push(
      "Stalled configuration request times out in the browser and recovers by local retry",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext({ address: client });
    await page.goto(base + "/orders/" + A + "/confirm");
    await login(page, client);
    await page.locator(".verified").first().waitFor();
    const consent = page.getByRole("checkbox");
    await consent.check();
    assert.equal(await consent.isChecked(), true);
    await nav(page, "/orders/" + B + "/confirm");
    await page.locator(".verified").first().waitFor();
    assert.equal(await page.getByRole("checkbox").isChecked(), false);
    await page.getByRole("checkbox").check();
    await changeWallet(page, provider);
    await changeWallet(page, client);
    await page.locator(".verified").first().waitFor();
    assert.equal(await page.getByRole("checkbox").isChecked(), false);
    results.push(
      "Consent resets across orders and wallet changes; no stale acceptance",
    );
    let releaseOld, markHeld;
    const held = new Promise((resolve) => {
      markHeld = resolve;
    });
    const gate = new Promise((resolve) => {
      releaseOld = resolve;
    });
    await page.route("**/api/orders/" + A, async (route) => {
      markHeld();
      await gate;
      await route
        .fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            order: state.orders.get(A),
            detail: { links: [] },
          }),
        })
        .catch(() => {});
    });
    await nav(page, "/orders/" + A + "/confirm");
    await held;
    await nav(page, "/orders/" + B + "/confirm");
    await page
      .getByRole("heading", { name: "Fixture B", exact: true })
      .waitFor();
    releaseOld();
    await page.unroute("**/api/orders/" + A);
    assert.equal(
      await page
        .getByRole("heading", { name: "Fixture A", exact: true })
        .count(),
      0,
    );
    results.push(
      "Late old-order response is cancelled and cannot replace the current verified agreement",
    );
    await changeWallet(page, provider);
    const active = state.orders.get(B);
    active.status = ["Active"];
    active.deposited = active.total;
    active.locked = active.total;
    active.stages[0].state = ["Active"];
    active.stages[0].activated_at = String(Math.floor(Date.now() / 1000));
    await refreshOrder(page);
    const description = page.getByLabel("Description and reasoning");
    await description.fill("Delivery A private draft");
    await page
      .getByLabel("Evidence links · HTTPS, one per line")
      .fill("https://example.com/fixture");
    await page.getByLabel("Fixed commit / document version").fill("fixture-v1");
    await refreshOrder(page);
    assert.equal(await description.inputValue(), "Delivery A private draft");
    await page.getByLabel("Material type").selectOption("dispute");
    assert.equal(await description.inputValue(), "");
    await description.fill("Dispute draft");
    await page.getByLabel("Material type").selectOption("delivery");
    assert.equal(await description.inputValue(), "Delivery A private draft");
    await page
      .getByRole("button", { name: "Save & submit delivery →" })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Fixture signature rejected" })
      .waitFor();
    assert.equal(await description.inputValue(), "Delivery A private draft");
    assert.equal(state.submitted, 0);
    const other = state.orders.get(A);
    other.status = ["Active"];
    other.deposited = other.total;
    other.locked = other.total;
    other.stages[0].state = ["Active"];
    other.stages[0].activated_at = String(Math.floor(Date.now() / 1000));
    await nav(page, "/orders/" + A);
    await page.locator(".verified").first().waitFor();
    assert.equal(await description.inputValue(), "");
    await description.fill("Other order private draft");
    await nav(page, "/orders/" + B);
    await page.locator(".verified").first().waitFor();
    assert.equal(await description.inputValue(), "Delivery A private draft");
    await page.evaluate(() => (window.__fixtureReject = false));
    await page
      .getByRole("button", { name: "Save & submit delivery →" })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Confirmed on chain: submit_delivery" })
      .waitFor();
    await page.locator(".verified").first().waitFor();
    assert.equal(await description.inputValue(), "");
    assert.equal(state.submitted, 1); // intercepted fixture endpoint; no real submission.
    await description.fill("New draft after fixture success");
    active.current = 1;
    active.stages[0].state = ["Settled"];
    active.stages[1].state = ["Active"];
    active.stages[1].activated_at = String(Math.floor(Date.now() / 1000));
    await refreshOrder(page);
    assert.equal(await description.inputValue(), "");
    await description.fill("Stage two draft");
    await changeWallet(page, client);
    await page.locator(".verified").first().waitFor();
    assert.equal(await description.inputValue(), "");
    results.push(
      "Drafts: same-context refresh/rejection preserve content; order/type/stage/wallet isolated; fixture success clears only its own draft",
    );
    await page.screenshot({ path: out + "/order-desktop.png", fullPage: true });
    await ctx.close();
  }
  {
    const pending = {
      hash: "a".repeat(64),
      address: provider,
      id: A,
      snapshot: "b".repeat(64),
      method: "submit_delivery",
      expires: Date.now() + 180000,
    };
    const { ctx, page, state } = await fixtureContext({ pending });
    state.failSync = true;
    await page.goto(base + "/demo");
    await page
      .getByRole("button", { name: "Query original transaction" })
      .click();
    await page
      .getByRole("heading", {
        name: "Confirmed on chain · index synchronization pending",
      })
      .waitFor();
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("accord.recovery")).pending,
      ),
      null,
    );
    await page.reload();
    await page
      .getByRole("heading", {
        name: "Confirmed on chain · index synchronization pending",
      })
      .waitFor();
    await login(page, provider);
    await page
      .getByRole("button", { name: "Retry index synchronization", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Fixture sync unavailable" })
      .waitFor();
    state.failSync = false;
    state.failRecord = true;
    await page
      .getByRole("button", { name: "Retry index synchronization", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Fixture receipt history unavailable" })
      .waitFor();
    assert.equal(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("accord.recovery")).jobs[0].syncDone,
      ),
      true,
    );
    await nav(page, "/orders/" + A);
    await page.locator(".order-top h1").waitFor();
    await page.evaluate(() => (window.__documentMarker = "retained"));
    await page
      .getByRole("navigation", { name: "Project sections" })
      .getByRole("link", { name: "Activity", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Recover order discovery index" })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Fixture discovery restored" })
      .waitFor();
    assert.equal(
      await page.evaluate(() => window.__documentMarker),
      "retained",
    );
    await page.reload();
    await login(page, client);
    assert.equal(
      await page
        .getByRole("button", {
          name: "Retry index synchronization",
          exact: true,
        })
        .isDisabled(),
      true,
    );
    await changeWallet(page, provider);
    const before = state.requests.filter((r) => r.path === "/sync").length;
    state.failRecord = false;
    await page
      .getByRole("button", { name: "Retry index synchronization", exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: "Confirmed on chain · index synchronization pending",
      })
      .waitFor({ state: "detached" });
    assert.equal(
      state.requests.filter((r) => r.path === "/sync").length,
      before,
    );
    assert.equal(state.submitted, 0);
    assert.equal(await page.evaluate(() => window.__fixtureSigns || 0), 0);
    results.push(
      "SUCCESS -> retained repair queue; reload/logout/wrong wallet safe; partial sync skips completed steps; discovery recovery retains document/session; no signatures/submission",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    await page.goto(base + "/app");
    await page
      .getByRole("heading", { name: "Your next step starts here." })
      .waitFor();
    assert.equal(state.requests.length, 0, "Unconnected overview is API-free");
    await page.evaluate(() => (window.__workspaceDocument = "retained"));
    const active = state.orders.get(A);
    active.status = ["Active"];
    active.deposited = active.total;
    active.locked = "100000000";
    active.provider_pending = "100000000";
    active.stages[0].state = ["Active"];
    active.stages[0].activated_at = String(Math.floor(Date.now() / 1000));
    await login(page, provider);
    await page
      .getByRole("link", { name: /Submit delivery.*Fixture A/ })
      .waitFor();
    assert.equal(await page.locator(".withdrawal-row").count(), 1);
    await page.screenshot({
      path: out + "/overview-desktop.png",
      fullPage: true,
    });
    await page
      .getByRole("link", { name: /Submit delivery.*Fixture A/ })
      .click();
    await page.waitForURL(base + "/app/projects/" + A + "/milestones");
    await page.locator(".project-badges .verified").waitFor();
    assert.equal(
      await page.evaluate(() => window.__workspaceDocument),
      "retained",
    );
    await page
      .getByLabel("Description and reasoning")
      .fill("Draft retained across project tabs");
    await page
      .getByRole("navigation", { name: "Project sections" })
      .getByRole("link", { name: "Agreement & files" })
      .click();
    await page.getByRole("heading", { name: "Fixed agreement" }).waitFor();
    await page
      .getByRole("navigation", { name: "Project sections" })
      .getByRole("link", { name: "Milestones", exact: true })
      .click();
    assert.equal(
      await page.getByLabel("Description and reasoning").inputValue(),
      "Draft retained across project tabs",
    );
    await page.goBack();
    await page.getByRole("heading", { name: "Fixed agreement" }).waitFor();
    await page.goForward();
    await page
      .getByRole("heading", { name: "Milestones", exact: true })
      .waitFor();
    assert.equal(
      await page.evaluate(() => window.__workspaceDocument),
      "retained",
    );
    await page.screenshot({
      path: out + "/portal-desktop.png",
      fullPage: true,
    });
    await page
      .getByRole("navigation", { name: "Workspace navigation" })
      .getByRole("link", { name: "Overview" })
      .click();
    await page
      .getByRole("link", { name: /Submit delivery.*Fixture A/ })
      .waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page.locator(".withdrawal-row").click();
    await page.waitForURL(base + "/app/projects/" + A + "#withdrawal");
    await page.locator("#withdrawal").waitFor();
    await page.waitForFunction(() => {
      const box = document
        .getElementById("withdrawal")
        ?.getBoundingClientRect();
      return box && box.top >= 0 && box.top < innerHeight;
    });
    await page
      .getByRole("navigation", { name: "Workspace navigation" })
      .getByRole("link", { name: "Overview" })
      .click();
    await page
      .getByRole("link", { name: /Submit delivery.*Fixture A/ })
      .waitFor();
    state.unavailableOrders.add(B);
    await page.getByRole("button", { name: "Refresh projects" }).click();
    await page
      .getByText("1 project read is unavailable.", { exact: false })
      .waitFor();
    assert.equal(await page.locator(".task-row").count(), 1);
    state.failList = true;
    await page.getByRole("button", { name: "Refresh projects" }).click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Fixture project index unavailable" })
      .waitFor();
    assert.equal(
      await page.locator(".task-row").count(),
      0,
      "Failed reads do not show stale actionable tasks",
    );
    assert.equal(await page.locator(".withdrawal-row").count(), 0);
    state.failList = false;
    state.unavailableOrders.clear();
    await page.getByRole("button", { name: "Retry projects" }).click();
    await page
      .getByRole("link", { name: /Submit delivery.*Fixture A/ })
      .waitFor();
    await changeWallet(page, client);
    await page
      .getByRole("link", { name: /Review & fund.*Fixture B/ })
      .waitFor();
    assert.equal(
      await page
        .getByRole("link", { name: /Submit delivery.*Fixture A/ })
        .count(),
      0,
    );
    assert.equal(
      await page.locator(".withdrawal-row").count(),
      0,
      "Client never sees developer withdrawal amount",
    );
    active.stages[0].state = ["Submitted"];
    active.stages[0].submitted_at = String(Math.floor(Date.now() / 1000));
    await page.getByRole("button", { name: "Refresh projects" }).click();
    await page
      .getByRole("link", { name: /Review delivery.*Fixture A/ })
      .waitFor();
    await page
      .getByRole("link", { name: /Review & fund.*Fixture B/ })
      .waitFor();
    await changeWallet(page, resolver);
    await page.getByText("No stage actions waiting on you.").waitFor();
    const disputed = state.orders.get(B);
    disputed.status = ["Disputed"];
    disputed.stages[0].state = ["Disputed"];
    await page.getByRole("button", { name: "Refresh projects" }).click();
    await page.getByRole("link", { name: /Review dispute.*Fixture B/ }).click();
    await page.waitForURL(base + "/app/projects/" + B + "/dispute");
    await page
      .getByRole("heading", { name: "A decision is needed." })
      .waitFor();
    await page.getByLabel(/Provider allocation/).waitFor();
    assert.equal(state.submitted, 0);
    assert.equal(await page.evaluate(() => window.__fixtureSigns || 0), 0);
    results.push(
      "Workspace: API-free welcome; role-specific delivery/review/funding/resolver tasks; independent withdrawals; canonical portal tabs retain session/drafts; partial reads and index outage recover; desktop overview/portal have no overflow; zero submissions",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    state.failList = true;
    await page.goto(base + "/app");
    await login(page, provider);
    await page
      .getByRole("alert")
      .filter({ hasText: "Fixture project index unavailable" })
      .waitFor();
    assert.equal(await page.locator(".task-row").count(), 0);
    state.failList = false;
    state.unavailableOrders.add(A);
    state.unavailableOrders.add(B);
    await page.getByRole("button", { name: "Retry projects" }).click();
    await page
      .getByText("Project states are unavailable.", { exact: false })
      .waitFor();
    assert.equal(
      await page.getByText("No stage actions waiting on you.").count(),
      0,
    );
    state.unavailableOrders.clear();
    await page.getByRole("button", { name: "Refresh projects" }).click();
    await page.getByRole("link", { name: "Projects", exact: true }).click();
    await page.locator(".project-list-row").first().waitFor();
    await page.locator(".project-list-row").first().click();
    await page.locator(".project-badges .verified").waitFor();
    assert.equal(await page.evaluate(() => window.__fixtureSigns || 0), 0);
    results.push(
      "Workspace recovery: initial index outage and all-project read failures are not empty states; retry and accessible project-list navigation work on desktop; withdrawal deep links and browser history retain document context",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    await page.goto(base + "/app/templates");
    await page
      .getByRole("heading", { name: "A clear starting point." })
      .waitFor();
    assert.equal(
      state.requests.length,
      0,
      "Templates can be browsed before API setup or wallet login",
    );
    await page.screenshot({
      path: out + "/templates-desktop.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "Use this template →" }).click();
    await page
      .getByLabel("Project name", { exact: true })
      .fill("Website for the fixture client");
    await page
      .getByLabel("Client wallet address", { exact: false })
      .fill(client);
    const localPath = new URL(page.url()).pathname;
    await page.getByRole("button", { name: "Continue →", exact: true }).click();
    await page
      .getByLabel("Milestone 1 amount · DemoUSD", { exact: true })
      .fill("10.0000001");
    await page
      .getByLabel("Milestone 2 amount · DemoUSD", { exact: true })
      .fill("20");
    await page.getByRole("button", { name: "Continue →", exact: true }).click();
    assert.equal(
      await page.getByRole("checkbox").isChecked(),
      false,
      "Fast mode is an explicit choice",
    );
    await page.getByRole("button", { name: "Continue →", exact: true }).click();
    await page
      .getByRole("heading", { name: "Client preview", exact: true })
      .waitFor();
    await page.reload();
    await page
      .getByRole("heading", { name: "Client preview", exact: true })
      .waitFor();
    assert.equal(
      await page
        .getByRole("heading", {
          name: "Website for the fixture client",
          exact: true,
          level: 1,
        })
        .count(),
      1,
    );
    const before = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("accord.project-drafts.v1:local")),
    );
    assert.equal(before.drafts[0].data.stages[0].amount, "10.0000001");
    assert.equal(before.drafts[0].step, 4);
    await page
      .getByRole("button", { name: "Connect wallet to prepare final terms" })
      .click();
    await page
      .getByRole("heading", { name: "Choose this draft’s owner." })
      .waitFor();
    await page
      .getByRole("button", { name: "Copy local draft to this wallet" })
      .click();
    await page
      .getByRole("heading", { name: "Client preview", exact: true })
      .waitFor();
    assert.notEqual(new URL(page.url()).pathname, localPath);
    await page.getByRole("button", { name: "Prepare fixed terms →" }).click();
    await page
      .getByRole("heading", { name: "Final terms for your signature" })
      .waitFor();
    await page.screenshot({
      path: out + "/wizard-review-desktop.png",
      fullPage: true,
    });
    await page
      .getByRole("checkbox", { name: /I reviewed these fixed terms/ })
      .check();
    await page
      .getByRole("button", { name: "Sign & publish project →" })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Fixture signature rejected" })
      .waitFor();
    assert.equal(state.submitted, 0);
    assert.equal(
      state.lastPrepare.draftId,
      undefined,
      "Local draft identifiers are not sent to transaction preparation",
    );
    let saved = await page.evaluate(
      (owner) =>
        JSON.parse(localStorage.getItem("accord.project-drafts.v1:" + owner))
          .drafts,
      provider,
    );
    assert.equal(
      saved[0].publication,
      undefined,
      "Refused signatures unlock the saved draft",
    );
    assert.equal(saved[0].data.title, "Website for the fixture client");
    await page.evaluate(() => (window.__fixtureReject = false));
    await page
      .getByRole("button", { name: "Sign & publish project →" })
      .click();
    await page.waitForURL(base + "/app/projects/" + A + "/share");
    await page
      .getByRole("heading", { name: "Your agreement is published." })
      .waitFor();
    await page
      .getByRole("heading", {
        name: "Website for the fixture client",
        exact: true,
      })
      .waitFor();
    assert.equal(
      await page.getByLabel("Client review link", { exact: true }).inputValue(),
      base + "/orders/" + A + "/confirm",
    );
    assert.equal(
      await page
        .getByLabel("Project workspace link", { exact: true })
        .inputValue(),
      base + "/app/projects/" + A,
    );
    await page
      .getByRole("button", { name: "Copy client review link", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: /Client review link copied|Clipboard unavailable/ })
      .waitFor();
    saved = await page.evaluate(
      (owner) =>
        JSON.parse(localStorage.getItem("accord.project-drafts.v1:" + owner))
          .drafts,
      provider,
    );
    assert.equal(saved[0].publication.state, "published");
    assert.equal(saved[0].publication.contract, A);
    assert.equal(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("accord.project-drafts.v1:local"))
            .drafts.length,
      ),
      1,
    );
    assert.equal(state.orders.get(A).total, "300000001");
    assert.equal(state.orders.get(A).config.fast, false);
    assert.equal(state.submitted, 1);
    await page.screenshot({
      path: out + "/sharing-desktop.png",
      fullPage: true,
    });
    await page.reload();
    await page
      .getByRole("heading", { name: "Your agreement is published." })
      .waitFor();
    assert.equal(
      await page
        .getByRole("heading", {
          name: "Website for the fixture client",
          exact: true,
        })
        .count(),
      0,
      "Reload without login does not expose private title",
    );
    await login(page, provider);
    await page
      .getByRole("heading", {
        name: "Website for the fixture client",
        exact: true,
      })
      .waitFor();
    await page
      .getByRole("navigation", { name: "Workspace navigation" })
      .getByRole("link", { name: "Drafts", exact: true })
      .click();
    await page.getByRole("link", { name: "Open share page →" }).waitFor();
    await page.getByRole("button", { name: "Duplicate", exact: true }).click();
    await page.getByLabel("Project name", { exact: true }).waitFor();
    assert.equal(
      await page.getByLabel("Project name", { exact: true }).inputValue(),
      "Website for the fixture client (copy)",
    );
    await page
      .getByRole("navigation", { name: "Workspace navigation" })
      .getByRole("link", { name: "Drafts", exact: true })
      .click();
    const copied = page
      .locator(".draft-row")
      .filter({ hasText: "Website for the fixture client (copy)" });
    await copied.getByRole("button", { name: "Delete", exact: true }).click();
    await copied
      .getByRole("button", { name: "Delete saved draft", exact: true })
      .click();
    await copied.waitFor({ state: "detached" });
    assert.equal(await page.locator(".draft-row").count(), 1);
    results.push(
      "Creation: template -> local draft -> reload -> explicit wallet adoption -> fixed preview -> rejected signature retains draft -> confirmed publication -> refresh-safe sharing links; exact full escrow; published draft duplication/deletion affect only local records",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    await page.goto(base + "/app/projects/new");
    await page.getByRole("button", { name: "Use this template →" }).click();
    await page
      .getByLabel("Project name", { exact: true })
      .fill("First tab draft");
    const path = new URL(page.url()).pathname;
    const second = await ctx.newPage();
    second.on("pageerror", (e) => pageErrors.push(e.message));
    await second.goto(base + path);
    await second.getByLabel("Project name", { exact: true }).waitFor();
    await page
      .getByLabel("Project name", { exact: true })
      .fill("Saved by first tab");
    await second
      .getByRole("alert")
      .filter({ hasText: "another tab" })
      .waitFor();
    await second
      .getByLabel("Project name", { exact: true })
      .fill("Unsaved second-tab changes");
    assert.equal(
      await second.getByLabel("Project name", { exact: true }).inputValue(),
      "Unsaved second-tab changes",
    );
    assert.equal(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("accord.project-drafts.v1:local"))
            .drafts[0].data.title,
      ),
      "Saved by first tab",
    );
    await second.getByRole("button", { name: "Reload saved draft" }).click();
    assert.equal(
      await second.getByLabel("Project name", { exact: true }).inputValue(),
      "Saved by first tab",
    );
    await second.close();
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (
          window.__failDraftWrite &&
          key.startsWith("accord.project-drafts.v1:")
        )
          throw new DOMException(
            "Fixture quota exceeded",
            "QuotaExceededError",
          );
        return original.call(this, key, value);
      };
      window.__failDraftWrite = true;
    });
    await page
      .getByLabel("Project name", { exact: true })
      .fill("Kept while storage fails");
    await page
      .getByRole("alert")
      .filter({ hasText: "Fixture quota exceeded" })
      .waitFor();
    assert.equal(
      await page.getByLabel("Project name", { exact: true }).inputValue(),
      "Kept while storage fails",
    );
    await page.evaluate(() => (window.__failDraftWrite = false));
    await page.getByRole("button", { name: "Retry save", exact: true }).click();
    await page.reload();
    assert.equal(
      await page.getByLabel("Project name", { exact: true }).inputValue(),
      "Kept while storage fails",
    );
    await page.evaluate(() =>
      localStorage.setItem("accord.project-drafts.v1:local", "{fixture-broken"),
    );
    await page.reload();
    await page.getByRole("heading", { name: "Draft unavailable." }).waitFor();
    assert.equal(
      await page.evaluate(() =>
        localStorage.getItem("accord.project-drafts.v1:local"),
      ),
      "{fixture-broken",
    );
    assert.equal(state.submitted, 0);
    results.push(
      "Draft storage: stale-tab changes cannot overwrite saved content; unsaved edits survive quota failures and retry; reload restores the saved step; malformed originals remain untouched; no transactions",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    await page.clock.install();
    await page.goto(base + "/app");
    await login(page, provider);
    const terms = [...state.snapshots.values()][0];
    const data = {
      title: "Owner-only draft",
      client,
      scope: terms.scope,
      exclusions: terms.exclusions,
      deliverables: terms.deliverables,
      fast: true,
      offer: "48",
      review: "72",
      stages: terms.stages.map((s) => ({
        name: s.name,
        amount: "10",
        duration: "7",
        checklist: s.checklist.join("\n"),
      })),
    };
    await page.evaluate(
      ({ provider, data }) =>
        localStorage.setItem(
          "accord.project-drafts.v1:" + provider,
          JSON.stringify({
            version: 1,
            owner: provider,
            drafts: [
              {
                id: "owner-draft",
                owner: provider,
                data,
                step: 4,
                revision: 1,
                updatedAt: new Date().toISOString(),
              },
            ],
          }),
        ),
      { provider, data },
    );
    await nav(page, "/app/drafts/owner-draft");
    await page
      .getByRole("heading", { name: "Client preview", exact: true })
      .waitFor();
    await page.getByRole("button", { name: "Prepare fixed terms →" }).click();
    await page
      .getByRole("checkbox", { name: /I reviewed these fixed terms/ })
      .check();
    await changeWallet(page, client);
    await page.getByRole("heading", { name: "Draft unavailable." }).waitFor();
    assert.equal(
      await page.getByText("Owner-only draft", { exact: true }).count(),
      0,
    );
    await changeWallet(page, provider);
    await page
      .getByRole("heading", { name: "Client preview", exact: true })
      .waitFor();
    assert.equal(
      await page
        .getByRole("checkbox", { name: /I reviewed these fixed terms/ })
        .count(),
      0,
      "Wallet changes discard old preview consent",
    );
    await page.getByRole("button", { name: "Prepare fixed terms →" }).click();
    await page
      .getByRole("checkbox", { name: /I reviewed these fixed terms/ })
      .check();
    await page.clock.fastForward(301000);
    await page
      .getByText("Refresh and review the final terms before publishing.", {
        exact: false,
      })
      .waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: "Sign & publish project →" })
        .isDisabled(),
      true,
    );
    await page.clock.setSystemTime(new Date());
    await page.getByRole("button", { name: "Refresh final terms →" }).click();
    assert.equal(
      await page
        .getByRole("checkbox", { name: /I reviewed these fixed terms/ })
        .isChecked(),
      false,
    );
    await page
      .getByRole("checkbox", { name: /I reviewed these fixed terms/ })
      .check();
    await page.clock.resume();
    await page.evaluate(() => (window.__fixtureReject = false));
    state.receiptError = true;
    await page
      .getByRole("button", { name: "Sign & publish project →" })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Fixture receipt query unavailable" })
      .waitFor();
    assert.equal(state.submitted, 1);
    const journal = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("accord.recovery")),
    );
    assert.equal(journal.pending.draftId, "owner-draft");
    await page.reload();
    await login(page, provider);
    await page.getByText("PUBLICATION IN PROGRESS", { exact: true }).waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: "Sign & publish project →" })
        .count(),
      0,
    );
    assert.equal(state.submitted, 1);
    state.receiptError = false;
    state.failSync = true;
    await page
      .getByRole("button", { name: "Check original publication", exact: true })
      .click();
    await page.waitForURL(base + "/app/projects/" + A + "/share");
    await page
      .getByRole("heading", { name: "Your agreement is published." })
      .waitFor();
    await page
      .getByRole("heading", {
        name: "Confirmed on chain · index synchronization pending",
      })
      .waitFor();
    assert.equal(state.submitted, 1, "Recovery never redeploys");
    assert.equal(state.orders.get(A).config.fast, true);
    await page.evaluate((owner) => {
      const key = "accord.project-drafts.v1:" + owner,
        index = JSON.parse(localStorage.getItem(key));
      index.drafts[0].publication.state = "publishing";
      delete index.drafts[0].publication.contract;
      localStorage.setItem(key, JSON.stringify(index));
    }, provider);
    await nav(page, "/app/drafts/owner-draft");
    const expectedHash = state.orders.get(A).config.terms_hash;
    state.orders.get(A).config.terms_hash = "a".repeat(64);
    await page
      .getByRole("button", { name: "Check original publication", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "The receipt does not match this draft" })
      .waitFor();
    assert.equal(state.submitted, 1);
    state.orders.get(A).config.terms_hash = expectedHash;
    await page
      .getByRole("button", { name: "Check original publication", exact: true })
      .click();
    await page.waitForURL(base + "/app/projects/" + A + "/share");
    await page
      .getByRole("heading", { name: "Your agreement is published." })
      .waitFor();
    await page
      .getByRole("link", { name: "Open project →", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Open sharing page →", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Your agreement is published." })
      .waitFor();
    assert.equal(state.submitted, 1);
    results.push(
      "Publication recovery: wallet-scoped drafts and consent isolation; five-minute final-preview expiry; unknown result locks across reload; original receipt recovery reaches share page without redeploying even if index repair fails",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    seedPaymentProjects(state);
    state.applyWithdrawals = true;
    await page.goto(base + "/app/payments");
    await page
      .getByRole("heading", { name: "Connect to see your funds." })
      .waitFor();
    assert.equal(
      state.requests.length,
      0,
      "Unconnected funds page makes no API requests",
    );
    await login(page, provider);
    await page
      .locator('[data-testid="payments-total-pending"]')
      .getByText("7.0", { exact: false })
      .waitFor();
    assert.match(
      await page.getByTestId("payments-total-locked").innerText(),
      /^10\.0/,
    );
    assert.match(
      await page.getByTestId("payments-total-withdrawn").innerText(),
      /^11\.0/,
    );
    await page.screenshot({ path: out + "/funds-desktop.png", fullPage: true });
    await page.getByLabel("Filter funds by role").selectOption("Client");
    assert.equal(await page.locator(".payment-projects tbody tr").count(), 1);
    assert.match(
      await page.locator(".payment-projects tbody tr").innerText(),
      /Fixture B/,
    );
    assert.match(
      await page.getByTestId("payments-total-pending").innerText(),
      /^7\.0/,
      "Filters do not change global summary scope",
    );
    await page.getByLabel("Filter funds by role").selectOption("all");
    await page.getByLabel("Filter funds activity").selectOption("withdrawal");
    assert.equal(await page.locator(".payment-activity tbody tr").count(), 1);
    state.receiptStatus = "NOT_FOUND";
    await page
      .getByRole("button", { name: "Check receipt", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Receipt not available in current RPC history" })
      .waitFor();
    assert.match(
      await page.getByTestId("payments-total-pending").innerText(),
      /^7\.0/,
    );
    state.receiptStatus = "SUCCESS";
    await page.getByLabel("Filter funds activity").selectOption("all");
    const aRow = page.locator(`.payment-projects tr[data-project-id="${A}"]`);
    await aRow
      .getByRole("button", { name: "Review withdrawal", exact: true })
      .click();
    const review = page.getByRole("region", { name: "Withdrawal review" });
    await review
      .getByRole("heading", { name: "Review this withdrawal" })
      .waitFor();
    assert.match(await review.innerText(), new RegExp(provider));
    assert.equal(
      await review
        .getByRole("button", { name: "Sign withdrawal", exact: true })
        .isDisabled(),
      true,
    );
    await review.getByRole("checkbox").check();
    await review
      .getByRole("button", { name: "Sign withdrawal", exact: true })
      .click();
    await review
      .getByRole("alert")
      .filter({ hasText: "Fixture signature rejected" })
      .waitFor();
    assert.equal(state.submitted, 0);
    assert.equal(state.orders.get(A).provider_pending, "40000000");
    const active = state.orders.get(A);
    active.provider_pending = "140000000";
    active.locked = "0";
    active.status = ["Completed"];
    active.stages[1].state = ["Settled"];
    active.stages[1].provider_amount = "100000000";
    active.stages[1].reason = ["Approved"];
    await review.getByRole("checkbox").check();
    await review
      .getByRole("button", { name: "Sign withdrawal", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Assigned balance or role changed" })
      .waitFor();
    assert.equal(state.submitted, 0);
    assert.equal(await review.getByRole("checkbox").isChecked(), false);
    await page.waitForFunction(() =>
      document
        .querySelector('[data-testid="payments-total-pending"]')
        ?.textContent.trim()
        .startsWith("17.0"),
    );
    await page.evaluate(() => (window.__fixtureReject = false));
    await review.getByRole("checkbox").check();
    await page.screenshot({
      path: out + "/withdrawal-review-desktop.png",
      fullPage: true,
    });
    await review
      .getByRole("button", { name: "Sign withdrawal", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Withdrawal confirmed. Project balances" })
      .waitFor();
    await page.waitForFunction(() =>
      document
        .querySelector('[data-testid="payments-total-pending"]')
        ?.textContent.trim()
        .startsWith("3.0"),
    );
    assert.deepEqual(state.lastPrepare, { method: "withdraw", id: A });
    assert.equal(state.orders.get(A).provider_pending, "0");
    assert.equal(state.orders.get(A).provider_withdrawn, "200000000");
    assert.match(
      await page.getByTestId("payments-total-withdrawn").innerText(),
      /^25\.0/,
    );
    const bRow = page.locator(`.payment-projects tr[data-project-id="${B}"]`);
    await bRow
      .getByRole("button", { name: "Review withdrawal", exact: true })
      .click();
    await review.getByRole("checkbox").check();
    await review
      .getByRole("button", { name: "Sign withdrawal", exact: true })
      .click();
    await page.waitForFunction(() =>
      document
        .querySelector('[data-testid="payments-total-pending"]')
        ?.textContent.trim()
        .startsWith("0.0"),
    );
    assert.equal(state.orders.get(B).status[0], "Terminated");
    assert.equal(state.orders.get(B).client_withdrawn, "80000000");
    assert.match(
      await page.getByTestId("payments-total-withdrawn").innerText(),
      /^28\.0/,
    );
    assert.equal(state.submitted, 2);
    assert.equal(
      await page
        .getByRole("button", { name: "Review withdrawal", exact: true })
        .count(),
      0,
    );
    results.push(
      "Funds: exact mixed developer/client totals; filters preserve total scope; indexed activity and unavailable receipts do not change balances; signature refusal preserves funds; changed balance requires renewed review; single-project service and terminal-refund withdrawals use existing method/id only",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    seedPaymentProjects(state);
    state.failList = true;
    await page.goto(base + "/app/payments");
    await login(page, provider);
    await page
      .getByRole("alert")
      .filter({ hasText: "Funds could not be refreshed" })
      .waitFor();
    assert.match(
      await page.getByTestId("payments-total-pending").innerText(),
      /^—/,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Review withdrawal", exact: true })
        .count(),
      0,
    );
    state.failList = false;
    state.unavailableOrders.add(B);
    await page
      .getByRole("button", { name: "Retry funds read", exact: true })
      .click();
    await page
      .getByText("Figures are known subtotals only", { exact: false })
      .waitFor();
    assert.match(
      await page.getByTestId("payments-total-pending").innerText(),
      /^4\.0/,
    );
    assert.equal(
      await page.locator(".unavailable-balances article").count(),
      1,
    );
    state.orders.get(A).config.token = "C" + "A".repeat(55);
    await page
      .getByRole("button", { name: "Refresh funds", exact: true })
      .click();
    await page
      .getByText("Project balances are unavailable.", { exact: false })
      .waitFor();
    assert.match(
      await page.getByTestId("payments-total-pending").innerText(),
      /^—/,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Review withdrawal", exact: true })
        .count(),
      0,
    );
    state.orders.get(A).config.token = manifest.token;
    state.unavailableOrders.clear();
    state.missingActivity.add(A);
    state.missingActivity.add(B);
    await page
      .getByRole("button", { name: "Refresh funds", exact: true })
      .click();
    await page.waitForFunction(() =>
      document
        .querySelector('[data-testid="payments-total-pending"]')
        ?.textContent.trim()
        .startsWith("7.0"),
    );
    await page
      .getByText("Activity coverage is incomplete:", { exact: false })
      .waitFor();
    await page
      .locator(`.payment-projects tr[data-project-id="${A}"]`)
      .getByRole("button", { name: "Review withdrawal", exact: true })
      .click();
    await page
      .getByRole("region", { name: "Withdrawal review" })
      .getByRole("checkbox")
      .check();
    await changeWallet(page, client);
    await page.waitForFunction(() =>
      document
        .querySelector('[data-testid="payments-total-pending"]')
        ?.textContent.trim()
        .startsWith("2.0"),
    );
    assert.equal(
      await page.getByRole("region", { name: "Withdrawal review" }).count(),
      0,
      "Old wallet review is removed synchronously",
    );
    assert.match(
      await page.getByTestId("payments-total-withdrawn").innerText(),
      /^10\.0/,
    );
    await changeWallet(page, resolver);
    await page.waitForFunction(() =>
      document
        .querySelector('[data-testid="payments-total-pending"]')
        ?.textContent.trim()
        .startsWith("0.0"),
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Review withdrawal", exact: true })
        .count(),
      0,
    );
    assert.match(
      await page.getByTestId("payments-total-locked").innerText(),
      /^10\.0/,
    );
    assert.equal(state.submitted, 0);
    results.push(
      "Funds coverage: initial index outage, partial reads, wrong asset and all-unavailable reads are not zero balances; missing activity does not hide valid balances; wallet switch removes prior confirmation; resolver cannot withdraw participant funds",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    seedPaymentProjects(state);
    state.applyWithdrawals = true;
    state.receiptError = true;
    await page.goto(base + "/app/payments");
    await login(page, provider);
    await page
      .locator(`.payment-projects tr[data-project-id="${A}"]`)
      .getByRole("button", { name: "Review withdrawal", exact: true })
      .click();
    const review = page.getByRole("region", { name: "Withdrawal review" });
    await review.getByRole("checkbox").check();
    await page.evaluate(() => (window.__fixtureReject = false));
    await review
      .getByRole("button", { name: "Sign withdrawal", exact: true })
      .click();
    await review
      .getByRole("alert")
      .filter({ hasText: "Fixture receipt query unavailable" })
      .waitFor();
    assert.equal(state.submitted, 1);
    await page.reload();
    await login(page, provider);
    const journal = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("accord.recovery")),
    );
    assert.equal(journal.pending.method, "withdraw");
    assert.equal(journal.pending.id, A);
    await page.waitForFunction(() =>
      document
        .querySelector('[data-testid="payments-total-pending"]')
        ?.textContent.trim()
        .startsWith("3.0"),
    );
    const button = page
      .locator(`.payment-projects tr[data-project-id="${B}"]`)
      .getByRole("button", { name: "Review withdrawal", exact: true });
    assert.equal(
      await button.isDisabled(),
      true,
      "Unknown transaction blocks another withdrawal",
    );
    state.receiptError = false;
    state.failRecord = true;
    await page
      .getByRole("button", { name: "Query original transaction", exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: "Confirmed on chain · index synchronization pending",
      })
      .waitFor();
    await page.waitForFunction(() =>
      document
        .querySelector('[data-testid="payments-total-withdrawn"]')
        ?.textContent.trim()
        .startsWith("15.0"),
    );
    state.failRecord = false;
    await page
      .getByRole("button", { name: "Retry index synchronization", exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: "Confirmed on chain · index synchronization pending",
      })
      .waitFor({ state: "detached" });
    assert.equal(state.submitted, 1);
    assert.equal(
      await page.evaluate(() => window.__fixtureSigns || 0),
      0,
      "Receipt/index recovery does not sign in the reloaded document",
    );
    results.push(
      "Withdrawal recovery: unknown receipt survives reload and blocks subsequent signing; original transaction confirmation updates chain-read balances; activity indexing failure is repaired without resending or signing again",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    seedPaymentProjects(state);
    state.applyWithdrawals = true;
    state.receiptStatus = "FAILED";
    await page.goto(base + "/app/payments");
    await login(page, provider);
    await page
      .locator(`.payment-projects tr[data-project-id="${A}"]`)
      .getByRole("button", { name: "Review withdrawal", exact: true })
      .click();
    const review = page.getByRole("region", { name: "Withdrawal review" });
    await review.getByRole("checkbox").check();
    await page.evaluate(() => (window.__fixtureReject = false));
    await review
      .getByRole("button", { name: "Sign withdrawal", exact: true })
      .click();
    await review
      .getByRole("alert")
      .filter({ hasText: "Transaction failed on chain" })
      .waitFor();
    assert.equal(state.orders.get(A).provider_pending, "40000000");
    assert.match(
      await page.getByTestId("payments-total-pending").innerText(),
      /^7\.0/,
    );
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("accord.recovery")).pending,
      ),
      null,
    );
    assert.equal(await review.getByRole("checkbox").isChecked(), false);
    assert.equal(state.submitted, 1);
    results.push(
      "Withdrawal failure: verified failed receipt preserves the original balance, clears only its pending identity and requires renewed review before any retry",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext();
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
    const order = state.orders.get(A);
    order.status = ["Active"];
    order.deposited = order.total;
    order.locked = order.total;
    order.stages[0].state = ["Active"];
    order.stages[0].activated_at = String(Math.floor(Date.now() / 1000));
    await page.goto(base + "/orders/" + A);
    await login(page, provider);
    await page
      .getByLabel("Description and reasoning")
      .fill("Private delivery draft to clear");
    // Persist a real project draft via the existing draft store through the UI.
    await nav(page, "/app/projects/new");
    await page
      .getByRole("heading", { name: "Start with a clear agreement." })
      .waitFor();
    await page.getByRole("button", { name: "Use this template →" }).click();
    await page.getByLabel("Project name", { exact: true }).waitFor();
    const retained = await page.evaluate(() => {
      const entries = Object.entries(localStorage).filter(([key]) =>
        key.startsWith("accord.project-drafts.v1:"),
      );
      return Object.fromEntries(entries);
    });
    assert.ok(Object.keys(retained).length > 0);
    await nav(page, "/orders/" + A);
    await page
      .getByLabel("Description and reasoning")
      .fill("Private delivery draft to clear");
    const menu = page.getByRole("button", { name: /Wallet menu/ });
    await menu.click();
    const panel = page.getByRole("region", { name: "Wallet account" });
    await panel.getByText(provider, { exact: true }).waitFor();
    await panel.getByRole("button", { name: "Copy address" }).click();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      provider,
    );
    await page.keyboard.press("Escape");
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
    await menu.click();
    await page.locator("h1").click();
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
    await menu.click();
    await page.screenshot({
      path: out + "/wallet-menu-desktop.png",
      fullPage: true,
    });
    await panel.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.getByRole("button", { name: /^Connect wallet ↗$/ }).waitFor();
    await page
      .getByText("Connect a participant wallet to take action.")
      .waitFor();
    assert.equal(await page.getByLabel("Description and reasoning").count(), 0);
    await login(page, provider);
    assert.equal(
      await page.getByLabel("Description and reasoning").inputValue(),
      "",
    );
    assert.deepEqual(
      await page.evaluate(() =>
        Object.fromEntries(
          Object.entries(localStorage).filter(([key]) =>
            key.startsWith("accord.project-drafts.v1:"),
          ),
        ),
      ),
      retained,
    );
    assert.ok(
      state.requests.some(
        (r) => r.path === "/logout" && r.auth && r.method === "POST",
      ),
    );
    await page.getByRole("button", { name: /Wallet menu/ }).click();
    await page
      .getByRole("button", { name: "Switch wallet", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Select the account and Testnet in Freighter" })
      .waitFor();
    assert.equal(state.submitted, 0);
    results.push(
      "Wallet menu: full address/copy, Escape/outside close, sign out clears private drafts and access, retains project drafts, revokes only current session; switch explains extension account selection",
    );
    await ctx.close();
  }
  {
    const pending = {
      hash: "a".repeat(64),
      address: provider,
      id: A,
      method: "withdraw",
      expires: Date.now() + 180000,
    };
    const { ctx, page, state } = await fixtureContext({ pending });
    state.failLogout = true;
    await page.goto(base + "/app");
    await login(page, provider);
    const before = await page.evaluate(() =>
      localStorage.getItem("accord.recovery"),
    );
    await page.getByRole("button", { name: /Wallet menu/ }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Server revocation is unconfirmed" })
      .waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: /^Connect wallet ↗$/ })
        .isEnabled(),
      true,
    );
    assert.equal(
      await page.evaluate(() => localStorage.getItem("accord.recovery")),
      before,
    );
    assert.equal(state.submitted, 0);
    results.push(
      "Logout service failure: immediate local sign-out, explicit revocation uncertainty, original pending transaction and recovery journal retained without resubmission",
    );
    await ctx.close();
  }
  {
    const { ctx, page, state } = await fixtureContext({ address: client });
    await page.clock.install();
    const order = state.orders.get(A),
      epoch = Math.floor(Date.now() / 1000);
    order.status = ["Active"];
    order.deposited = order.total;
    order.locked = order.total;
    order.stages[0].state = ["Submitted"];
    order.stages[0].submitted_at = String(epoch);
    order.stages[0].activated_at = String(epoch);
    order.stages[0].delivery_hash = "d".repeat(64); // Deliberately unreadable material.
    await page.goto(base + "/orders/" + A);
    await login(page, client);
    await page.locator(".verified").first().waitFor();
    const approve = page.getByRole("button", { name: /Approve milestone/ });
    assert.equal(await approve.isEnabled(), true); // Characterizes a reported gap; no signing.
    const at = async (second) => {
      await page.clock.setFixedTime(new Date(second * 1000));
      await page.clock.runFor(1100);
    };
    await at(epoch + 86399);
    assert.equal(await approve.isEnabled(), true);
    await at(epoch + 86400);
    assert.equal(await approve.isDisabled(), true);
    assert.equal(
      await page.getByRole("button", { name: "Save & raise dispute" }).count(),
      0,
    );
    await changeWallet(page, provider);
    await page.getByRole("button", { name: /Settle after review/ }).waitFor();
    assert.equal(state.submitted, 0);
    assert.equal(order.provider_pending, "0");
    // Delivery cutoff includes grace, with strict > for client termination.
    order.stages[0].state = ["Active"];
    await changeWallet(page, client);
    await page.locator(".verified").first().waitFor();
    await at(epoch + 172800);
    assert.equal(
      await page.getByRole("button", { name: /Terminate overdue/ }).count(),
      0,
    );
    await at(epoch + 172801);
    await page.getByRole("button", { name: /Terminate overdue/ }).waitFor();
    await changeWallet(page, provider);
    await page
      .getByRole("button", { name: /Save & submit delivery/ })
      .waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: /Save & submit delivery/ })
        .isDisabled(),
      true,
    );
    await page.getByLabel("Material type").selectOption("dispute");
    assert.equal(
      await page
        .getByRole("button", { name: "Save & raise dispute" })
        .isEnabled(),
      true,
    );
    // Frozen dispute: only resolver can preview/sign a bounded allocation.
    order.status = ["Disputed"];
    await at(epoch + 172810); // A fresh read must have a distinct observation time.
    await refreshOrder(page);
    assert.equal(await page.getByLabel("Description and reasoning").count(), 0);
    await changeWallet(page, resolver);
    const allocation = page.getByLabel(/Provider allocation/);
    await allocation.fill("4");
    await page
      .getByText(
        "Current stage: provider 4.0, client 6.0 DemoUSD. Total refund including future stages: 16.0 DemoUSD.",
        { exact: true },
      )
      .waitFor();
    await allocation.fill("11");
    assert.equal(
      await page
        .getByRole("button", { name: /Save & sign final resolution/ })
        .isDisabled(),
      true,
    );
    assert.equal(
      await page
        .getByRole("button", {
          name: /Terminate overdue|Approve milestone|Settle after review/,
        })
        .count(),
      0,
    );
    assert.equal(state.submitted, 0);
    results.push(
      "Lifecycle desktop characterization: exact review/delivery boundaries, role-specific actions, no automatic settlement, overdue dispute still permitted, disputed actions frozen and resolver allocation bounded; unreadable-delivery approval remains a documented gap",
    );
    await ctx.close();
  }
  assert.deepEqual(pageErrors, []);
  verifyBoundSource();
  writeFileSync(
    out + "/results.json",
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        source_aggregate: sourceReport?.source_aggregate,
        mode: "isolated production UI; all API and wallet responses are fixtures",
        results,
        pageErrors,
        blockedExternalRequests: unexpected.length,
        realTransactions: 0,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    JSON.stringify({ results, pageErrors, realTransactions: 0 }, null, 2),
  );
} catch (error) {
  const pages = browser.contexts().flatMap((c) => c.pages());
  if (pages.length)
    await pages
      .at(-1)
      .screenshot({ path: out + "/failure.png", fullPage: true })
      .catch(() => {});
  writeFileSync(
    out + "/failure.json",
    JSON.stringify({ results, error: String(error), pageErrors }, null, 2),
  );
  throw error;
} finally {
  await browser.close();
}

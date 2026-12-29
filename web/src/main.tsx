import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import { display } from "../../shared/amounts.ts";
import { NETWORK } from "../../shared/network.ts";
import { api, setSession, endSession } from "./lib/api.ts";
import WalletMenu from "./components/WalletMenu.tsx";
import { short, txLink } from "./lib/format.ts";
import { loadWallet } from "./lib/wallet.ts";
import "./style.css";
import Home from "./pages/Home.tsx";
import { followInternalLink } from "./navigation.ts";
import { drafts } from "./lib/drafts.ts";
import { projectPath, resolveRoute } from "./routes.ts";
import { Boundaries } from "./components/PublicCommon.tsx";
import ErrorBoundary from "./components/ErrorBoundary.tsx";
import RecoveryPanel from "./components/RecoveryPanel.tsx";
import {
  RecoveryJournal,
  synchronizeJob,
  type Pending,
  type SyncJob,
} from "./lib/recovery.ts";
import { validateConfig } from "./lib/config.ts";
const Demo = lazy(() => import("./pages/Demo.tsx"));
const Verify = lazy(() => import("./pages/Verify.tsx"));
const Overview = lazy(() => import("./pages/Overview.tsx"));
const Payments = lazy(() => import("./pages/Payments.tsx"));
const Projects = lazy(() => import("./pages/Projects.tsx"));
const Create = lazy(() => import("./pages/Create.tsx"));
const Templates = lazy(() => import("./pages/Templates.tsx"));
const Drafts = lazy(() => import("./pages/Drafts.tsx"));
const Published = lazy(() => import("./pages/Published.tsx"));
const Order = lazy(() => import("./pages/Order.tsx"));
function App() {
  const [journal] = useState(() => new RecoveryJournal());
  const recovery = useSyncExternalStore(journal.subscribe, journal.snapshot);
  const pending = recovery.pending;
  const transactionLock = useRef(false);
  const recovering = useRef(new Set<string>());
  const configRequest = useRef<{
    generation: number;
    controller?: AbortController;
  }>({ generation: 0 });
  const [wallet, setWallet] = useState(""),
    [config, setConfig] = useState<any>(null),
    [configStatus, setConfigStatus] = useState<
      "idle" | "loading" | "ready" | "error"
    >("idle"),
    [configError, setConfigError] = useState(""),
    [page, setPage] = useState(location.pathname),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [refresh, setRefresh] = useState(0);
  const walletRef = useRef(wallet);
  const authGeneration = useRef(0);
  const [authEpoch, setAuthEpoch] = useState(0);
  walletRef.current = wallet;
  function leaveWallet(switchWallet: boolean, automatic = false) {
    if (
      !automatic &&
      !window.dispatchEvent(
        new Event("accord:before-navigate", { cancelable: true }),
      )
    )
      return;
    const generation = ++authGeneration.current;
    const revoke = endSession();
    walletRef.current = "";
    setWallet("");
    setAuthEpoch((x) => x + 1);
    setError("");
    const message = automatic
      ? "Wallet changed. Connect again to refresh permissions."
      : switchWallet
        ? "Signed out. Select the account and Testnet in Freighter, then connect again."
        : "Signed out. Local project drafts and transaction recovery records are retained.";
    setNotice(message);
    setRefresh((x) => x + 1);
    void revoke.catch(() => {
      if (authGeneration.current === generation)
        setNotice(
          message +
            " Server revocation is unconfirmed; the previous server session may remain valid until its one-hour expiry.",
        );
    });
  }
  async function loadConfig() {
    configRequest.current.controller?.abort();
    const generation = ++configRequest.current.generation;
    const controller = new AbortController();
    configRequest.current.controller = controller;
    setConfig(null);
    setConfigStatus("loading");
    setConfigError("");
    try {
      const c = validateConfig(
        await api("/config", undefined, { signal: controller.signal }),
      );
      if (configRequest.current.generation !== generation)
        throw Error(
          "Deployment configuration request cancelled by a newer context",
        );
      if (configRequest.current.generation === generation) {
        setConfig(c);
        setConfigStatus("ready");
      }
      return c;
    } catch (e) {
      if (configRequest.current.generation === generation) {
        setConfigStatus("error");
        setConfigError((e as Error).message);
      }
      throw e;
    }
  }
  const go = (p: string) => {
    if (
      !window.dispatchEvent(
        new Event("accord:before-navigate", { cancelable: true }),
      )
    )
      return;
    history.pushState({}, "", p);
    setPage(new URL(p, location.href).pathname);
    if (location.hash)
      requestAnimationFrame(() =>
        document.getElementById(location.hash.slice(1))?.scrollIntoView(),
      );
    setError("");
  };
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (location.hash)
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
      else window.scrollTo(0, 0);
    });
    return () => cancelAnimationFrame(frame);
  }, [page]);
  useEffect(() => {
    const cb = () => setPage(location.pathname);
    addEventListener("popstate", cb);
    return () => removeEventListener("popstate", cb);
  }, []);
  useEffect(() => {
    if (
      ["create", "draft", "order"].includes(resolveRoute(page).kind) &&
      configStatus === "idle"
    )
      void loadConfig().catch(() => {});
    if (["/", "/demo", "/verify"].includes(page)) {
      configRequest.current.controller?.abort();
      configRequest.current.generation++;
      if (configStatus === "loading") setConfigStatus("idle");
    }
  }, [page]);
  useEffect(() => () => configRequest.current.controller?.abort(), []);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (
        event.key === "accord.recovery" ||
        event.key === "accord.pending" ||
        event.key === null
      )
        journal.reload();
    };
    addEventListener("storage", changed);
    return () => removeEventListener("storage", changed);
  }, [journal]);
  useEffect(() => {
    const timer = setInterval(async () => {
      if (!wallet) return;
      try {
        const { getAddress, getNetworkDetails } = await loadWallet();
        const [a, n] = await Promise.all([getAddress(), getNetworkDetails()]);
        if (walletRef.current !== wallet) return;
        if (a.address !== wallet || n.networkPassphrase !== NETWORK) {
          leaveWallet(false, true);
        }
      } catch {
        /* A temporarily unavailable extension does not change permissions. Signing rechecks it. */
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [wallet]);
  async function connect() {
    const generation = ++authGeneration.current;
    setBusy(true);
    setError("");
    try {
      await loadConfig();
      const { isConnected, requestAccess, getNetworkDetails, signMessage } =
        await loadWallet();
      const ext = await Promise.race([
        isConnected(),
        new Promise<{ isConnected: boolean }>((resolve) =>
          setTimeout(() => resolve({ isConnected: false }), 4000),
        ),
      ]);
      if (!ext.isConnected)
        throw Error(
          "Freighter extension not detected. Open this app in a browser with Freighter installed and select Testnet.",
        );
      const a = await requestAccess();
      if (a.error || !a.address)
        throw Error(
          a.error?.message || "Install and unlock Freighter to connect",
        );
      const n = await getNetworkDetails();
      if (n.networkPassphrase !== NETWORK)
        throw Error("Switch your wallet to Stellar Testnet");
      const c = await api("/challenge", { address: a.address });
      setNotice(
        "Sign a one-time login message. This grants document access only.",
      );
      const s = await signMessage(c.message, {
        address: a.address,
        networkPassphrase: NETWORK,
      });
      if (s.error || !s.signedMessage || s.signerAddress !== a.address)
        throw Error(s.error?.message || "Login signature rejected");
      const sig =
        typeof s.signedMessage === "string"
          ? s.signedMessage
          : btoa(String.fromCharCode(...s.signedMessage));
      const login = await api("/login", { nonce: c.nonce, signature: sig });
      if (generation !== authGeneration.current)
        throw Error("Wallet session changed; connect again");
      setSession(login.token);
      walletRef.current = a.address;
      setWallet(a.address);
      setNotice("Connected to Testnet");
      setRefresh((x) => x + 1);
    } catch (e) {
      if (generation === authGeneration.current) setError((e as Error).message);
    } finally {
      if (generation === authGeneration.current) setBusy(false);
    }
  }
  async function retryJob(job: SyncJob) {
    if (recovering.current.has(job.hash)) return;
    recovering.current.add(job.hash);
    setBusy(true);
    try {
      await synchronizeJob(journal, job, walletRef.current, (path, body) => {
        if (walletRef.current !== job.address)
          throw Error(
            "Wallet changed; reconnect the original wallet before recovery",
          );
        return api(path, body);
      });
      setRefresh((x) => x + 1);
    } finally {
      recovering.current.delete(job.hash);
      setBusy(false);
    }
  }
  async function confirmed(p: Pending, r: any) {
    let id = p.id;
    if (p.method === "deploy") {
      id = r.returnValue;
      if (typeof id !== "string")
        throw Error("Contract address missing from confirmed deployment");
    }
    journal.confirmed(p, id);
    let draftWarning = "";
    if (id && p.method === "deploy" && p.draftId && p.snapshot) {
      try {
        drafts.publication(p.address, p.draftId, p.snapshot, {
          contract: id,
          tx: p.hash,
        });
      } catch (e) {
        draftWarning =
          "Chain confirmation is recorded; local draft receipt needs attention: " +
          (e as Error).message;
      }
    }
    setRefresh((x) => x + 1);
    if (id && p.method === "deploy")
      go(p.draftId ? projectPath(id) + "/share" : projectPath(id));
    const job = journal.state.jobs.find((j) => j.hash === p.hash);
    if (job) {
      try {
        await retryJob(job);
      } catch (e) {
        return (
          draftWarning +
          " Confirmed on chain. Index repair retained: " +
          (e as Error).message
        );
      }
    }
    return draftWarning;
  }
  function releaseDraft(p: Pick<Pending, "address" | "draftId" | "snapshot">) {
    if (p.draftId && p.snapshot)
      drafts.publication(p.address, p.draftId, p.snapshot, null);
  }
  async function check(p = pending) {
    if (!p) return;
    const r = await api("/transactions/" + p.hash);
    if (r.status === "SUCCESS") {
      const warning = await confirmed(p, r);
      setNotice(
        "Confirmed on chain: " + p.method + (warning ? ". " + warning : ""),
      );
    } else if (r.status === "FAILED") {
      journal.clearPending(p.hash);
      releaseDraft(p);
      throw Error("Transaction failed on chain");
    } else if (
      r.status === "NOT_FOUND" &&
      Number(r.latestLedgerCloseTime) * 1000 > p.expires &&
      Number(r.oldestLedgerCloseTime) * 1000 < p.expires - 180000
    ) {
      journal.clearPending(p.hash);
      releaseDraft(p);
      setNotice(
        "Original transaction expired without inclusion. You may prepare a new transaction.",
      );
    } else
      setNotice(
        "Result pending confirmation. Query this original transaction before any new action.",
      );
  }
  async function recoverPublication(draftId: string) {
    const owner = walletRef.current;
    if (!owner) throw Error("Connect the publishing wallet first");
    const draft = drafts.read(owner).drafts.find((d) => d.id === draftId);
    const publication = draft?.publication;
    if (!publication?.tx)
      throw Error(
        "No transaction hash was saved for this publication. Preserve the draft and inspect the transaction recovery panel before any new deployment.",
      );
    if (journal.state.pending?.hash === publication.tx) {
      await check(journal.state.pending);
      return;
    }
    const receipt = await api("/transactions/" + publication.tx);
    if (walletRef.current !== owner)
      throw Error("Wallet changed during publication recovery");
    if (receipt.status === "SUCCESS") {
      const id = receipt.returnValue;
      if (typeof id !== "string" || !/^C[A-Z2-7]{55}$/.test(id))
        throw Error("Confirmed deployment address is unavailable");
      const current = await api("/orders/" + id);
      if (
        walletRef.current !== owner ||
        current.order.config.provider !== owner ||
        current.order.config.terms_hash !== publication.termsHash
      )
        throw Error(
          "The receipt does not match this draft and publishing wallet",
        );
      drafts.publication(owner, draftId, publication.termsHash, {
        contract: id,
        tx: publication.tx,
      });
      go(projectPath(id) + "/share");
    } else if (receipt.status === "FAILED") {
      releaseDraft({
        address: owner,
        draftId,
        snapshot: publication.termsHash,
      });
      setNotice(
        "The original publication failed on chain. Your saved draft can be edited again.",
      );
    } else
      setNotice(
        "The original publication is not confirmed. Keep this draft locked and query the same transaction again.",
      );
  }
  async function transact(
    method: string,
    data: any = {},
    snapshot?: string,
    ui?: { draftId: string },
  ) {
    if (
      transactionLock.current ||
      journal.state.pending ||
      journal.state.issue
    ) {
      if (ui?.draftId && journal.state.pending?.draftId !== ui.draftId)
        releaseDraft({ address: wallet, draftId: ui.draftId, snapshot });
      throw Error("An earlier transaction is pending; check its result first");
    }
    if (!wallet) throw Error("Connect your wallet");
    transactionLock.current = true;
    setBusy(true);
    setError("");
    let recorded = false;
    const generation = authGeneration.current;
    try {
      journal.assertWritable();
      await loadConfig();
      const { getAddress, getNetworkDetails, signTransaction } =
        await loadWallet();
      const a = await getAddress(),
        n = await getNetworkDetails();
      if (a.address !== wallet || n.networkPassphrase !== NETWORK)
        throw Error("Wallet or network changed. Reconnect.");
      setNotice("Preparing and simulating…");
      const prepared = await api("/prepare", {
        method,
        ...data,
        ...(snapshot ? { hash: snapshot } : {}),
      });
      if (
        !Number.isSafeInteger(prepared.expires) ||
        prepared.expires <= Date.now()
      )
        throw Error(
          "Prepared transaction expiry missing or elapsed. Prepare again before signing.",
        );
      if (walletRef.current !== wallet)
        throw Error("Wallet changed before signing. Reconnect.");
      setNotice(
        `Waiting for your signature · maximum fee ${display(prepared.fee)} XLM`,
      );
      const signed = await signTransaction(prepared.xdr, {
        address: wallet,
        networkPassphrase: NETWORK,
      });
      if (
        signed.error ||
        !signed.signedTxXdr ||
        signed.signerAddress !== wallet
      )
        throw Error(signed.error?.message || "Signature rejected");
      if (generation !== authGeneration.current || walletRef.current !== wallet)
        throw Error(
          "Wallet session changed before submission. Reconnect and prepare again.",
        );
      const p: Pending = {
        hash: prepared.hash,
        address: wallet,
        id: data.id,
        snapshot,
        method,
        expires: prepared.expires,
        ...(ui?.draftId ? { draftId: ui.draftId } : {}),
      };
      recorded = true;
      journal.setPending(p);
      if (p.draftId && snapshot) {
        try {
          drafts.publication(wallet, p.draftId, snapshot, { tx: p.hash });
        } catch {
          /* The original transaction journal remains authoritative; keep the publication lock. */
        }
      }
      setNotice("Submitted. Waiting for on-chain confirmation…");
      await api("/submit", { xdr: signed.signedTxXdr });
      for (let i = 0; i < 24; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const r = await api("/transactions/" + p.hash);
        if (r.status === "SUCCESS") {
          const warning = await confirmed(p, r);
          setNotice(
            "Confirmed on chain: " + method + (warning ? ". " + warning : ""),
          );
          return "confirmed";
        }
        if (r.status === "FAILED") {
          journal.clearPending(p.hash);
          releaseDraft(p);
          throw Error("Transaction failed on chain");
        }
      }
      setNotice("Result pending confirmation. Do not repeat this operation.");
      return "pending";
    } catch (e) {
      if (!recorded && ui?.draftId)
        releaseDraft({ address: wallet, draftId: ui.draftId, snapshot });
      setNotice(
        journal.state.pending
          ? "Result pending confirmation. Query the original transaction before any new action."
          : recorded
            ? "Check the original transaction and any retained recovery tasks before retrying."
            : "No transaction was submitted. Review the error before preparing another transaction.",
      );
      throw e;
    } finally {
      transactionLock.current = false;
      setBusy(false);
    }
  }
  async function run(fn: () => Promise<any>) {
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const route = resolveRoute(page);
  const id = route.kind === "order" || route.kind === "share" ? route.id : null;
  const confirming = route.kind === "order" && route.confirming;
  const workspace = [
    "overview",
    "payments",
    "projects",
    "create",
    "order",
    "draft",
    "drafts",
    "templates",
    "share",
  ].includes(route.kind);
  return (
    <div
      className={workspace ? "workspace-app" : "public-app"}
      onClick={(event) => followInternalLink(event, go)}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className="network">
        <span className="dot" /> STELLAR TESTNET{" "}
        <span>DemoUSD is a test token. No real money or redemption value.</span>
      </div>
      <header className={workspace ? "workspace-header" : "public-header"}>
        <a className="brand" href={workspace ? "/app" : "/"}>
          <span className="brandmark">
            a<span>↗</span>
          </span>
          AccordPay<span className="cn">约付</span>
        </a>
        {workspace ? (
          <div className="workspace-heading-label">PROJECT WORKSPACE</div>
        ) : (
          <nav aria-label="Main navigation">
            <a href="/" aria-current={page === "/" ? "page" : undefined}>
              Product
            </a>
            <a href="/#how-it-works">How it works</a>
            <a href="/app">Open workspace →</a>
          </nav>
        )}
        {workspace && (
          <a className="button-link workspace-create" href="/app/projects/new">
            ＋ Create project
          </a>
        )}
        {wallet && (
          <button
            className="secondary"
            disabled={busy || !!pending || !!recovery.issue}
            onClick={() => run(() => transact("enable_asset"))}
          >
            Enable DemoUSD
          </button>
        )}
        {wallet ? (
          <WalletMenu
            key={wallet}
            address={wallet}
            busy={busy}
            onLeave={leaveWallet}
          />
        ) : (
          <button
            className="wallet"
            disabled={busy}
            onClick={() => run(connect)}
          >
            Connect wallet <span>↗</span>
          </button>
        )}
      </header>
      <div className={workspace ? "workspace-shell" : undefined}>
        {workspace && (
          <aside className="workspace-sidebar">
            <p className="eyebrow">WORKSPACE</p>
            <nav aria-label="Workspace navigation">
              <a
                href="/app"
                className={route.kind === "overview" ? "selected" : ""}
                aria-current={route.kind === "overview" ? "page" : undefined}
              >
                <span aria-hidden="true">◫</span> Overview
              </a>
              <a
                href="/app/projects"
                className={
                  ["projects", "order", "create", "share"].includes(route.kind)
                    ? "selected"
                    : ""
                }
                aria-current={route.kind === "projects" ? "page" : undefined}
              >
                <span aria-hidden="true">▤</span> Projects
              </a>
              <a
                href="/app/payments"
                className={route.kind === "payments" ? "selected" : ""}
                aria-current={route.kind === "payments" ? "page" : undefined}
              >
                <span aria-hidden="true">⇄</span> Funds
              </a>
              <a
                href="/app/drafts"
                className={
                  ["drafts", "draft"].includes(route.kind) ? "selected" : ""
                }
                aria-current={route.kind === "drafts" ? "page" : undefined}
              >
                <span aria-hidden="true">▱</span> Drafts
              </a>
              <a
                href="/app/templates"
                className={route.kind === "templates" ? "selected" : ""}
                aria-current={route.kind === "templates" ? "page" : undefined}
              >
                <span aria-hidden="true">⊞</span> Templates
              </a>
            </nav>
            <div className="sidebar-note">
              <p>
                Agree the work.
                <br />
                Follow every milestone.
              </p>
              <small>Full escrow · staged settlement</small>
            </div>
            <nav
              className="workspace-resources"
              aria-label="Workspace resources"
            >
              <a href="/">About AccordPay ↗</a>
              <a href="/demo">Example walkthrough ↗</a>
              <a href="/verify">Transparency & verification ↗</a>
            </nav>
          </aside>
        )}
        <main
          id="main-content"
          className={workspace ? "workspace-main" : undefined}
        >
          {error && (
            <div role="alert" className="alert">
              {error}
              <button onClick={() => setError("")}>×</button>
            </div>
          )}
          {notice && (
            <div role="status" className="notice">
              {notice}
            </div>
          )}
          <RecoveryPanel
            journal={journal}
            state={recovery}
            wallet={wallet}
            busy={busy}
            check={() => check()}
            retry={retryJob}
            run={run}
          />
          {(route.kind === "create" ||
            route.kind === "draft" ||
            route.kind === "order") && (
            <section aria-label="Deployment service" className="service-state">
              {configStatus === "loading" && (
                <p role="status">Loading Testnet deployment configuration…</p>
              )}
              {configStatus === "error" && (
                <div role="alert" className="alert">
                  Deployment service unavailable: {configError}
                </div>
              )}
              {configStatus !== "ready" && (
                <button
                  className="secondary"
                  disabled={configStatus === "loading"}
                  onClick={() => {
                    void loadConfig().catch(() => {});
                  }}
                >
                  Retry deployment configuration
                </button>
              )}
            </section>
          )}
          <ErrorBoundary key={authEpoch} resetKey={page}>
            <Suspense fallback={<p role="status">Loading page…</p>}>
              {page === "/" ? (
                <Home />
              ) : page === "/demo" ? (
                <Demo />
              ) : page === "/verify" ? (
                <Verify />
              ) : route.kind === "overview" ? (
                <Overview
                  {...{ wallet, refresh, setRefresh, go, run, connect, busy }}
                />
              ) : route.kind === "payments" ? (
                <Payments
                  key={wallet}
                  {...{
                    wallet,
                    config,
                    refresh,
                    setRefresh,
                    go,
                    run,
                    connect,
                    transact,
                    busy: busy || !!pending || !!recovery.issue,
                  }}
                />
              ) : route.kind === "templates" ? (
                <Templates {...{ wallet, go, run }} />
              ) : route.kind === "drafts" ? (
                <Drafts key={wallet} {...{ wallet, go, run }} />
              ) : route.kind === "share" ? (
                <Published {...{ id, wallet, refresh }} />
              ) : route.kind === "create" || route.kind === "draft" ? (
                <Create
                  {...{
                    draftId: route.kind === "draft" ? route.draftId : undefined,
                    recoverPublication,
                    connect,
                    go,
                    wallet,
                    config,
                    busy: busy || !!pending || !!recovery.issue,
                    run,
                    transact,
                  }}
                />
              ) : id ? (
                <Order
                  {...{
                    id,
                    wallet,
                    config,
                    refresh,
                    setRefresh,
                    go,
                    confirming,
                    tab: route.kind === "order" ? route.tab : "overview",
                    busy: busy || !!pending || !!recovery.issue,
                    run,
                    transact,
                  }}
                />
              ) : route.kind === "projects" ? (
                <Projects {...{ wallet, refresh, go, run }} />
              ) : (
                <section className="empty">
                  <h1>Page not found</h1>
                  <a href="/">Return home</a>
                </section>
              )}
            </Suspense>
          </ErrorBoundary>
          <Boundaries />
        </main>
      </div>
      <footer>
        <span>Agree first. Deliver with confidence.</span>
        <div className="footer-links">
          <a href="/demo">Example</a>
          <a href="/verify">Transparency & verification</a>
          <span>0% platform fee · Testnet only</span>
        </div>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);

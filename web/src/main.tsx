import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  requestAccess,
  isConnected,
  getAddress,
  getNetworkDetails,
  signMessage,
  signTransaction,
} from "@stellar/freighter-api";
import {
  canonical,
  digest,
  validateTerms,
  matchTerms,
  units,
  display,
  type Terms,
  type Material,
} from "../../shared/snapshot.ts";
import { state, NETWORK, read } from "../../shared/chain.ts";
import "./style.css";
type Pending = {
  hash: string;
  address: string;
  id?: string;
  snapshot?: string;
  method: string;
  expires: number;
};
const short = (s: string) => (s ? `${s.slice(0, 7)}…${s.slice(-6)}` : "—");
const time = (s: any) =>
  s && s !== "0"
    ? new Date(Number(s) * 1000).toLocaleString() +
      " / " +
      new Date(Number(s) * 1000).toISOString()
    : "Not started";
const txLink = (h: string) => `https://stellar.expert/explorer/testnet/tx/${h}`;
const viewStatus = (o: any) =>
  state(o.status) === "Published" &&
  Math.floor(Date.now() / 1000) > Number(o.config.offer_expires_at)
    ? "Expired"
    : state(o.status);
function nextAction(o: any, wallet: string) {
  const status = viewStatus(o),
    c = o.config,
    s = o.stages[o.current],
    now = Math.floor(Date.now() / 1000);
  const when = (n: number) => new Date(n * 1000).toLocaleString();
  if (status === "Expired") return "Offer expired · no payment available";
  if (status === "Published")
    return "Client funds by " + when(Number(c.offer_expires_at));
  if (status === "Disputed")
    return "Resolver decision pending · no response deadline";
  if (status === "Active") {
    if (state(s.state) === "Submitted") {
      const due = Number(s.submitted_at) + Number(c.review_duration);
      return now >= due
        ? "Provider can settle after review"
        : "Client reviews by " + when(due);
    }
    const cutoff =
      Number(s.activated_at) +
      Number(c.stages[o.current].delivery_duration) +
      Number(c.grace_duration);
    return now > cutoff
      ? "Client can terminate overdue"
      : "Provider delivers by " + when(cutoff);
  }
  const pending =
    wallet === c.provider
      ? o.provider_pending
      : wallet === c.client
        ? o.client_pending
        : "0";
  return BigInt(pending) > 0n
    ? "Your settled funds are ready to withdraw"
    : "Closed · no further action";
}
let session = "";
async function api(path: string, body?: unknown) {
  const r = await fetch("/api" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: "Bearer " + session } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  let j;
  try {
    j = await r.json();
  } catch {
    throw Error(
      "Document and order services are unavailable. Known orders can still be read from Testnet.",
    );
  }
  if (!r.ok) throw Error(j.error || "Request failed");
  return j;
}
function App() {
  const [wallet, setWallet] = useState(""),
    [config, setConfig] = useState<any>(null),
    [page, setPage] = useState(location.pathname),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState<Pending | null>(() =>
      JSON.parse(localStorage.getItem("accord.pending") || "null"),
    ),
    [refresh, setRefresh] = useState(0);
  const go = (p: string) => {
    history.pushState({}, "", p);
    setPage(p);
    setError("");
  };
  useEffect(() => {
    const cb = () => setPage(location.pathname);
    addEventListener("popstate", cb);
    api("/config")
      .then(setConfig)
      .catch((e) => setError(e.message));
    return () => removeEventListener("popstate", cb);
  }, []);
  useEffect(() => {
    const timer = setInterval(async () => {
      if (!wallet) return;
      const a = await getAddress();
      if (a.address !== wallet) {
        session = "";
        setWallet("");
        setNotice("Wallet changed. Connect again to refresh permissions.");
        setRefresh((x) => x + 1);
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [wallet]);
  async function connect() {
    setBusy(true);
    setError("");
    try {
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
      session = login.token;
      setWallet(a.address);
      setNotice("Connected to Testnet");
      setRefresh((x) => x + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function confirmed(p: Pending, r: any) {
    let id = p.id;
    const warnings: string[] = [];
    if (p.method === "deploy") {
      id = r.returnValue;
      if (typeof id !== "string")
        throw Error("Contract address missing from confirmed deployment");
    }
    if (id && p.snapshot) {
      try {
        await api("/sync", { id, hash: p.snapshot, tx: p.hash });
      } catch (e) {
        warnings.push(
          "Document index sync failed; use Recover index. " +
            (e as Error).message,
        );
      }
    }
    if (id) {
      try {
        await api("/record", { id, tx: p.hash });
      } catch (e) {
        warnings.push("Activity index needs recovery. " + (e as Error).message);
      }
    }
    localStorage.removeItem("accord.pending");
    setPending(null);
    setRefresh((x) => x + 1);
    if (id && p.method === "deploy") go("/orders/" + id);
    return warnings.join(" ");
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
      localStorage.removeItem("accord.pending");
      setPending(null);
      throw Error("Transaction failed on chain");
    } else if (
      r.status === "NOT_FOUND" &&
      Number(r.latestLedgerCloseTime) * 1000 > p.expires &&
      Number(r.oldestLedgerCloseTime) * 1000 < p.expires - 180000
    ) {
      localStorage.removeItem("accord.pending");
      setPending(null);
      setNotice(
        "Original transaction expired without inclusion. You may prepare a new transaction.",
      );
    } else
      setNotice(
        "Result pending confirmation. Query this original transaction before any new action.",
      );
  }
  async function transact(method: string, data: any = {}, snapshot?: string) {
    if (pending)
      throw Error("An earlier transaction is pending; check its result first");
    if (!wallet) throw Error("Connect your wallet");
    const a = await getAddress(),
      n = await getNetworkDetails();
    if (a.address !== wallet || n.networkPassphrase !== NETWORK)
      throw Error("Wallet or network changed. Reconnect.");
    setBusy(true);
    setError("");
    try {
      setNotice("Preparing and simulating…");
      const prepared = await api("/prepare", {
        method,
        ...data,
        ...(snapshot ? { hash: snapshot } : {}),
      });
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
      const p: Pending = {
        hash: prepared.hash,
        address: wallet,
        id: data.id,
        snapshot,
        method,
        expires: Date.now() + 180000,
      };
      localStorage.setItem("accord.pending", JSON.stringify(p));
      setPending(p);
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
          return;
        }
        if (r.status === "FAILED") {
          localStorage.removeItem("accord.pending");
          setPending(null);
          throw Error("Transaction failed on chain");
        }
      }
      setNotice("Result pending confirmation. Do not repeat this operation.");
    } finally {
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
  const id = page.startsWith("/orders/") ? page.slice(8).split("/")[0] : null;
  const confirming = page.endsWith("/confirm");
  return (
    <>
      <div className="network">
        <span className="dot" /> STELLAR TESTNET{" "}
        <span>DemoUSD is a test token. No real money or redemption value.</span>
      </div>
      <header>
        <a className="brand" onClick={() => go("/")}>
          <span className="brandmark">
            a<span>↗</span>
          </span>
          AccordPay<span className="cn">约付</span>
        </a>
        <nav>
          <a
            className={!id && page !== "/create" ? "selected" : ""}
            onClick={() => go("/")}
          >
            My projects
          </a>
          <a
            className={page === "/create" ? "selected" : ""}
            onClick={() => go("/create")}
          >
            Create an order
          </a>
        </nav>
        {wallet && (
          <button
            className="secondary"
            disabled={busy || !!pending}
            onClick={() => run(() => transact("enable_asset"))}
          >
            Enable DemoUSD
          </button>
        )}
        <button className="wallet" disabled={busy} onClick={() => run(connect)}>
          {wallet ? short(wallet) : "Connect wallet"} <span>↗</span>
        </button>
      </header>
      <main>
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
        {pending && (
          <div className="pending">
            <strong>Result pending confirmation</strong>
            <span>
              {pending.method} · {short(pending.hash)}
            </span>
            <a href={txLink(pending.hash)} target="_blank" rel="noreferrer">
              View transaction ↗
            </a>
            <button disabled={busy} onClick={() => run(() => check())}>
              Query original transaction
            </button>
          </div>
        )}
        {page === "/create" ? (
          <Create
            {...{ wallet, config, busy: busy || !!pending, run, transact }}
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
              busy: busy || !!pending,
              run,
              transact,
            }}
          />
        ) : (
          <Projects {...{ wallet, refresh, go, run }} />
        )}
      </main>
      <footer>
        <span>Agree first. Deliver with confidence.</span>
        <span>AccordPay · 0% platform fee · Testnet only</span>
      </footer>
    </>
  );
}
function Projects({ wallet, refresh, go, run }: any) {
  const [rows, setRows] = useState<any[]>([]),
    [loading, setLoading] = useState(false),
    [failure, setFailure] = useState(""),
    [known, setKnown] = useState(""),
    [statusFilter, setStatusFilter] = useState("All states"),
    [roleFilter, setRoleFilter] = useState("All roles");
  useEffect(() => {
    let live = true;
    setRows([]);
    if (!wallet) return;
    setLoading(true);
    setFailure("");
    api("/orders")
      .then(async (list) => {
        const all = await Promise.all(
          list.map(async (x: any) => {
            try {
              return { ...x, ...(await api("/orders/" + x.id)) };
            } catch {
              return { ...x, unavailable: true };
            }
          }),
        );
        if (live) setRows(all);
      })
      .catch((e) => live && setFailure(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [wallet, refresh]);
  const totalsUnavailable =
    !wallet || loading || !!failure || rows.some((r) => r.unavailable);
  const totals = rows.reduce(
    (a: any, r: any) => {
      if (!r.order) return a;
      const p = r.order.config.provider === wallet;
      return [
        a[0] + BigInt(r.order.locked),
        a[1] +
          BigInt(
            p
              ? r.order.provider_pending
              : r.order.config.client === wallet
                ? r.order.client_pending
                : "0",
          ),
        a[2] +
          BigInt(
            p
              ? r.order.provider_withdrawn
              : r.order.config.client === wallet
                ? r.order.client_withdrawn
                : "0",
          ),
      ];
    },
    [0n, 0n, 0n],
  );
  return (
    <>
      <section className="heading">
        <div>
          <p className="eyebrow">YOUR WORK, CLEARLY AGREED</p>
          <h1>
            Make room
            <br />
            for the actual work.
          </h1>
          <p className="lead">
            Scope, milestones and payments.
            <br />
            One shared agreement, from first brief to final handoff.
          </p>
        </div>
        <div className="agreement-stamp">
          <span>
            先约定
            <br />
            再交付
          </span>
          <small>AGREE → DELIVER → GET PAID</small>
        </div>
      </section>
      <section className="metrics">
        {[
          "Unallocated escrow",
          "Settled · ready to withdraw",
          "Received · withdrawn",
        ].map((s, i) => (
          <div key={s}>
            <label>{s}</label>
            <strong>
              {totalsUnavailable ? "—" : display(totals[i].toString())}
              <small> DemoUSD</small>
            </strong>
          </div>
        ))}
      </section>
      <p className="muted">
        Totals cover indexed agreements. If an order is missing, open its
        contract link below. Unavailable reads are never shown as zero.
      </p>
      <section className="projects-head">
        <h2>
          Your agreements <small>{rows.length}</small>
        </h2>
        <div className="filters">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            {["All roles", "Provider", "Client", "Resolver"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {[
              "All states",
              "Published",
              "Expired",
              "Active",
              "Disputed",
              "Completed",
              "Terminated",
              "Withdrawn",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button onClick={() => go("/create")}>
            New order <span>＋</span>
          </button>
        </div>
      </section>
      {loading ? (
        <div className="empty">Reading your orders from Testnet…</div>
      ) : failure ? (
        <div className="alert">{failure} · Known order links still work.</div>
      ) : !rows.length ? (
        <div className="empty">
          <div className="empty-icon">↗</div>
          <h3>
            {wallet
              ? "Your next project starts here."
              : "Your work deserves a clear agreement."}
          </h3>
          <p>
            {wallet
              ? "Create an order, agree on the scope, and escrow the full amount."
              : "Connect a Testnet wallet to see your agreements and take action."}
          </p>
          <button onClick={() => go("/create")}>
            Create your first order →
          </button>
        </div>
      ) : (
        <div className="orders">
          {rows
            .filter(
              (r) =>
                (statusFilter === "All states" ||
                  (r.order && viewStatus(r.order) === statusFilter)) &&
                (roleFilter === "All roles" ||
                  r[roleFilter.toLowerCase()] === wallet),
            )
            .map((r) => (
              <article key={r.id} onClick={() => go("/orders/" + r.id)}>
                <div>
                  <span className="eyebrow">
                    {r.provider === wallet
                      ? "PROVIDER"
                      : r.client === wallet
                        ? "CLIENT"
                        : "RESOLVER"}{" "}
                    · {r.unavailable ? "Read unavailable" : viewStatus(r.order)}
                  </span>
                  <h3>{r.title}</h3>
                  <small>{short(r.id)}</small>
                </div>
                {r.order && (
                  <div>
                    <strong>{display(r.order.locked)} DemoUSD</strong>
                    <p>
                      Milestone {r.order.current + 1} / {r.order.stages.length}{" "}
                      · {state(r.order.stages[r.order.current].state)}
                    </p>
                    <p>{nextAction(r.order, wallet)}</p>
                  </div>
                )}
                <span>↗</span>
              </article>
            ))}
        </div>
      )}
      <div className="known">
        <div>
          <h3>Already have an order?</h3>
          <p>
            Read its public on-chain state directly, even if the index is
            unavailable.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              if (!/^C[A-Z2-7]{55}$/.test(known))
                throw Error("Enter a contract ID");
              go("/orders/" + known);
            });
          }}
        >
          <input
            placeholder="Paste contract ID"
            value={known}
            onChange={(e) => setKnown(e.target.value)}
          />
          <button className="secondary">Open →</button>
        </form>
      </div>
    </>
  );
}
const initial = {
  title: "",
  client: "",
  scope: "",
  exclusions: "",
  deliverables: "",
  fast: true,
  review: "72",
  offer: "48",
  stages: [{ name: "", amount: "", duration: "7", checklist: "" }],
};
function Create({ wallet, config, busy, run, transact }: any) {
  const [d, setD] = useState<any>(() => {
      try {
        return (
          JSON.parse(localStorage.getItem("accord.draft") || "null") || initial
        );
      } catch {
        return initial;
      }
    }),
    [preview, setPreview] = useState<Terms | null>(null);
  useEffect(() => localStorage.setItem("accord.draft", JSON.stringify(d)), [d]);
  function update(k: string, v: any) {
    setD({ ...d, [k]: v });
    setPreview(null);
  }
  function stage(i: number, k: string, v: string) {
    const s = [...d.stages];
    s[i] = { ...s[i], [k]: v };
    update("stages", s);
  }
  const escrowTotal = (() => {
    try {
      return display(
        d.stages
          .reduce((sum: bigint, s: any) => sum + BigInt(units(s.amount)), 0n)
          .toString(),
      );
    } catch {
      return "—";
    }
  })();
  function make() {
    if (
      !Number.isFinite(Number(d.offer)) ||
      Number(d.offer) <= 0 ||
      Number(d.offer) > 48
    )
      throw Error("Offer validity must be positive and at most 48 hours");
    if (!wallet || !config?.token)
      throw Error("Connect wallet and deploy the Testnet configuration first");
    const t: Terms = {
      kind: "terms",
      schema_version: "1",
      title: d.title,
      provider: wallet,
      client: d.client,
      resolver: config.roles.resolver,
      token: config.token,
      network: NETWORK,
      scope: d.scope,
      exclusions: d.exclusions,
      deliverables: d.deliverables,
      fast: d.fast,
      offer_expires_at: String(
        Math.floor(Date.now() / 1000) + Number(d.offer) * 3600,
      ),
      review_duration: d.fast ? "60" : String(Number(d.review) * 3600),
      grace_duration: d.fast ? "30" : "86400",
      stages: d.stages.map((s: any) => ({
        name: s.name,
        amount: units(s.amount),
        delivery_duration: d.fast ? "120" : String(Number(s.duration) * 86400),
        checklist: s.checklist.split("\n").filter(Boolean),
      })),
    };
    validateTerms(t);
    return t;
  }
  return (
    <>
      <div className="page-title">
        <p className="eyebrow">A CLEAR START</p>
        <h1>Create an agreement.</h1>
        <p>
          Define the work before the funds move. Published terms cannot be
          edited.
        </p>
      </div>
      <div className="create-layout">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => setPreview(make()));
          }}
        >
          <section className="panel">
            <h2>
              01 <span>Project & scope</span>
            </h2>
            <Field
              label="Project name"
              value={d.title}
              onChange={(v) => update("title", v)}
            />
            <Field
              label="Client wallet address"
              value={d.client}
              onChange={(v) => update("client", v)}
              placeholder="G…"
            />
            <Field
              area
              label="Included work"
              value={d.scope}
              onChange={(v) => update("scope", v)}
            />
            <Field
              area
              label="Excluded work"
              value={d.exclusions}
              onChange={(v) => update("exclusions", v)}
            />
            <Field
              area
              label="Deliverables"
              value={d.deliverables}
              onChange={(v) => update("deliverables", v)}
            />
          </section>
          <section className="panel">
            <h2>
              02 <span>Milestones, in order</span>
            </h2>
            {d.stages.map((s: any, i: number) => (
              <div className="milestone-form" key={i}>
                <div className="row">
                  <h3>Milestone {i + 1}</h3>
                  {d.stages.length > 1 && (
                    <button
                      type="button"
                      className="text"
                      onClick={() =>
                        update(
                          "stages",
                          d.stages.filter((_: any, j: number) => i !== j),
                        )
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
                <Field
                  label="Name"
                  value={s.name}
                  onChange={(v) => stage(i, "name", v)}
                />
                <div className="two">
                  <Field
                    label="Amount · DemoUSD"
                    value={s.amount}
                    onChange={(v) => stage(i, "amount", v)}
                  />
                  {!d.fast && (
                    <Field
                      label="Delivery · days (1–30)"
                      value={s.duration}
                      onChange={(v) => stage(i, "duration", v)}
                    />
                  )}
                </div>
                <Field
                  area
                  label="Acceptance checklist · one item per line"
                  value={s.checklist}
                  onChange={(v) => stage(i, "checklist", v)}
                />
              </div>
            ))}
            {d.stages.length < 3 && (
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  update("stages", [
                    ...d.stages,
                    { name: "", amount: "", duration: "7", checklist: "" },
                  ])
                }
              >
                ＋ Add milestone
              </button>
            )}
          </section>
          <section className="panel">
            <h2>
              03 <span>Time & resolution</span>
            </h2>
            <label className="check">
              <input
                type="checkbox"
                checked={d.fast}
                onChange={(e) => update("fast", e.target.checked)}
              />
              Fast Testnet demo · 120s delivery / 60s review / 30s grace
            </label>
            {!d.fast && (
              <Field
                label="Review window · hours (24–168)"
                value={d.review}
                onChange={(v) => update("review", v)}
              />
            )}
            <Field
              label="Offer validity · hours (maximum 48)"
              value={d.offer}
              onChange={(v) => update("offer", v)}
            />
            <p>
              Each milestone starts when the previous milestone is settled.
              Withdrawals do not affect the schedule.
            </p>
            <div className="warning">
              <strong>
                Resolver can divide the current milestone and end the order.
              </strong>
              <p>
                Future milestones are refunded. Past settlements remain. An
                unresponsive resolver can leave funds locked indefinitely.
              </p>
              <code>
                {config?.roles?.resolver || "Deploy configuration required"}
              </code>
            </div>
          </section>
          <button disabled={busy || !wallet || !config?.token}>
            Preview fixed terms →
          </button>
        </form>
        <aside className="panel summary">
          <p className="eyebrow">ORDER SUMMARY</p>
          <h2>{d.title || "Your next agreement"}</h2>
          <p>
            {d.stages.length} sequential milestone
            {d.stages.length > 1 ? "s" : ""}
          </p>
          <hr />
          <p>
            Network <strong>Stellar Testnet</strong>
          </p>
          <p>
            Asset <strong>DemoUSD</strong>
          </p>
          <p>
            Platform fee <strong>0%</strong>
          </p>
          <p>
            Escrow total <strong>{escrowTotal} DemoUSD</strong>
          </p>
          <hr />
          <p>
            Client funds every milestone in one payment. Settlement assigns
            funds; a separate withdrawal sends them to your wallet.
          </p>
          <small>Draft saved in this browser.</small>
        </aside>
      </div>
      {preview && (
        <div className="modal">
          <div className="panel">
            <div className="row">
              <h2>Review before publishing</h2>
              <button className="text" onClick={() => setPreview(null)}>
                Close ×
              </button>
            </div>
            <TermsView t={preview} />
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const saved = await api("/snapshots", preview);
                  const persisted = await api("/snapshots/" + saved.hash);
                  if ((await digest(persisted)) !== saved.hash)
                    throw Error("Snapshot readback failed");
                  await transact("deploy", {}, saved.hash);
                })
              }
            >
              Sign & publish order →
            </button>
          </div>
        </div>
      )}
    </>
  );
}
function Field({
  label,
  value,
  onChange,
  placeholder = "",
  area = false,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
  area?: boolean;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {area ? (
        <textarea
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          required
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}
function TermsView({ t }: { t: Terms }) {
  return (
    <div className="terms">
      <h3>{t.title}</h3>
      <dl>
        <dt>Included</dt>
        <dd>{t.scope}</dd>
        <dt>Excluded</dt>
        <dd>{t.exclusions}</dd>
        <dt>Deliverables</dt>
        <dd>{t.deliverables}</dd>
      </dl>
      {t.stages.map((s, i) => (
        <div className="terms-stage" key={i}>
          <strong>
            {i + 1}. {s.name} <span>{display(s.amount)} DemoUSD</span>
          </strong>
          <p>Delivery within {s.delivery_duration}s of activation</p>
          <ul>
            {s.checklist.map((c, j) => (
              <li key={j}>{c}</li>
            ))}
          </ul>
        </div>
      ))}
      <p>
        Review: {t.review_duration}s · Grace: {t.grace_duration}s · Offer
        expires: {time(t.offer_expires_at)}
      </p>
      <p>
        {t.fast ? "Fast Testnet demo windows. " : ""}Review expiry requires a
        provider transaction to settle.
      </p>
      <p>
        Provider <code>{t.provider}</code>
      </p>
      <p>
        Client <code>{t.client}</code>
      </p>
      <p>
        Resolver <code>{t.resolver}</code>
      </p>
      <p>
        Fixed DemoUSD asset <code>{t.token}</code>
      </p>
      <div className="warning">
        The resolver can allocate the current milestone between both parties,
        refund future milestones and end the order. If they do not respond,
        funds may remain locked. No automatic fallback.
      </div>
      <p className="muted">
        Version 1 · Immutable terms · Testnet only · No redemption promise
      </p>
    </div>
  );
}
function Order({
  id,
  wallet,
  config,
  refresh,
  setRefresh,
  go,
  confirming,
  busy,
  run,
  transact,
}: any) {
  const [data, setData] = useState<any>(null),
    [failure, setFailure] = useState(""),
    [terms, setTerms] = useState<Terms | null>(null),
    [verified, setVerified] = useState(false),
    [accepted, setAccepted] = useState(false),
    [materials, setMaterials] = useState<any[]>([]),
    [desc, setDesc] = useState(""),
    [links, setLinks] = useState(""),
    [commit, setCommit] = useState(""),
    [allocation, setAllocation] = useState(""),
    [clock, setClock] = useState(Date.now());
  useEffect(() => {
    let live = true;
    setData(null);
    setFailure("");
    setVerified(false);
    setTerms(null);
    setMaterials([]);
    api("/orders/" + id)
      .catch(async () => ({
        order: await read(id),
        detail: null,
        ledger: null,
      }))
      .then(async (d) => {
        if (!live) return;
        setData(d);
        if (wallet) {
          try {
            const t = await api("/snapshots/" + d.order.config.terms_hash);
            matchTerms(t, d.order, await digest(t));
            if (live) {
              setTerms(t);
              setVerified(true);
            }
            const docs = [];
            for (let i = 0; i < d.order.stages.length; i++)
              for (const k of [
                "delivery_hash",
                "dispute_hash",
                "decision_hash",
              ]) {
                const h = d.order.stages[i][k];
                if (h) {
                  try {
                    const material = await api("/snapshots/" + h);
                    if ((await digest(material)) !== h)
                      throw Error("Digest mismatch");
                    docs.push({ hash: h, ...material });
                  } catch {
                    docs.push({
                      hash: h,
                      kind: k,
                      description:
                        "Private snapshot unavailable. Its on-chain digest is preserved.",
                    });
                  }
                }
              }
            if (live) setMaterials(docs);
          } catch (e) {
            if (live)
              setFailure(
                "Terms unavailable or mismatched. Payment disabled. " +
                  (e as Error).message,
              );
          }
        }
      })
      .catch((e) => live && setFailure(e.message));
    return () => {
      live = false;
    };
  }, [id, wallet, refresh]);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!data)
    return <div className="empty">{failure || "Reading on-chain order…"}</div>;
  const o = data.order,
    c = o.config,
    s = o.stages[o.current],
    status = state(o.status),
    phase = state(s.state),
    provider = wallet === c.provider,
    client = wallet === c.client,
    resolver = wallet === c.resolver,
    party = provider || client,
    current = c.stages[o.current],
    now = Math.floor(clock / 1000),
    due =
      Number(s.activated_at) +
      Number(current.delivery_duration) +
      Number(c.grace_duration),
    review = Number(s.submitted_at) + Number(c.review_duration),
    pending = provider ? o.provider_pending : client ? o.client_pending : "0";
  const resolutionPreview = (() => {
    try {
      const amount = BigInt(units(allocation));
      if (amount > BigInt(current.amount)) return null;
      const remaining = c.stages
        .slice(o.current)
        .reduce((sum: bigint, item: any) => sum + BigInt(item.amount), 0n);
      return `Current stage: provider ${display(amount.toString())}, client ${display((BigInt(current.amount) - amount).toString())} DemoUSD. Total refund including future stages: ${display((remaining - amount).toString())} DemoUSD.`;
    } catch {
      return null;
    }
  })();
  async function material(
    kind: "delivery" | "dispute" | "decision",
    method: string,
  ) {
    if (!desc.trim() || !links.trim() || !commit.trim())
      throw Error(
        "Complete description, HTTPS evidence links and fixed commit/version",
      );
    const snap: Material = {
      kind,
      schema_version: "1",
      order: id,
      stage: String(o.current),
      author: wallet,
      description: desc,
      links: links.split("\n").filter(Boolean),
      commit,
    };
    const saved = await api("/snapshots", snap);
    const stored = await api("/snapshots/" + saved.hash);
    if ((await digest(stored)) !== saved.hash)
      throw Error("Snapshot readback failed");
    await transact(
      method,
      {
        id,
        ...(method === "resolve_dispute" ? { amount: units(allocation) } : {}),
      },
      saved.hash,
    );
  }
  const next =
    status === "Published"
      ? "Client reviews the agreement and escrows the total."
      : status === "Disputed"
        ? "Resolver must review evidence and allocate this milestone."
        : status === "Completed" || status === "Terminated"
          ? "The agreement is closed. Assigned balances can still be withdrawn."
          : phase === "Submitted"
            ? "Client reviews the delivery. After the window, provider can settle."
            : "Provider delivers the current milestone before the cutoff.";
  return (
    <>
      <div className="order-top">
        <div>
          <p className="eyebrow">
            {status === "Published" && now > Number(c.offer_expires_at)
              ? "EXPIRED"
              : status.toUpperCase()}{" "}
            · {c.fast ? "FAST TESTNET DEMO" : "TESTNET"}
          </p>
          <h1>
            {confirming
              ? "Review your agreement"
              : terms?.title || "Project agreement"}
          </h1>
          <p>{next}</p>
        </div>
        <button
          className="secondary"
          disabled={busy}
          onClick={() => setRefresh((n: number) => n + 1)}
        >
          Refresh from chain
        </button>
        <a
          href={`https://stellar.expert/explorer/testnet/contract/${id}`}
          target="_blank"
          rel="noreferrer"
        >
          {short(id)} ↗
        </a>
      </div>
      {failure && <div className="alert">{failure}</div>}
      <section className="metrics funds">
        {[
          ["Recorded deposit", o.deposited],
          ["Unallocated escrow", o.locked],
          ["Provider · ready to withdraw", o.provider_pending],
          ["Client · ready to withdraw", o.client_pending],
          ["Provider · received", o.provider_withdrawn],
          ["Client · received", o.client_withdrawn],
        ].map(([l, v]) => (
          <div key={l}>
            <label>{l}</label>
            <strong>
              {display(v)}
              <small> DemoUSD</small>
            </strong>
          </div>
        ))}
      </section>
      <div className={"detail-layout " + (confirming ? "confirmation" : "")}>
        <div>
          <section className="panel">
            <div className="row">
              <h2>Milestones</h2>
              <small>
                {o.current + 1} / {o.stages.length}
              </small>
            </div>
            {o.stages.map((st: any, i: number) => (
              <div
                className={"stage " + (i === o.current ? "current" : "")}
                key={i}
              >
                <span className="stage-no">{i + 1}</span>
                <div>
                  <h3>{terms?.stages[i]?.name || `Milestone ${i + 1}`}</h3>
                  <p>
                    {state(st.state)} · {display(c.stages[i].amount)} DemoUSD
                  </p>
                  {terms?.stages[i]?.checklist.map((x, j) => (
                    <p className="checkitem" key={j}>
                      □ {x}
                    </p>
                  ))}
                  {st.activated_at !== "0" && (
                    <small>Activated: {time(st.activated_at)}</small>
                  )}
                  {st.submitted_at !== "0" && (
                    <small>Submitted: {time(st.submitted_at)}</small>
                  )}
                  {state(st.state) === "Settled" && (
                    <small>
                      Provider {display(st.provider_amount)} / Client{" "}
                      {display(st.client_amount)} · {state(st.reason)}
                    </small>
                  )}
                </div>
              </div>
            ))}
          </section>
          <section className="panel agreementpanel">
            <div className="row">
              <h2>Fixed agreement</h2>
              {terms && (
                <button
                  className="secondary"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(
                      new Blob([canonical(terms)], {
                        type: "application/json",
                      }),
                    );
                    a.download = `accordpay-${id}.json`;
                    a.click();
                    URL.revokeObjectURL(a.href);
                  }}
                >
                  Download ↓
                </button>
              )}
            </div>
            {terms ? (
              <>
                <div className="verified">
                  ✓ Snapshot digest and every execution parameter verified
                </div>
                <TermsView t={terms} />
              </>
            ) : (
              <p>
                Connect a participant wallet to read private scope and
                acceptance materials. Chain state remains public.
              </p>
            )}
            <code>SHA-256 {c.terms_hash}</code>
          </section>
          <section className="panel">
            <h2>Deliveries & evidence</h2>
            {!materials.length && <p>No readable material snapshots yet.</p>}
            {materials.map((m, i) => (
              <article className="material" key={i}>
                <p className="eyebrow">
                  {m.kind} · MILESTONE {Number(m.stage) + 1}
                </p>
                <p>{m.description}</p>
                {m.links?.map((u: string, j: number) => (
                  <p key={j}>
                    <a
                      href={u.startsWith("https://") ? u : undefined}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {u} ↗
                    </a>
                  </p>
                ))}
                <small>Commit / version: {m.commit}</small>
                <code>{m.hash}</code>
              </article>
            ))}
            <p className="muted">
              A digest verifies the manifest version. It does not prove link
              stability, access or delivery quality.
            </p>
          </section>
          <section className="panel">
            <h2>Confirmed activity</h2>
            {data.detail?.links?.length ? (
              data.detail.links.map((l: any, i: number) => (
                <p key={i}>
                  {l.kind}{" "}
                  <a href={txLink(l.tx)} target="_blank" rel="noreferrer">
                    {short(l.tx)} ↗
                  </a>
                </p>
              ))
            ) : (
              <p>
                Read verified transactions using the contract explorer. The
                local index may be incomplete.
              </p>
            )}
            <button
              className="secondary"
              disabled={!wallet || busy}
              onClick={() =>
                run(async () => {
                  await api("/recover", { id });
                  location.reload();
                })
              }
            >
              Recover index from chain
            </button>
            <p className="muted">
              A database outage never changes escrow ownership.
            </p>
          </section>
        </div>
        <aside>
          <section className="panel actions">
            <p className="eyebrow">NEXT STEP</p>
            <h2>
              {status === "Disputed"
                ? "Resolve the disagreement"
                : status === "Published"
                  ? "Review & fund"
                  : phase === "Submitted"
                    ? "Review the delivery"
                    : status === "Active"
                      ? "Deliver the milestone"
                      : "Withdraw assigned funds"}
            </h2>
            <p>{next}</p>
            {status === "Active" && (
              <div className="deadline">
                <span>
                  {phase === "Submitted"
                    ? "Review deadline"
                    : "Delivery cutoff (including grace)"}
                </span>
                <strong>{time(phase === "Submitted" ? review : due)}</strong>
                <small>
                  {Math.max(0, (phase === "Submitted" ? review : due) - now)}s
                  remaining · local estimate; contract decides eligibility
                </small>
              </div>
            )}
            {!wallet && <p>Connect a participant wallet to take action.</p>}
            {status === "Published" && client && !confirming && (
              <button
                disabled={busy}
                onClick={() => go("/orders/" + id + "/confirm")}
              >
                Review agreement & payment →
              </button>
            )}
            {status === "Published" && client && confirming && (
              <>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                  />
                  I accept that provider can settle after review expiry, and the
                  resolver can allocate this milestone and end the order.
                  Unresponsive resolution may lock funds.
                </label>
                <button
                  disabled={
                    busy ||
                    !verified ||
                    !accepted ||
                    now > Number(c.offer_expires_at) ||
                    config?.token !== c.token
                  }
                  onClick={() => run(() => transact("fund", { id, accepted }))}
                >
                  Accept & escrow {display(o.total)} DemoUSD →
                </button>
                <small>
                  Balance, fixed asset, network, fee and authorization are
                  checked before signing.
                </small>
              </>
            )}
            {status === "Published" && provider && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => run(() => transact("withdraw_offer", { id }))}
              >
                Withdraw unpaid offer
              </button>
            )}
            {status === "Active" && phase === "Submitted" && client && (
              <button
                disabled={busy || now >= review}
                onClick={() => run(() => transact("approve", { id }))}
              >
                Approve milestone →
              </button>
            )}
            {status === "Active" && phase === "Submitted" && provider && (
              <button
                disabled={busy || now < review}
                onClick={() =>
                  run(() => transact("settle_after_review", { id }))
                }
              >
                Settle after review →
              </button>
            )}
            {status === "Active" && phase === "Active" && client && (
              <button
                className="secondary"
                disabled={busy || now <= due}
                onClick={() => run(() => transact("terminate_overdue", { id }))}
              >
                Terminate overdue & assign refund
              </button>
            )}
            {((status === "Active" &&
              party &&
              (phase === "Active" ||
                (phase === "Submitted" && now < review))) ||
              (status === "Disputed" && resolver)) && (
              <div className="material-form">
                <hr />
                <h3>
                  {status === "Disputed"
                    ? "Resolution manifest"
                    : "Delivery / dispute manifest"}
                </h3>
                <Field
                  area
                  label="Description and reasoning"
                  value={desc}
                  onChange={setDesc}
                />
                <Field
                  area
                  label="Evidence links · HTTPS, one per line"
                  value={links}
                  onChange={setLinks}
                />
                <Field
                  label="Fixed commit / document version"
                  value={commit}
                  onChange={setCommit}
                />
                {provider && phase === "Active" && status === "Active" && (
                  <button
                    disabled={busy || now > due}
                    onClick={() =>
                      run(() => material("delivery", "submit_delivery"))
                    }
                  >
                    Save & submit delivery →
                  </button>
                )}
                {status === "Active" && party && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(() => material("dispute", "raise_dispute"))
                    }
                  >
                    Save & raise dispute
                  </button>
                )}
                {status === "Disputed" && resolver && (
                  <>
                    <Field
                      label={`Provider allocation · maximum ${display(current.amount)} DemoUSD`}
                      value={allocation}
                      onChange={setAllocation}
                    />
                    <p>
                      The remainder of this milestone and all future milestones
                      go to the client. This ends the order.
                    </p>
                    {resolutionPreview && (
                      <div className="verified">{resolutionPreview}</div>
                    )}
                    <button
                      disabled={busy || !resolutionPreview}
                      onClick={() =>
                        run(() => material("decision", "resolve_dispute"))
                      }
                    >
                      Save & sign final resolution →
                    </button>
                  </>
                )}
              </div>
            )}
            {party && BigInt(pending) > 0n && (
              <>
                <hr />
                <div className="available">
                  {display(pending)} <small>DemoUSD ready to withdraw</small>
                </div>
                <button
                  disabled={busy}
                  onClick={() => run(() => transact("withdraw", { id }))}
                >
                  Withdraw to my fixed wallet →
                </button>
              </>
            )}
            {status === "Disputed" && (
              <div className="warning">
                Normal settlement is paused. The resolver has no response
                deadline or automatic fallback.
              </div>
            )}
          </section>
          <section className="panel rolebox">
            <p className="eyebrow">FIXED PARTICIPANTS</p>
            {["provider", "client", "resolver"].map((role) => (
              <p key={role}>
                {role}
                <code>{c[role]}</code>
              </p>
            ))}
          </section>
        </aside>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

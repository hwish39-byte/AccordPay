import test from "node:test";
import assert from "node:assert/strict";
import {
  Account,
  Address,
  Asset,
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";
import { Store } from "./store.ts";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { historicalStage, recoveryService } from "./recovery.ts";
import { confirmedInvocation } from "./confirmed.ts";
import { digest, type Terms } from "../shared/snapshot.ts";
import { configSc, json } from "../shared/chain.ts";
import { NETWORK } from "../shared/network.ts";
const p = Keypair.random().publicKey(),
  c = Keypair.random().publicKey(),
  r = Keypair.random().publicKey();
const id = new Asset("DEMO", p).contractId(NETWORK);
function receipt(method: string, args: xdr.ScVal[] = []) {
  const tx = new TransactionBuilder(new Account(p, "1"), {
    fee: "100",
    networkPassphrase: NETWORK,
  })
    .addOperation(new Contract(id).call(method, ...args))
    .setTimeout(180)
    .build();
  return {
    status: "SUCCESS",
    envelopeXdr: tx.toXDR(),
    events: { contractEventsXdr: [] as xdr.ContractEvent[][] },
  };
}
function event(name: string, current: number, status: string, contract = id) {
  const scAddress = new Address(contract).toScAddress();
  if (scAddress.type !== "scAddressTypeContract")
    throw Error("Contract fixture required");
  return new xdr.ContractEvent({
    ext: xdr.ExtensionPoint.v0(),
    contractId: new xdr.ContractId(scAddress.value.value),
    type: xdr.ContractEventType.contract,
    body: xdr.ContractEventBody.v0(
      new xdr.ContractEventV0({
        topics: [nativeToScVal(name), nativeToScVal(current, { type: "u32" })],
        data: nativeToScVal([[status], 0n, 0n]),
      }),
    ),
  });
}
test("historical stage uses transaction-time event and handles advancement, final settlement and unknown", () => {
  const order = { current: 2, stages: [{}, {}, {}] };
  const tx = receipt("approve");
  tx.events.contractEventsXdr = [[event("MilestoneSettled", 1, "Active")]];
  assert.equal(historicalStage(tx, confirmedInvocation(tx), order), "0");
  tx.events.contractEventsXdr = [[event("MilestoneSettled", 2, "Completed")]];
  assert.equal(historicalStage(tx, confirmedInvocation(tx), order), "2");
  tx.events.contractEventsXdr = [];
  assert.equal(historicalStage(tx, confirmedInvocation(tx), order), "unknown");
  tx.events.contractEventsXdr = [
    [
      event(
        "MilestoneSettled",
        1,
        "Active",
        new Asset("OTHER", p).contractId(NETWORK),
      ),
    ],
  ];
  assert.equal(historicalStage(tx, confirmedInvocation(tx), order), "unknown");
});
test("receipt-backed sync is idempotent, retains material hash and never infers current as historical stage", async () => {
  const store = new Store(":memory:");
  const terms: Terms = {
    kind: "terms",
    schema_version: "1",
    title: "Fixture",
    provider: p,
    client: c,
    resolver: r,
    token: id,
    network: NETWORK,
    scope: "API",
    exclusions: "Hosting",
    deliverables: "Commit",
    fast: true,
    offer_expires_at: "1800000000",
    review_duration: "60",
    grace_duration: "30",
    stages: [
      {
        name: "Build",
        amount: "100",
        delivery_duration: "120",
        checklist: ["Works"],
      },
      {
        name: "Handoff",
        amount: "100",
        delivery_duration: "120",
        checklist: ["Docs"],
      },
    ],
  };
  const termsHash = await store.save(terms, p);
  const material = {
    kind: "delivery",
    schema_version: "1",
    order: id,
    stage: "0",
    author: p,
    description: "Fixture delivery",
    links: ["https://example.com"],
    commit: "fixture",
  } as const;
  const h = await store.save(material as any, p);
  const order = {
    config: json(
      (await import("@stellar/stellar-sdk")).scValToNative(
        configSc(terms, termsHash),
      ),
    ),
    current: 1,
    stages: [{ delivery_hash: h }, {}],
  };
  let result: any = receipt("submit_delivery", [
    nativeToScVal(Buffer.from(h, "hex")),
  ]);
  const service = recoveryService(store, {
    read: async () => order,
    getTransaction: async () => result,
  });
  assert.equal((await service.recover(id, p)).discoveryOnly, true);
  await service.sync(id, h, "a".repeat(64), p);
  await service.record(id, "a".repeat(64), p);
  await service.sync(id, h, "a".repeat(64), p);
  assert.equal(store.links(id).length, 1);
  assert.equal((store.links(id)[0] as any).hash, h);
  assert.equal((store.links(id)[0] as any).stage, "0");
  await assert.rejects(
    service.record(id, "b".repeat(64), Keypair.random().publicKey()),
    /Access denied/,
  );
  result = { status: "NOT_FOUND" };
  await assert.rejects(service.record(id, "b".repeat(64), p), /retention/);
  result = receipt("approve");
  const otherHash = await digest({ ...material, description: "Not in chain" });
  await assert.rejects(
    service.sync(id, otherHash, "b".repeat(64), p),
    /Snapshot unavailable/,
  );
  assert.equal((await service.record(id, "b".repeat(64), p)).stage, "unknown");
  store.db.close();
});

test("legacy duplicate links migrate without losing the material association, then repeated repairs update one row", () => {
  const dir = mkdtempSync(join(tmpdir(), "accordpay-recovery-fixture-"));
  try {
    const path = join(dir, "fixture.sqlite");
    const db = new DatabaseSync(path);
    db.exec(`CREATE TABLE orders(id TEXT PRIMARY KEY,terms TEXT NOT NULL,provider TEXT NOT NULL,client TEXT NOT NULL,resolver TEXT NOT NULL,title TEXT NOT NULL);
      CREATE TABLE links(order_id TEXT NOT NULL,hash TEXT NOT NULL,tx TEXT NOT NULL,kind TEXT NOT NULL,stage TEXT NOT NULL,UNIQUE(order_id,hash,tx));
      INSERT INTO orders VALUES('order','terms','p','c','r','fixture');
      INSERT INTO links VALUES('order','terms','tx','submit_delivery','1');
      INSERT INTO links VALUES('order','material','tx','delivery','0');`);
    db.close();
    const store = new Store(path);
    assert.equal(store.links("order").length, 1);
    assert.equal((store.links("order")[0] as any).hash, "material");
    store.link("order", "terms", "tx", "submit_delivery", "unknown");
    assert.equal((store.links("order")[0] as any).stage, "0");
    assert.equal((store.links("order")[0] as any).hash, "material");
    store.db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

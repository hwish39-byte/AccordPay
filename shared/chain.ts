import { availableXlm, requireAvailableFee } from "./fees.ts";
import {
  Address,
  Contract,
  Networks,
  Operation,
  TransactionBuilder,
  rpc,
  nativeToScVal as sc,
  scValToNative,
  xdr,
  Account,
} from "@stellar/stellar-sdk";
import { Buffer } from "buffer";
import type { Terms } from "./snapshot.ts";
export const NETWORK = Networks.TESTNET;
export const RPC = "https://soroban-testnet.stellar.org";
export const server = new rpc.Server(RPC);
export const addr = (s: string) => new Address(s).toScVal();
export const bytes = (s: string) => sc(Buffer.from(s, "hex"));
export const i128 = (s: string) => sc(BigInt(s), { type: "i128" });
export const u64 = (s: string) => sc(BigInt(s), { type: "u64" });
const record = (v: Record<string, any>) =>
  sc(v, {
    type: Object.fromEntries(Object.keys(v).map((k) => [k, ["symbol", null]])),
  });
export function configSc(t: Terms, hash: string) {
  return record({
    provider: addr(t.provider),
    client: addr(t.client),
    resolver: addr(t.resolver),
    token: addr(t.token),
    terms_hash: bytes(hash),
    schema_version: sc(1, { type: "u32" }),
    offer_expires_at: u64(t.offer_expires_at),
    review_duration: u64(t.review_duration),
    grace_duration: u64(t.grace_duration),
    fast: sc(t.fast),
    stages: sc(
      t.stages.map((s) =>
        record({
          amount: i128(s.amount),
          delivery_duration: u64(s.delivery_duration),
        }),
      ),
    ),
  });
}
export function json(value: any): any {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Uint8Array) return Buffer.from(value).toString("hex");
  if (Array.isArray(value)) return value.map(json);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, json(v)]),
    );
  return value;
}
export const state = (o: any): string => (Array.isArray(o) ? o[0] : o);
export function call(id: string, method: string, args: xdr.ScVal[] = []) {
  return new Contract(id).call(method, ...args);
}
export async function read(
  id: string,
  method = "get_order",
  args: xdr.ScVal[] = [],
) {
  const tx = new TransactionBuilder(
    new Account(
      "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
      "0",
    ),
    { fee: "100", networkPassphrase: NETWORK },
  )
    .addOperation(call(id, method, args))
    .setTimeout(60)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result)
    throw Error(
      "Contract read unavailable: " +
        ("error" in sim ? sim.error : "missing result"),
    );
  return json(scValToNative(sim.result.retval));
}
export async function prepare(source: string, op: xdr.Operation) {
  const a = await server.getAccount(source);
  const tx = new TransactionBuilder(a, {
    fee: "10000",
    networkPassphrase: NETWORK,
  })
    .addOperation(op)
    .setTimeout(180)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim))
    throw Error(
      "Simulation failed: " +
        ("error" in sim ? sim.error : JSON.stringify(sim)),
    );
  const assembled = rpc.assembleTransaction(tx, sim).build();
  await requireFee(source, assembled.fee);
  return assembled;
}
export async function requireFee(source: string, fee: string) {
  const address = new Address(source).toScAddress();
  if (address.type !== "scAddressTypeAccount")
    throw Error("A classic Testnet wallet account is required");
  const key = xdr.LedgerKey.account(
    new xdr.LedgerKeyAccount({ accountId: address.value }),
  );
  const [entries, ledger] = await Promise.all([
    server.getLedgerEntries(key),
    server.getLatestLedger(),
  ]);
  const data = entries.entries[0]?.val;
  if (data?.type !== "account")
    throw Error("Testnet wallet account unavailable");
  const account = data.value;
  let sponsored = 0,
    sponsoring = 0,
    selling = 0n;
  if (account.ext.type === "v1") {
    selling = account.ext.value.liabilities.selling;
    if (account.ext.value.ext.type === "v2") {
      sponsored = account.ext.value.ext.value.numSponsored;
      sponsoring = account.ext.value.ext.value.numSponsoring;
    }
  }
  const available = availableXlm(
    account.balance,
    BigInt(ledger.headerXdr.baseReserve),
    account.numSubEntries,
    sponsored,
    sponsoring,
    selling,
  );
  requireAvailableFee(available, BigInt(fee));
  return available.toString();
}
export async function submit(xdrString: string) {
  const tx = TransactionBuilder.fromXDR(xdrString, NETWORK);
  const res = await server.sendTransaction(tx);
  if (res.status === "ERROR")
    throw Error("Submission failed: " + res.errorResult?.toXDR("base64"));
  return { hash: res.hash, status: res.status };
}
export async function wait(hash: string, seconds = 60) {
  const stop = Date.now() + seconds * 1000;
  while (Date.now() < stop) {
    const r = await server.getTransaction(hash);
    if (r.status === "SUCCESS") return r;
    if (r.status === "FAILED") throw Error("Chain transaction failed: " + hash);
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw Error("PENDING:" + hash);
}
export function deployOp(
  t: Terms,
  hash: string,
  wasmHash: string,
  salt: Uint8Array,
) {
  return Operation.createCustomContract({
    address: new Address(t.provider),
    wasmHash: Buffer.from(wasmHash, "hex"),
    salt,
    constructorArgs: [configSc(t, hash)],
  });
}

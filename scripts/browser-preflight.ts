import { readFileSync, writeFileSync } from "node:fs";
import { Address, Asset, xdr } from "@stellar/stellar-sdk";
import { NETWORK, server, read, addr, requireFee } from "../shared/chain.ts";
import { display } from "../shared/snapshot.ts";

// Read-only: no key file access, signatures, account creation, minting or submissions.
const manifest = JSON.parse(readFileSync("deployments/testnet.json", "utf8"));
if (manifest.network !== NETWORK)
  throw Error("Deployment is not Stellar Testnet");
const network = await server.getNetwork();
if (network.passphrase !== NETWORK) throw Error("RPC network mismatch");
const asset = new Asset("DemoUSD", manifest.issuer);
if (asset.contractId(NETWORK) !== manifest.token)
  throw Error("DemoUSD SAC mismatch");
const names = ["provider", "client", "resolver"] as const;
if (new Set(names.map((role) => manifest.roles[role])).size !== 3)
  throw Error("Test roles must be distinct");
const roles = await Promise.all(
  names.map(async (role) => {
    const publicKey = manifest.roles[role];
    const accountId = new Address(publicKey).toScAddress();
    if (accountId.type !== "scAddressTypeAccount")
      throw Error("Expected classic test role");
    await server.getAccount(publicKey);
    const key = xdr.LedgerKey.trustline(
      new xdr.LedgerKeyTrustLine({
        accountId: accountId.value,
        asset: asset.toTrustLineXdrObject(),
      }),
    );
    const [entries, amount, spendable] = await Promise.all([
      server.getLedgerEntries(key),
      read(manifest.token, "balance", [addr(publicKey)]),
      requireFee(publicKey, "10000"),
    ]);
    const data = entries.entries[0]?.val;
    if (data?.type !== "trustline")
      throw Error("DemoUSD trustline missing: " + role);
    if ((data.value.flags & 1) === 0)
      throw Error("DemoUSD trustline not authorized: " + role);
    return {
      role,
      public_key: publicKey,
      account_exists: true,
      demousd_trustline_authorized: true,
      demousd_smallest_units: amount,
      demousd: display(amount),
      spendable_xlm_stroops: spendable,
      spendable_xlm: display(spendable),
    };
  }),
);
const local = await fetch("http://127.0.0.1:5173/api/config");
if (!local.ok) throw Error("Local API unavailable: " + local.status);
const localConfig = await local.json();
if (localConfig.token !== manifest.token || localConfig.network !== NETWORK)
  throw Error("Local app deployment configuration differs");
const report = {
  checked_at: new Date().toISOString(),
  mode: "read-only",
  local_app: "http://127.0.0.1:5173/",
  network,
  token: manifest.token,
  issuer: manifest.issuer,
  roles,
  note: "Balances are a current baseline. Each real transaction is re-simulated for its actual fee.",
  browser_wallet_signing:
    "not performed; user deferred installation/import/signatures",
};
writeFileSync(
  "evidence/browser-preflight.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report, null, 2));

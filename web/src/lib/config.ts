import { NETWORK } from "../../../shared/network.ts";
export function validateConfig(c: any) {
  if (c?.blocked) throw Error(c.blocked);
  if (
    c?.network !== NETWORK ||
    !/^C[A-Z2-7]{55}$/.test(c.token) ||
    !/^G[A-Z2-7]{55}$/.test(c.issuer) ||
    c.asset !== "DemoUSD" ||
    c.decimals !== 7 ||
    !/^G[A-Z2-7]{55}$/.test(c.roles?.resolver) ||
    !/^[a-f0-9]{64}$/.test(c.wasm_hash)
  )
    throw Error(
      "Deployment configuration is incomplete or not Stellar Testnet",
    );
  return c;
}

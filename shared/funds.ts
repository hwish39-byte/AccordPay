import { integer, display } from "./amounts.ts";
export const fundKeys = [
  "locked",
  "provider_pending",
  "client_pending",
  "provider_withdrawn",
  "client_withdrawn",
] as const;
export type FundKey = (typeof fundKeys)[number];
export type Funds = Record<FundKey | "deposited", string>;
export function fundsModel(value: Funds, previous?: Funds) {
  const deposited = integer(value.deposited);
  const entries = fundKeys.map((key) => {
    const amount = integer(value[key]);
    return {
      key,
      amount,
      delta: previous ? amount - integer(previous[key]) : null,
      // Integer basis points are converted only for CSS, never for accounting.
      percent:
        deposited === 0n ? 0 : Number((amount * 10000n) / deposited) / 100,
    };
  });
  if (entries.reduce((sum, e) => sum + e.amount, 0n) !== deposited)
    throw Error("Order ledger does not conserve funds");
  return {
    deposited,
    entries,
    depositDelta: previous ? deposited - integer(previous.deposited) : null,
  };
}
export const signedAmount = (n: bigint) =>
  `${n < 0n ? "−" : "+"}${display((n < 0n ? -n : n).toString())}`;

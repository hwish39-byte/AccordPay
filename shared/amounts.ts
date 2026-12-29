// SDK-free integer amounts, shared by public pages and agreement validation.
export function integer(s: string, max = (1n << 127n) - 1n): bigint {
  if (!/^(0|[1-9][0-9]*)$/.test(s))
    throw Error("Use canonical nonnegative integers");
  const n = BigInt(s);
  if (n > max) throw Error("Integer overflow");
  return n;
}
export const units = (s: string) => {
  if (!/^\d+(\.\d{1,7})?$/.test(s)) throw Error("Use at most 7 decimals");
  const [a, b = ""] = s.split(".");
  return (BigInt(a) * 10000000n + BigInt(b.padEnd(7, "0"))).toString();
};
export const display = (s: string) => {
  const n = BigInt(s);
  return `${n / 10000000n}.${(n % 10000000n).toString().padStart(7, "0").replace(/0+$/, "") || "0"}`;
};

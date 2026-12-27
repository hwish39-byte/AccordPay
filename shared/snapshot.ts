import { StrKey } from "@stellar/stellar-sdk";
export type StageTerms = {
  name: string;
  amount: string;
  delivery_duration: string;
  checklist: string[];
};
export type Terms = {
  kind: "terms";
  schema_version: "1";
  title: string;
  provider: string;
  client: string;
  resolver: string;
  token: string;
  network: "Test SDF Network ; September 2015";
  scope: string;
  exclusions: string;
  deliverables: string;
  fast: boolean;
  offer_expires_at: string;
  review_duration: string;
  grace_duration: string;
  stages: StageTerms[];
};
export type Material = {
  kind: "delivery" | "dispute" | "decision";
  schema_version: "1";
  order: string;
  stage: string;
  author: string;
  description: string;
  links: string[];
  commit: string;
};
export type Snapshot = Terms | Material;
// Restricted canonical JSON v1: sorted ASCII object keys, NFC/LF strings, no JS numbers.
export function canonical(value: unknown): string {
  if (value === null || typeof value === "boolean")
    return JSON.stringify(value);
  if (typeof value === "string")
    return JSON.stringify(value.normalize("NFC").replace(/\r\n?/g, "\n"));
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  )
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((value as any)[k])}`)
      .join(",")}}`;
  throw new Error(
    "Canonical snapshots contain only strings, booleans, null, arrays and objects",
  );
}
export async function digest(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonical(value));
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
export function integer(s: string, max = (1n << 127n) - 1n): bigint {
  if (!/^(0|[1-9][0-9]*)$/.test(s))
    throw Error("Use canonical nonnegative integers");
  const n = BigInt(s);
  if (n > max) throw Error("Integer overflow");
  return n;
}
export function validateTerms(t: Terms) {
  if (
    t.kind !== "terms" ||
    t.schema_version !== "1" ||
    t.network !== "Test SDF Network ; September 2015"
  )
    throw Error("Unsupported terms");
  for (const a of [t.provider, t.client, t.resolver])
    if (!StrKey.isValidEd25519PublicKey(a)) throw Error("Invalid role address");
  if (new Set([t.provider, t.client, t.resolver]).size !== 3)
    throw Error("Roles must differ");
  if (!StrKey.isValidContract(t.token)) throw Error("Invalid asset address");
  for (const s of [t.title, t.scope, t.exclusions, t.deliverables])
    if (!s?.trim()) throw Error("Complete all scope fields");
  if (t.stages.length < 1 || t.stages.length > 3)
    throw Error("Use 1–3 milestones");
  let sum = 0n;
  for (const s of t.stages) {
    if (
      !s.name.trim() ||
      !s.checklist.length ||
      s.checklist.some((x) => !x.trim())
    )
      throw Error("Complete milestone checklist");
    const a = integer(s.amount);
    if (a === 0n) throw Error("Positive amount required");
    sum += a;
    integer(sum.toString());
    const d = integer(s.delivery_duration, (1n << 64n) - 1n);
    if (t.fast ? d !== 120n : d < 86400n || d > 2592000n)
      throw Error("Invalid delivery duration");
  }
  const r = integer(t.review_duration),
    g = integer(t.grace_duration);
  integer(t.offer_expires_at, (1n << 64n) - 1n);
  if (
    t.fast ? r !== 60n || g !== 30n : r < 86400n || r > 604800n || g !== 86400n
  )
    throw Error("Invalid time rules");
}
export function matchTerms(t: Terms, o: any, hash: string) {
  validateTerms(t);
  const c = o.config;
  const fields = [
    "provider",
    "client",
    "resolver",
    "token",
    "schema_version",
    "offer_expires_at",
    "review_duration",
    "grace_duration",
  ] as const;
  if (
    c.terms_hash !== hash ||
    c.fast !== t.fast ||
    fields.some((k) => String(c[k]) !== String(t[k])) ||
    c.stages.length !== t.stages.length ||
    c.stages.some(
      (s: any, i: number) =>
        s.amount !== t.stages[i].amount ||
        s.delivery_duration !== t.stages[i].delivery_duration,
    )
  )
    throw Error("Snapshot does not match on-chain execution parameters");
  return true;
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

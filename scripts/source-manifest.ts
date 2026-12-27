import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const roots = ["contracts", "shared", "server", "web", "scripts", "docs"];
const files = [
  ".gitignore",
  ".env.example",
  "Cargo.toml",
  "Cargo.lock",
  "rust-toolchain.toml",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "README.md",
  "LICENSE",
  "deployments/testnet.json",
];
function walk(path: string) {
  for (const e of readdirSync(path, { withFileTypes: true })) {
    const p = path + "/" + e.name;
    if (e.isDirectory()) walk(p);
    else files.push(p);
  }
}
for (const root of roots) walk(root);
const digest = (p: string) =>
  createHash("sha256").update(readFileSync(p)).digest("hex");
const entries = Object.fromEntries(files.sort().map((f) => [f, digest(f)]));
const aggregate = createHash("sha256")
  .update(JSON.stringify(entries))
  .digest("hex");
writeFileSync(
  "evidence/source-manifest.json",
  JSON.stringify(
    {
      created_at: new Date().toISOString(),
      format:
        "sha256 exact file bytes, sorted file paths; aggregate sha256 of JSON.stringify(files)",
      aggregate,
      files: entries,
    },
    null,
    2,
  ) + "\n",
);
console.log("Source files:", files.length, "aggregate:", aggregate);

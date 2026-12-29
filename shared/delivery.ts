import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { join, posix } from "node:path";

export const MANIFEST = "deliverables/manifest.json";
export const inputRoots = [
  "contracts",
  "shared",
  "server",
  "web",
  "scripts",
  "docs",
  "deployments",
  "evidence",
  "deliverables",
  "demo-video",
];
const rootFiles = [
  ".gitignore",
  ".env.example",
  "Cargo.toml",
  "Cargo.lock",
  "rust-toolchain.toml",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vercel.json",
  "README.md",
  "LICENSE",
];
const excludedDirectories = new Set([
  ".git",
  "node_modules",
  "work",
  "target",
  "dist",
  "__pycache__",
  ".aws",
  ".codex",
  ".agents",
]);
export const excludedName = (name: string) =>
  name === ".DS_Store" ||
  /\.py[cod]$/i.test(name) ||
  (name.startsWith(".env") && name !== ".env.example") ||
  /\.(?:sqlite(?:3)?(?:-wal|-shm)?|pem|key|p12|pfx|keystore|jks|log)$/i.test(
    name,
  ) ||
  /(?:^|[-_])keys\.json$/i.test(name) ||
  /^(?:credentials|secrets)\.json$/i.test(name);
export const sha256 = (bytes: Uint8Array | string) =>
  createHash("sha256").update(bytes).digest("hex");
export type FileRecord = { sha256: string; bytes: number };
export type FileMap = Record<string, FileRecord>;

export function deliveryFiles(root: string): string[] {
  const files: string[] = [];
  function inspect(path: string) {
    const name = posix.basename(path);
    if (path === MANIFEST || excludedName(name)) return;
    const stat = lstatSync(join(root, path));
    if (stat.isSymbolicLink())
      throw Error("Symlink is outside the delivery policy: " + path);
    if (stat.isDirectory()) {
      if (!excludedDirectories.has(name))
        for (const entry of readdirSync(join(root, path)).sort())
          inspect(path + "/" + entry);
    } else if (stat.isFile()) files.push(path);
  }
  for (const path of [...rootFiles, ...inputRoots])
    if (existsSync(join(root, path))) inspect(path);
  return files.sort();
}
export function fileMap(root: string, paths = deliveryFiles(root)): FileMap {
  return Object.fromEntries(
    [...paths].sort().map((path) => {
      const data = readFileSync(join(root, path));
      return [path, { sha256: sha256(data), bytes: data.byteLength }];
    }),
  );
}
// Keep ordering independent of locale for cross-machine reproduction.
export const aggregateFiles = (files: FileMap) =>
  sha256(
    JSON.stringify(
      Object.fromEntries(
        Object.keys(files)
          .sort()
          .map((path) => [path, files[path]]),
      ),
    ),
  );
export function sourceInputs(root: string) {
  const names = deliveryFiles(root).filter(
    (path) =>
      /^(?:contracts|shared|server|web|scripts)\//.test(path) ||
      [
        ".env.example",
        ".gitignore",
        "Cargo.toml",
        "Cargo.lock",
        "rust-toolchain.toml",
        "package.json",
        "package-lock.json",
        "tsconfig.json",
        "vercel.json",
      ].includes(path),
  );
  const files = fileMap(root, names);
  return { aggregate: aggregateFiles(files), files };
}
export function checkManifest(
  root: string,
  manifest: { version: number; aggregate: string; files: FileMap },
) {
  if (
    manifest.version !== 2 ||
    !manifest.files ||
    typeof manifest.files !== "object" ||
    Array.isArray(manifest.files)
  )
    throw Error("Unsupported delivery manifest");
  const names = Object.keys(manifest.files);
  for (const path of names) {
    if (
      path === MANIFEST ||
      path.startsWith("/") ||
      path.includes("\\") ||
      posix.normalize(path) !== path ||
      path.split("/").includes("..")
    )
      throw Error("Unsafe or self-referencing manifest path: " + path);
  }
  const current = fileMap(root),
    errors: string[] = [];
  for (const path of names) {
    if (!current[path]) errors.push("Missing or excluded: " + path);
    else if (
      current[path].sha256 !== manifest.files[path].sha256 ||
      current[path].bytes !== manifest.files[path].bytes
    )
      errors.push("Changed: " + path);
  }
  for (const path of Object.keys(current))
    if (!(path in manifest.files)) errors.push("Unlisted: " + path);
  if (aggregateFiles(manifest.files) !== manifest.aggregate)
    errors.push("Aggregate mismatch");
  return errors;
}

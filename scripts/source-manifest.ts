import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  aggregateFiles,
  checkManifest,
  deliveryFiles,
  excludedName,
  fileMap,
  MANIFEST,
  sha256,
  sourceInputs,
} from "../shared/delivery.ts";

// New deliveries never overwrite evidence/source-manifest.json or the Git index.
const root = process.cwd();
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" }).trim();
const source = sourceInputs(root);
function provenance() {
  const verification = read("deliverables/verification.json");
  if (
    verification.source_aggregate !== source.aggregate ||
    verification.checks.some((c: any) => c.exit_code !== 0)
  )
    throw Error(
      "Current source lacks matching successful delivery verification. Run npm run verify:delivery.",
    );
  if (verification.checks.length !== 4)
    throw Error("Missing local verification checks");
  const browser = read("deliverables/browser-results.json");
  if (
    browser.realTransactions !== 0 ||
    browser.pageErrors.length ||
    !browser.results.length ||
    browser.source_aggregate !== source.aggregate
  )
    throw Error("Browser fixture verification missing or failed");
  return { verification, browser };
}
if (process.argv.includes("--check")) {
  const manifest = read(MANIFEST);
  const errors = checkManifest(root, manifest);
  provenance();
  if (manifest.source_aggregate !== source.aggregate)
    errors.push("Source provenance mismatch");
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    `Verified ${Object.keys(manifest.files).length} exact files; aggregate ${manifest.aggregate}. Historical evidence is included, not rewritten.`,
  );
} else {
  const { verification, browser } = provenance();
  mkdirSync("deliverables", { recursive: true });
  const created = new Date().toISOString(),
    base = git("rev-parse", "HEAD");
  const raw = execFileSync(
    "git",
    ["status", "--porcelain=v1", "-z", "--untracked-files=all"],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean);
  const statuses = new Map<string, string>();
  for (let i = 0; i < raw.length; i++) {
    const status = raw[i].slice(0, 2),
      path = raw[i].slice(3);
    statuses.set(path, status);
    if (/[RC]/.test(status)) i++;
  }
  // Output names are included even on the first run, before they exist in git status.
  for (const path of [
    MANIFEST,
    "deliverables/submission-files.json",
    "deliverables/submission-files.md",
  ])
    if (!statuses.has(path)) statuses.set(path, "??");
  const allowed = new Set([
    ...deliveryFiles(root),
    MANIFEST,
    "deliverables/submission-files.json",
    "deliverables/submission-files.md",
  ]);
  const pending = [...statuses]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([path, status]) => ({
      path,
      status,
      group:
        (!path.includes("/") && path.endsWith(".md")) ||
        path.startsWith("docs/")
          ? "documentation"
          : path.startsWith("deliverables/")
            ? "delivery artifacts"
            : "implementation and tests",
      recommendation: status.includes("D")
        ? "include deletion"
        : allowed.has(path) && !excludedName(path.split("/").at(-1)!)
          ? "include"
          : "review separately; excluded from delivery scope",
    }));
  const inventory = {
    created_at: created,
    base_commit: base,
    action: "Review inventory only; no staging, commit or push",
    files: pending,
  };
  writeFileSync(
    "deliverables/submission-files.json",
    JSON.stringify(inventory, null, 2) + "\n",
  );
  const md = [
    "# Pending submission inventory",
    "",
    `Generated ${created}; base commit \`${base}\`.`,
    "",
    "This is a review list. Nothing was staged, committed or pushed. Status codes are from the working tree at generation time. The three generated inventory/manifest outputs are planned new files on a first run.",
    "",
    "| Group | Status | File | Recommendation |",
    "| --- | --- | --- | --- |",
    ...pending.map(
      (f) =>
        `| ${f.group} | \`${f.status}\` | ${f.status.includes("D") ? `\`${f.path}\`` : `[${f.path}](../${f.path})`} | ${f.recommendation} |`,
    ),
    "",
    "Keep the implementation, tests, current docs and delivery artifacts together. Historical evidence is preserved as already tracked input; it does not need an unrelated rewrite. Deleted files are listed as plain paths without links.",
    "",
    "Excluded from submission scope: `.env` except `.env.example`, key/credential exports, SQLite and WAL files, local `work/`, `node_modules/`, `target/`, `dist/` and temporary browser profiles/screenshots. No broad `git add .` is executed by these tools.",
    "",
    "Before a later commit: rerun `npm run check:delivery`, review `git diff` and `git status`, then choose explicit paths to stage. A subsequent commit/push is a separate owner action.",
    "",
  ];
  writeFileSync("deliverables/submission-files.md", md.join("\n"));
  const files = fileMap(root);
  const manifest = {
    version: 2,
    created_at: created,
    format:
      "SHA-256 exact file bytes; files sorted by path; aggregate SHA-256 of JSON.stringify(files)",
    git: {
      base_commit: base,
      commit_includes_delivery: false,
      state: "uncommitted working-tree snapshot",
    },
    historical_manifest: {
      path: "evidence/source-manifest.json",
      sha256: sha256(readFileSync("evidence/source-manifest.json")),
    },
    source_aggregate: source.aggregate,
    verification: {
      path: "deliverables/verification.json",
      checked_at: verification.completed_at,
      browser_fixture_checked_at: browser.checkedAt,
    },
    exclusions: [
      MANIFEST + " (self-reference)",
      "local credentials and databases",
      "dependency/build caches and temporary browser profiles",
    ],
    aggregate: aggregateFiles(files),
    files,
  };
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  console.log(
    `Wrote ${MANIFEST}: ${Object.keys(files).length} files; ${pending.length} pending paths; aggregate ${manifest.aggregate}. No Git mutation.`,
  );
}

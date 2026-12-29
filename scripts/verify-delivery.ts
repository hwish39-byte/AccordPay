import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";
import { sourceInputs } from "../shared/delivery.ts";
const before = sourceInputs(process.cwd());
mkdirSync("deliverables/logs", { recursive: true });
const started = new Date().toISOString();
const checkEnvironment: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: "1" };
delete checkEnvironment.FORCE_COLOR;
const specs = [
  {
    name: "shared-service",
    command: "npm",
    args: ["test"],
    log: "deliverables/logs/service-tests.txt",
  },
  {
    name: "contract",
    command: "npm",
    args: ["run", "test:contract"],
    log: "deliverables/logs/contract-tests.txt",
  },
  {
    name: "build",
    command: "npm",
    args: ["run", "build"],
    log: "deliverables/logs/web-build.txt",
  },
  {
    name: "diff-check",
    command: "git",
    args: ["diff", "--check"],
    log: "deliverables/logs/diff-check.txt",
  },
];
const checks = await Promise.all(
  specs.map(
    (spec) =>
      new Promise<any>((resolve) => {
        const at = new Date().toISOString(),
          child = spawn(spec.command, spec.args, {
            stdio: ["ignore", "pipe", "pipe"],
            env: checkEnvironment,
          });
        let output = "";
        child.stdout.on("data", (data) => {
          output += data.toString();
        });
        child.stderr.on("data", (data) => {
          output += data.toString();
        });
        child.on("error", (error) => {
          output += error.message;
        });
        child.on("close", (code) => {
          const text = stripVTControlCharacters(output);
          writeFileSync(
            spec.log,
            `$ ${spec.command} ${spec.args.join(" ")}\nStarted: ${at}\nCompleted: ${new Date().toISOString()}\nExit: ${code}\n\n${text}`,
          );
          const tests =
            spec.name === "shared-service"
              ? Number(text.match(/(?:ℹ|#) tests (\d+)/)?.[1])
              : spec.name === "contract"
                ? Number(text.match(/test result: ok\. (\d+) passed/)?.[1])
                : null;
          console.log(
            `${spec.name}: exit ${code}${tests ? `; ${tests} tests passed` : ""}`,
          );
          resolve({
            name: spec.name,
            command: [spec.command, ...spec.args],
            started_at: at,
            completed_at: new Date().toISOString(),
            exit_code: code ?? 1,
            tests_passed: tests,
            log: spec.log,
          });
        });
      }),
  ),
);
const after = sourceInputs(process.cwd());
if (after.aggregate !== before.aggregate)
  throw Error(
    "Source inputs changed during verification; rerun after edits stop",
  );
const buildPassed = checks.find((c) => c.name === "build")?.exit_code === 0;
if (buildPassed) {
  const bundle = JSON.parse(readFileSync("dist/bundle-report.json", "utf8"));
  writeFileSync(
    "deliverables/bundle-report.json",
    JSON.stringify(bundle, null, 2) + "\n",
  );
}
writeFileSync(
  "deliverables/verification.json",
  JSON.stringify(
    {
      version: 1,
      started_at: started,
      completed_at: new Date().toISOString(),
      mode: "local automated checks; no new chain execution or wallet signing",
      source_aggregate: after.aggregate,
      source_files: after.files,
      checks,
      bundle: buildPassed ? "deliverables/bundle-report.json" : null,
      browser_results: "deliverables/browser-results.json",
    },
    null,
    2,
  ) + "\n",
);
if (
  checks.some(
    (c) =>
      c.exit_code !== 0 ||
      (c.name === "shared-service" && !c.tests_passed) ||
      (c.name === "contract" && !c.tests_passed),
  )
)
  process.exitCode = 1;

import { spawn } from "node:child_process";
const api = spawn(
  process.execPath,
  ["--use-env-proxy", "--import", "tsx", "server/index.ts"],
  { stdio: "inherit" },
);
const web = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "--config", "web/vite.config.ts"],
  { stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    api.kill(signal);
    web.kill(signal);
    process.exit();
  });

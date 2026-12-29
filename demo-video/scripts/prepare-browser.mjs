import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
const root = resolve(import.meta.dirname, "../..");
const { draft: d } = JSON.parse(
  readFileSync(resolve(root, "docs/demo-video/order-inputs.json")),
);
const output = resolve(root, "work/demo-video");
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  page.setDefaultTimeout(10000);
  await page.goto("http://127.0.0.1:5173/app/projects/new", {
    waitUntil: "domcontentloaded",
  });
  const click = (name) => page.getByRole("button", { name }).click();
  const fill = (label, value) => page.getByLabel(label).fill(value);
  await page.getByRole("button", { name: /Use this template/ }).waitFor();
  const writer = spawn(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      "5",
      "-i",
      "pipe:0",
      "-vf",
      "fps=30,format=yuv420p",
      "-c:v",
      "libx264",
      "-movflags",
      "+faststart",
      resolve(output, "draft-preview.mp4"),
    ],
    { stdio: ["pipe", "ignore", "inherit"] },
  );
  const done = once(writer, "close");
  async function hold(n = 8) {
    const frame = await page.screenshot({ type: "png" });
    for (let i = 0; i < n; i++)
      if (!writer.stdin.write(frame)) await once(writer.stdin, "drain");
  }
  try {
    await hold();
    await click(/Use this template/);
    for (const [key, label] of Object.entries({
      title: "Project name",
      client: "Client wallet address",
      scope: "Included work",
      exclusions: "Excluded work",
      deliverables: "Deliverables",
    }))
      await fill(label, d[key]);
    await hold(13);
    await click(/Continue/);
    for (const [i, stage] of d.stages.entries()) {
      for (const key of ["name", "amount", "duration", "checklist"])
        await fill(
          "Milestone " +
            (i + 1) +
            " " +
            ({ duration: "delivery", checklist: "acceptance" }[key] || key),
          stage[key],
        );
      await hold(8);
    }
    await click(/Continue/);
    await fill("Review window", d.review);
    await fill("Offer validity", d.offer);
    await hold(10);
    await click(/Continue/);
    await page.getByText(/Full escrow: 20(?:\.0+)? DemoUSD/).waitFor();
    await page
      .getByRole("button", { name: /Connect wallet to prepare/ })
      .scrollIntoViewIfNeeded();
    await hold(15);
    console.log("Preview verified. No wallet connected.");
  } finally {
    writer.stdin.end();
    if ((await done)[0]) throw Error("Encoder failure");
  }
} finally {
  await browser.close();
}

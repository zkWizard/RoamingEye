/**
 * Stills for the loading pass. One browser per shot.
 * A desktop city frame stops the next draw once the photo has had a moment,
 * because a screenshot does not return while software WebGL is still drawing.
 * A phone frame is one screenshot, then the browser closes.
 *
 * SMOOTH_PHASE  before (default) or after
 * SMOOTH_PORT   preview port (default 4193)
 * SMOOTH_ONLY   substring of a shot name
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const PHASE = process.env.SMOOTH_PHASE ?? "before";
const PORT = Number(process.env.SMOOTH_PORT ?? 4193);
const ONLY = process.env.SMOOTH_ONLY ?? "";
const R2 = PHASE === "r2";
const OUT = R2
  ? "docs/shots/smooth-loading"
  : `docs/shots/smooth-loading/${PHASE}`;

const PARIS = "#lat=48.86&lon=2.35&alt=0.08&layer=ndvi";

const shots = [
  { name: "desk-globe", width: 1440, height: 900, hash: "", settle: 6000 },
  {
    name: "phone-globe",
    width: 390,
    height: 844,
    hash: "",
    settle: 8000,
    phone: true,
  },
  {
    name: "desk-city",
    width: 1440,
    height: 900,
    hash: PARIS,
    hold: true,
    holdAt: 800,
  },
  {
    name: "phone-city",
    width: 390,
    height: 844,
    hash: PARIS,
    phone: true,
    dpr: 1,
    hold: true,
    holdAt: 2000,
  },
];

function startPreview(port) {
  const viteBin = join(process.cwd(), "node_modules", "vite", "bin", "vite.js");
  const child = spawn(
    process.execPath,
    [
      viteBin,
      "preview",
      "--port",
      String(port),
      "--strictPort",
      "--host",
      "127.0.0.1",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );
  const url = `http://127.0.0.1:${port}/`;
  const ready = (async () => {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (child.exitCode != null) throw new Error("preview exited");
      try {
        const res = await fetch(url);
        if (res.ok) return url;
      } catch {
        // Not listening yet.
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error("preview did not start");
  })();
  return {
    url: ready,
    stop() {
      if (child.exitCode == null) child.kill("SIGTERM");
    },
  };
}

async function one(base, shot) {
  console.log("BEGIN", shot.name);
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-features=CDPScreenshotNewSurface",
    ],
  });
  const context = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: shot.dpr ?? (shot.phone ? 2 : 1),
    colorScheme: "dark",
    hasTouch: Boolean(shot.phone),
    isMobile: Boolean(shot.phone),
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  await page.addInitScript(
    ({ hold, holdAt }) => {
      try {
        window.localStorage.setItem("roamingeye:stories-welcome", "done");
        window.localStorage.setItem("roamingeye:time-hint", "done");
        window.localStorage.setItem("roamingeye:theme", "dark");
      } catch {
        // The theme attribute below still applies.
      }
      document.documentElement.setAttribute("data-theme", "dark");
      if (!hold) return;
      const orig = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) =>
        orig((time) => {
          if (window.__stopFrames) return;
          cb(time);
        });
      const arm = window.setInterval(() => {
        if (window.performance.now() < holdAt) return;
        window.clearInterval(arm);
        window.__stopFrames = true;
        window.console.error("HELD");
      }, 300);
    },
    { hold: Boolean(shot.hold), holdAt: shot.holdAt ?? 7000 }
  );
  let held = false;
  page.on("console", (msg) => {
    if (msg.text().includes("HELD")) held = true;
  });
  try {
    await page.goto(new URL(shot.hash || "/", base).href, {
      waitUntil: "domcontentloaded",
      timeout: 90_000,
    });
    if (shot.hold) {
      const start = Date.now();
      while (!held && Date.now() - start < 30_000) {
        await page.waitForTimeout(400);
      }
    } else {
      await page.waitForTimeout(shot.settle ?? 6000);
    }
    console.log("SETTLED", shot.name, held ? "held" : "open");
    const file = `${OUT}/${R2 ? "r2-" : ""}${shot.name}.jpg`;
    const client = await page.context().newCDPSession(page);
    const shotResult = await Promise.race([
      client.send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 82,
        fromSurface: false,
        captureBeyondViewport: false,
      }),
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error("screenshot hung")), 12_000);
      }),
    ]);
    const { writeFileSync } = await import("node:fs");
    writeFileSync(file, Buffer.from(shotResult.data, "base64"));
    console.log("SHOT", file);
  } finally {
    await browser.close().catch(() => {});
  }
}

async function main() {
  if (!existsSync("dist/index.html")) {
    execFileSync("npm", ["run", "build"], { stdio: "inherit" });
  }
  mkdirSync(OUT, { recursive: true });
  const preview = startPreview(PORT);
  try {
    const base = await preview.url;
    for (const shot of shots) {
      if (ONLY && !shot.name.includes(ONLY)) continue;
      try {
        await one(base, shot);
      } catch (err) {
        console.error(
          "SHOT_FAIL",
          shot.name,
          err instanceof Error ? err.message : err
        );
      }
    }
  } finally {
    preview.stop();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

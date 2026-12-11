/**
 * Before and after shots of Near here, alone and with a volcano card.
 * Desktop is 1440x900. Phone is 390x844. Dark theme, so the glass sits
 * on the same background the app uses.
 *
 *   node scripts/capture-near-here-card-preview.mjs before
 *   node scripts/capture-near-here-card-preview.mjs after
 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.argv[2] === "after" ? "after" : "before";
const only = process.argv[3] ?? "both";
const frameName = process.argv[4] ?? "";
const outDir = new URL("../docs/near-here-card-preview/", import.meta.url);
await mkdir(outDir, { recursive: true });

const TOKYO = "/#lat=35.68&lon=139.69&alt=0.08";

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page, path) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:time-hint", "done");
    window.localStorage.setItem("roamingeye:theme", "dark");
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`http://127.0.0.1:5173${path}`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        window.getComputedStyle(loader).visibility === "hidden"
      );
    },
    null,
    { timeout: 45000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.documentElement.setAttribute("data-theme", "dark");
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForFunction(
    () => {
      const card = document.querySelector(".near-here:not([hidden])");
      const text = card?.textContent ?? "";
      return text.includes("km") || text.includes("Nothing else nearby");
    },
    null,
    { timeout: 30000 }
  );
  await page
    .waitForFunction(
      () => {
        const text =
          document.querySelector(".near-here__weather")?.textContent ?? "";
        return text.length > 0 && !text.includes("Checking");
      },
      null,
      { timeout: 15000 }
    )
    .catch(() => undefined);
  await page.waitForTimeout(1200);
  return errors;
}

async function enableVolcanoes(page) {
  await page.evaluate(() => {
    const button = document.querySelector('[data-overlay="volcanoes"]');
    if (button && button.getAttribute("aria-pressed") !== "true")
      button.click();
  });
  await page.waitForTimeout(1200);
}

async function tapPoint(page, x, y) {
  const result = await Promise.race([
    page.evaluate(
      ({ x, y }) => {
        const top = document.elementFromPoint(x, y);
        const id = top?.id || top?.className || "none";
        if (!top || top.id !== "globe") return id;
        for (const type of ["pointerdown", "pointerup"]) {
          top.dispatchEvent(
            new window.PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              clientX: x,
              clientY: y,
              button: 0,
              pointerId: 1,
              pointerType: "mouse",
              isPrimary: true,
            })
          );
        }
        return "fired";
      },
      { x, y }
    ),
    new Promise((resolve) => setTimeout(() => resolve("timeout"), 8000)),
  ]);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const title = await Promise.race([
    page.evaluate(
      () =>
        document
          .querySelector(".entity-card:not([hidden]) .entity-card__title")
          ?.textContent?.trim() ?? ""
    ),
    new Promise((resolve) => setTimeout(() => resolve(""), 4000)),
  ]);
  console.log("try", x, y, result, title || "-");
  return title;
}

async function tapFuji(page) {
  const result = await Promise.race([
    page.evaluate(() => {
      const DEG = Math.PI / 180;
      const F = 1 / 298.257223563;
      const polar = (1 - F) * (1 - F);
      const globeLat = (geodetic) =>
        (Math.atan(Math.tan(geodetic * DEG) * polar) * 180) / Math.PI;
      const toVec = (lat, lon, radius) => {
        const phi = (90 - lat) * DEG;
        const theta = (lon + 180) * DEG;
        return [
          -radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta),
        ];
      };
      const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const cross = (a, b) => [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
      ];
      const norm = (a) => {
        const n = Math.hypot(a[0], a[1], a[2]) || 1;
        return [a[0] / n, a[1] / n, a[2] / n];
      };
      const eye = toVec(35.68, 139.69, 1.08);
      const zAxis = norm(eye);
      const xAxis = norm(cross([0, 1, 0], zAxis));
      const yAxis = cross(zAxis, xAxis);
      const marker = toVec(globeLat(35.361), 138.728, 1.005);
      const rel = sub(marker, eye);
      const camX = dot(rel, xAxis);
      const camY = dot(rel, yAxis);
      const camZ = dot(rel, zAxis);
      const f = 1 / Math.tan((22.5 * Math.PI) / 180);
      const canvas = document.querySelector("canvas");
      if (!canvas) return { error: "no-canvas" };
      const rect = canvas.getBoundingClientRect();
      const aspect = rect.width / rect.height;
      const ndcX = (camX * f) / (-camZ * aspect);
      const ndcY = (camY * f) / -camZ;
      const x = rect.left + (ndcX * 0.5 + 0.5) * rect.width;
      const y = rect.top + (-ndcY * 0.5 + 0.5) * rect.height;
      const top = document.elementFromPoint(x, y);
      const pressed =
        document
          .querySelector('[data-overlay="volcanoes"]')
          ?.getAttribute("aria-pressed") ?? "";
      if (top && top.id === "globe") {
        for (const type of ["pointerdown", "pointerup"]) {
          top.dispatchEvent(
            new window.PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              clientX: x,
              clientY: y,
              button: 0,
              pointerId: 1,
              pointerType: "mouse",
              isPrimary: true,
            })
          );
        }
      }
      return {
        x: Math.round(x),
        y: Math.round(y),
        top: top?.id ?? top?.className ?? "none",
        pressed,
      };
    }),
    new Promise((resolve) =>
      setTimeout(() => resolve({ error: "timeout" }), 8000)
    ),
  ]);
  console.log("tap", JSON.stringify(result));
  await new Promise((resolve) => setTimeout(resolve, 1800));
  return page.evaluate(
    () =>
      document
        .querySelector(".entity-card:not([hidden]) .entity-card__title")
        ?.textContent?.trim() ?? ""
  );
}

async function shot(page, name) {
  const file = new URL(`${phase}-${name}.jpg`, outDir);
  await page.screenshot({
    path: file.pathname,
    type: "jpeg",
    quality: 82,
    animations: "disabled",
    timeout: 70000,
  });
  const report = await page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el || el.hidden) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
      return {
        t: Math.round(r.top),
        l: Math.round(r.left),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    };
    const near = document.querySelector(".near-here");
    return {
      near: box(".near-here:not(.is-yielded)"),
      nearText: (near?.textContent ?? "").replace(/\s+/g, " ").slice(0, 280),
      card: box(".entity-card:not([hidden])"),
      cardTitle:
        document.querySelector(".entity-card:not([hidden]) .entity-card__title")
          ?.textContent ?? "",
      close: box(".near-here__close"),
    };
  });
  console.log(phase, name, JSON.stringify(report));
  console.log("  saved", file.pathname);
}

const frames = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

async function withPage(frame, run) {
  const context = await browser.newContext({
    viewport: { width: frame.width, height: frame.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  try {
    await run(page);
  } finally {
    await Promise.race([
      context.close(),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
  }
}

for (const frame of frames) {
  if (frameName && frame.name !== frameName) continue;
  console.log("boot", frame.name, only);
  try {
    await withPage(frame, async (page) => {
      const errors = await boot(page, TOKYO);
      if (only !== "volcano" && only !== "markers") {
        await shot(page, `near-here-${frame.name}`);
        if (errors.length) console.log(errors.slice(0, 3).join("\n"));
      }
      if (only === "near") return;
      await enableVolcanoes(page);
      if (only === "markers") {
        await shot(page, `markers-${frame.name}`);
        return;
      }
      const title = frame.name.startsWith("phone")
        ? await tapPoint(page, 64, 491)
        : await tapFuji(page);
      console.log(frame.name, "tapped", title || "(no card)");
      await page.waitForTimeout(400);
      await shot(page, `volcano-${frame.name}`);
    });
  } catch (error) {
    console.log(frame.name, "failed", error);
  }
}

await browser.close();

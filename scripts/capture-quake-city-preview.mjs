/**
 * Before and after shots of the Earthquakes and Cities overlays and
 * their detail cards. Desktop is 1440x900. Phone is 390x844.
 * Dark theme, so the glass sits on the same background the app uses.
 *
 * One pointer dispatch per page, then the shot. A second click on the
 * same SwiftShader page does not return.
 *
 *   node scripts/capture-quake-city-preview.mjs before
 *   node scripts/capture-quake-city-preview.mjs after
 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.argv[2] === "after" ? "after" : "before";
const only = process.argv[3] ?? "both";
const frameName = process.argv[4] ?? "";
const skipTap = process.argv.includes("--notap");
const outDir = new URL("../docs/quake-city-cards-preview/", import.meta.url);
await mkdir(outDir, { recursive: true });

// A recent offshore quake, so the card, the coast, and the ocean share
// the frame. The feed is the live 30 day summary.
const QUAKE = { lat: 37.24, lon: 142.19 };
const TOKYO = { lat: 35.687, lon: 139.7495 };

function quakeView(width) {
  // Phone keeps the mark near the middle. A wider desktop frame shows
  // the coast and the ocean around the same quake.
  if (width <= 540) return "/#lat=36.15&lon=142.19&alt=0.10";
  return "/#lat=35.4&lon=140.6&alt=0.14";
}

function cityView(width) {
  if (width <= 540) return "/#lat=35.687&lon=139.75&alt=0.08";
  return "/#lat=35.2&lon=139.75&alt=0.08";
}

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
  await page.evaluate(async () => {
    document.documentElement.setAttribute("data-theme", "dark");
    document.getElementById("time-hint")?.setAttribute("hidden", "");
    if (document.fonts?.ready) await document.fonts.ready;
  });
  await page.waitForTimeout(800);
  return errors;
}

async function pressOverlay(page, id) {
  await page.evaluate((overlayId) => {
    const button = document.querySelector(`[data-overlay="${overlayId}"]`);
    if (button && button.getAttribute("aria-pressed") !== "true") {
      button.click();
    }
  }, id);
}

async function project(page, lat, lon, radius) {
  return page.evaluate(
    ({ lat, lon, radius }) => {
      const DEG = Math.PI / 180;
      const F = 1 / 298.257223563;
      const polar = (1 - F) * (1 - F);
      const globeLat = (Math.atan(Math.tan(lat * DEG) * polar) * 180) / Math.PI;
      const toVec = (latitude, longitude, r) => {
        const phi = (90 - latitude) * DEG;
        const theta = (longitude + 180) * DEG;
        return [
          -r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta),
        ];
      };
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const eyeLat = Number(hash.get("lat"));
      const eyeLon = Number(hash.get("lon"));
      const alt = Number(hash.get("alt"));
      const eye = toVec(eyeLat, eyeLon, 1 + (Number.isFinite(alt) ? alt : 0.2));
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
      const zAxis = norm(eye);
      const xAxis = norm(cross([0, 1, 0], zAxis));
      const yAxis = cross(zAxis, xAxis);
      const marker = toVec(globeLat, lon, radius);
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
      return {
        x: Math.round(x),
        y: Math.round(y),
        hash: window.location.hash.slice(0, 160),
      };
    },
    { lat, lon, radius }
  );
}

async function tapOnce(page, x, y) {
  const result = await Promise.race([
    page.evaluate(
      ({ x, y }) => {
        const globeAt = (px, py) => {
          const top = document.elementFromPoint(px, py);
          return top?.id === "globe" ? top : null;
        };
        let target = globeAt(x, y);
        let used = { x, y };
        if (!target) {
          for (let step = 8; step <= 36 && !target; step += 8) {
            for (const [dx, dy] of [
              [0, -step],
              [0, step],
              [-step, 0],
              [step, 0],
            ]) {
              const hit = globeAt(x + dx, y + dy);
              if (hit) {
                target = hit;
                used = { x: x + dx, y: y + dy };
                break;
              }
            }
          }
        }
        const id =
          target?.id || document.elementFromPoint(x, y)?.className || "none";
        if (!target) return { id, fired: false, ...used };
        for (const type of ["pointerdown", "pointerup"]) {
          target.dispatchEvent(
            new window.PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              clientX: used.x,
              clientY: used.y,
              button: 0,
              pointerId: 1,
              pointerType: "mouse",
              isPrimary: true,
            })
          );
        }
        return { id, fired: true, ...used };
      },
      { x, y }
    ),
    new Promise((resolve) =>
      setTimeout(() => resolve({ id: "timeout" }), 8000)
    ),
  ]);
  console.log("tap", x, y, JSON.stringify(result));
  await new Promise((resolve) => setTimeout(resolve, 1600));
  const title = await Promise.race([
    page.evaluate(
      () =>
        document
          .querySelector(".entity-card:not([hidden]) .entity-card__title")
          ?.textContent?.trim() ?? ""
    ),
    new Promise((resolve) => setTimeout(() => resolve(""), 4000)),
  ]);
  return title;
}

function overlaps(a, b) {
  if (!a || !b) return false;
  return !(
    a.l + a.w <= b.l ||
    b.l + b.w <= a.l ||
    a.t + a.h <= b.t ||
    b.t + b.h <= a.t
  );
}

async function shot(page, name) {
  const file = new URL(`${skipTap ? "locate" : phase}-${name}.jpg`, outDir);
  await page.screenshot({
    path: file.pathname,
    type: "jpeg",
    quality: 82,
    animations: "disabled",
    timeout: 120000,
  });
  const report = await page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden")
        return null;
      if (el.hidden) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
      return {
        t: Math.round(r.top),
        l: Math.round(r.left),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    };
    const card = document.querySelector(".entity-card:not([hidden])");
    const fields = [...(card?.querySelectorAll("dd") ?? [])].map(
      (node) => node.textContent ?? ""
    );
    const close = card?.querySelector(".entity-card__close");
    const closeBox = close?.getBoundingClientRect();
    return {
      card: box(".entity-card:not([hidden])"),
      title: card?.querySelector(".entity-card__title")?.textContent ?? "",
      fields,
      closeH: closeBox ? Math.round(closeBox.height) : 0,
      closeText: close?.textContent ?? "",
      legend: (document.querySelector(".legend__keys")?.textContent ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 240),
      legendBox: box(".legend__keys"),
      search: box(".search"),
      dock: box("#controls"),
      tilt: box(".tilt-dock"),
      labels: document.querySelectorAll(".city-label:not([hidden])").length,
    };
  });
  const hits = {
    search: overlaps(report.card, report.search),
    dock: overlaps(report.card, report.dock),
    tilt: overlaps(report.card, report.tilt),
  };
  console.log(phase, name, JSON.stringify({ ...report, hits }));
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
    colorScheme: "dark",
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
  if (only === "both" || only === "quakes") {
    console.log("quakes", frame.name);
    try {
      await withPage(frame, async (page) => {
        const errors = await boot(page, quakeView(frame.width));
        await pressOverlay(page, "quakes");
        await page
          .waitForFunction(
            () =>
              (
                document.querySelector(".legend__keys")?.textContent ?? ""
              ).includes("Quake") ||
              (
                document.querySelector(".legend__keys")?.textContent ?? ""
              ).includes("How deep") ||
              (
                document.querySelector(".legend__keys")?.textContent ?? ""
              ).includes("Shallow"),
            null,
            { timeout: 20000 }
          )
          .catch(() => undefined);
        await page.waitForTimeout(2500);
        if (phase === "after" && frame.width <= 540) {
          await page.evaluate(() => {
            const dock = document.querySelector("#controls");
            if (dock?.classList.contains("is-collapsed")) {
              document.querySelector("#hud-collapse")?.click();
            }
          });
          await page.waitForTimeout(500);
        }
        const tapLat = frame.width <= 540 ? QUAKE.lat + 0.37 : QUAKE.lat;
        const point = await project(page, tapLat, QUAKE.lon, 1.006);
        console.log("quake point", JSON.stringify(point));
        if (!skipTap) {
          const title = await tapOnce(page, point.x, point.y);
          console.log(frame.name, "quake card", title || "(none)");
          if (phase === "after" && frame.width <= 540) {
            await page.evaluate(() => {
              document
                .querySelector("#controls")
                ?.classList.remove("is-collapsed");
            });
            await page.waitForTimeout(600);
          }
        }
        if (errors.length) console.log(errors.slice(0, 3).join("\n"));
        await shot(page, `earthquakes-${frame.name}`);
      });
    } catch (error) {
      console.log(frame.name, "quakes failed", error);
    }
  }
  if (only === "both" || only === "cities") {
    console.log("cities", frame.name);
    try {
      await withPage(frame, async (page) => {
        const errors = await boot(page, cityView(frame.width));
        await pressOverlay(page, "cities");
        await page
          .waitForFunction(
            () =>
              document.querySelectorAll(".city-label:not([hidden])").length > 0,
            null,
            { timeout: 15000 }
          )
          .catch(() => undefined);
        await page.waitForTimeout(1500);
        const fromLabel = await page.evaluate(() => {
          const label = [...document.querySelectorAll(".city-label")].find(
            (el) => (el.textContent ?? "").trim() === "Tokyo"
          );
          const match = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(
            label?.style.transform ?? ""
          );
          if (!match) return null;
          return {
            x: Math.round(Number(match[1])),
            y: Math.round(Number(match[2])),
          };
        });
        const point =
          fromLabel ?? (await project(page, TOKYO.lat, TOKYO.lon, 1.004));
        console.log("city label", JSON.stringify(fromLabel));
        console.log("city point", JSON.stringify(point));
        const title = await tapOnce(page, point.x, point.y);
        console.log(frame.name, "city card", title || "(none)");
        if (errors.length) console.log(errors.slice(0, 3).join("\n"));
        await shot(page, `cities-${frame.name}`);
      });
    } catch (error) {
      console.log(frame.name, "cities failed", error);
    }
  }
}

await browser.close();

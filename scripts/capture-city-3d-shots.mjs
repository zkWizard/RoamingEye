// Before and after frames for the tilted city.
// One browser per shot. SwiftShader locks the page thread once the city
// is up, so this grabs the window from the screen instead of asking the
// page for a screenshot.
//
//   FRAME_PHASE=before FRAME_PORT=5173 node scripts/capture-city-3d-shots.mjs
//   ONLY=tokyo-desktop node scripts/capture-city-3d-shots.mjs
import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const only = process.env.ONLY ?? "";
const holdAt = process.env.HOLD_AT ? Number(process.env.HOLD_AT) : 22000;
const outDir = "docs/shots/city-3d";
await mkdir(outDir, { recursive: true });

const env = {
  ...process.env,
  DISPLAY: ":1",
  XAUTHORITY: "/home/ubuntu/.Xauthority",
};

const TOKYO =
  "#layer=ndvi&t=2026-11&lat=35.50485&lon=139.74950&alt=-0.004301&pitch=55.0&q=Tokyo";
const NEW_YORK =
  "#layer=ndvi&t=2026-11&lat=40.53141&lon=-73.99570&alt=-0.004583&pitch=55.0&q=New+York";

const shots = [
  { name: "tokyo-desktop", width: 1440, height: 900, hash: TOKYO },
  { name: "newyork-desktop", width: 1440, height: 900, hash: NEW_YORK },
  { name: "tokyo-phone", width: 390, height: 844, hash: TOKYO },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function run(cmd, args) {
  return execFileSync(cmd, args, { encoding: "utf8", env });
}

function findWindow() {
  const tree = run("xwininfo", ["-root", "-tree"]);
  const line = tree.split("\n").find((row) => row.includes("RoamingEye"));
  if (!line) return null;
  const id = line.match(/0x[0-9a-f]+/i);
  const geom = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)\s+\+(-?\d+)\+(-?\d+)/);
  if (!id || !geom) return null;
  return {
    id: id[0],
    w: Number(geom[1]),
    h: Number(geom[2]),
    x: Number(geom[5]),
    y: Number(geom[6]),
  };
}

function placeWindow() {
  const win = findWindow();
  if (!win) return;
  run("xdotool", ["windowmove", win.id, "8", "36"]);
  run("xdotool", ["windowraise", win.id]);
}

function hostname(raw) {
  try {
    return new URL(raw).hostname;
  } catch {
    return "";
  }
}

/** True when the host is that name, or a subdomain of it. */
function hostIs(raw, domain) {
  const host = hostname(raw);
  return host === domain || host.endsWith(`.${domain}`);
}

function grabWindow(shot, file) {
  const win = findWindow();
  if (!win) throw new Error("no roamingeye window");
  // xwininfo's box is the real window. The page's screenX sits a few
  // pixels off on this desktop, so the viewport is the window with the
  // toolbar (the extra height) taken off the top and the extra width
  // left on the right, where the scrollbar lives.
  const phone = shot.width < 500;
  const x = Math.max(0, win.x + (phone ? 10 : 0));
  const y = Math.max(
    0,
    win.y + Math.max(0, win.h - shot.height) - (phone ? 17 : 0)
  );
  console.log("WINDOW", JSON.stringify(win), "grab", x, y);
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "x11grab",
      "-video_size",
      `${shot.width}x${shot.height}`,
      "-i",
      `:1.0+${x},${y}`,
      "-frames:v",
      "1",
      "-q:v",
      "3",
      file,
    ],
    { env }
  );
}

async function one(shot) {
  console.log("BEGIN", phase, shot.name);
  const phone = shot.width < 500;
  const browser = await chromium.launch({
    headless: false,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-features=CDPScreenshotNewSurface",
      "--window-position=8,36",
      `--window-size=${phone ? 820 : shot.width},${phone ? 1020 : shot.height + 120}`,
    ],
  });
  const context = await browser.newContext({
    viewport: phone
      ? { width: 800, height: 900 }
      : { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    hasTouch: phone,
    isMobile: false,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  let esri = 0;
  let esriReq = 0;
  let gibs = 0;
  let buildings = 0;
  const hosts = new Map();
  page.on("request", (req) => {
    if (hostIs(req.url(), "arcgisonline.com")) esriReq += 1;
  });
  page.on("requestfailed", (req) => {
    const url = req.url();
    if (
      hostIs(url, "arcgisonline.com") ||
      hostIs(url, "arcgis.com") ||
      hostIs(url, "overturemaps.org") ||
      hostIs(url, "earthdata.nasa.gov")
    ) {
      console.log("FAIL", req.failure()?.errorText, url.slice(0, 100));
    }
  });
  page.on("response", (res) => {
    const url = res.url();
    if (hostIs(url, "arcgisonline.com")) esri += 1;
    if (hostIs(url, "gibs.earthdata.nasa.gov")) gibs += 1;
    if (hostIs(url, "overturemaps.org") || hostIs(url, "openfreemap.org")) {
      buildings += 1;
    }
    try {
      const host = new URL(url).host;
      hosts.set(host, (hosts.get(host) ?? 0) + 1);
    } catch {
      /* ignore odd urls */
    }
  });
  page.on("pageerror", (err) =>
    console.log("PAGEERROR", err.message.slice(0, 220))
  );
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") {
      console.log("CONSOLE", msg.type(), msg.text().slice(0, 220));
    }
  });
  await page.addInitScript(
    ({ stopAt, armStop }) => {
      try {
        window.localStorage.setItem("roamingeye:stories-welcome", "done");
        window.localStorage.setItem("roamingeye:time-hint", "done");
        window.localStorage.setItem("roamingeye:theme", "dark");
      } catch {
        /* the theme attribute below still applies */
      }
      const paint = () => {
        const root = document.documentElement;
        if (!root) return;
        root.setAttribute("data-theme", "dark");
        if (document.getElementById("city3d-hide")) return;
        const style = document.createElement("style");
        style.id = "city3d-hide";
        style.textContent =
          ".place-insights,.near-here,#hover-tooltip{display:none !important}";
        root.appendChild(style);
      };
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", paint);
      } else {
        paint();
      }
      if (!armStop) return;
      // Skip the draw once the city has had time to paint. Cancelling the
      // frame instead leaves a screenshot waiting for a present that never
      // comes. The queued frame returns and the last picture stays.
      const orig = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) =>
        orig((time) => {
          if (window.__stopFrames) return;
          cb(time);
        });
      const arm = window.setInterval(() => {
        if (window.performance.now() < stopAt) return;
        window.clearInterval(arm);
        window.__stopFrames = true;
        window.console.error("HELD");
      }, 300);
    },
    { stopAt: holdAt, armStop: false }
  );
  const file = `${outDir}/${phase}-${shot.name}.jpg`;
  try {
    await page.goto(`http://127.0.0.1:${port}/${shot.hash}`, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await page
      .addStyleTag({
        content:
          ".place-insights,.near-here,#hover-tooltip{display:none !important}",
      })
      .catch(() => {});
    placeWindow();
    await sleep(800);
    const layout = await page
      .evaluate(() => {
        const canvas = document.querySelector("canvas");
        const box = canvas ? canvas.getBoundingClientRect() : null;
        return {
          sx: window.screenX,
          sy: window.screenY,
          ow: window.outerWidth,
          oh: window.outerHeight,
          iw: window.innerWidth,
          ih: window.innerHeight,
          dpr: window.devicePixelRatio,
          canvas: box
            ? { x: box.x, y: box.y, w: box.width, h: box.height }
            : null,
          pressed:
            document
              .querySelector(".tilt-dock__3d")
              ?.getAttribute("aria-pressed") ?? "",
          legend: document.querySelector("#legend")?.className ?? "",
          ready: window.__APP_READY__ === true,
        };
      })
      .catch((err) => {
        console.log("LAYOUT", String(err).split("\n")[0]);
        return null;
      });
    console.log("LAYOUT", JSON.stringify(layout));
    let didResize = false;
    if (phone) {
      // Terrain waits for the first globe image, then the draw locks the
      // page. Shrink in that gap: wide enough for the image to start,
      // then 390 before the photo tiles lock the thread.
      const waitStart = Date.now();
      while (gibs < 1 && Date.now() - waitStart < 8000) await sleep(100);
      await Promise.race([
        page.setViewportSize({ width: shot.width, height: shot.height }),
        sleep(2500),
      ]).catch((err) => console.log("RESIZE", String(err).split("\n")[0]));
      const width = await Promise.race([
        page.evaluate(() => window.innerWidth),
        sleep(1500).then(() => -1),
      ]);
      didResize = width === shot.width;
      console.log("RESIZED early inner", width, "gibs", gibs, "esri", esri);
    }
    if (phone) {
      const state = await Promise.race([
        page.evaluate(() => ({
          hidden: document.hidden,
          pressed:
            document
              .querySelector(".tilt-dock__3d")
              ?.getAttribute("aria-pressed") ?? "",
          vis: document.visibilityState,
          stats: window.__RENDERER_STATS__?.() ?? null,
        })),
        sleep(4000).then(() => ({ timeout: true })),
      ]).catch((err) => ({ error: String(err).split("\n")[0] }));
      console.log("PHONE", JSON.stringify(state));
    }
    let quiet = 0;
    let last = -1;
    let resized = !phone || didResize;
    const start = Date.now();
    while (Date.now() - start < holdAt) {
      await sleep(1000);
      if (!resized && esri > 4) {
        resized = true;
        // The page stops answering once the city is drawing, so this has
        // to land on the first tiles, while evaluate still returns.
        await Promise.race([
          page.setViewportSize({ width: shot.width, height: shot.height }),
          sleep(2500),
        ]).catch(() => {});
        const win = findWindow();
        if (win) {
          run("xdotool", [
            "windowsize",
            win.id,
            String(shot.width + 28),
            String(shot.height + 112),
          ]);
          run("xdotool", ["windowmove", win.id, "8", "36"]);
        }
        const width = await Promise.race([
          page.evaluate(() => {
            document.title = `w${window.innerWidth}`;
            return window.innerWidth;
          }),
          sleep(1500).then(() => -1),
        ]);
        console.log("RESIZED", esri, "asked", esriReq, "inner", width);
      }
      const now = esri + buildings;
      if (now === last && now > 30 && Date.now() - start > 12000) quiet += 1;
      else quiet = 0;
      last = now;
      if (quiet >= 4 && (!phone || esri > 40)) break;
    }
    await sleep(2500);
    console.log("URL", page.url().slice(0, 180));
    console.log(
      "SETTLED",
      shot.name,
      "esri",
      esri,
      "asked",
      esriReq,
      "buildings",
      buildings,
      "ms",
      Date.now() - start
    );
    console.log(
      "HOSTS",
      [...hosts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([host, n]) => `${host}:${n}`)
        .join(" ")
    );
    if (phone && process.env.NOSHOT !== "1") {
      if (!resized) {
        await Promise.race([
          page.setViewportSize({ width: shot.width, height: shot.height }),
          sleep(4000),
        ]);
      }
      await sleep(2000);
      console.log("PHONE VIEW", esri, "asked", esriReq);
    }
    if (process.env.NOSHOT === "1") console.log("NOSHOT");
    else grabWindow(shot, file);
    console.log("SHOT", file);
  } finally {
    await Promise.race([browser.close().catch(() => {}), sleep(2000)]);
  }
}

for (const shot of shots) {
  if (only && shot.name !== only) continue;
  await one(shot);
}
console.log("city 3d frames done");

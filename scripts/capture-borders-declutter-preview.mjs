// Before and after shots for sub-national border weight.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const phase = process.env.FRAME_PHASE === "after" ? "after" : "before";
const onlyView = process.env.ONLY_VIEW || "";
const onlyFrame = process.env.ONLY_FRAME || "";
const onlyTheme = process.env.ONLY_THEME || "";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/borders-declutter-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const VIEWS = [
  {
    name: "region",
    // Europe and North Africa: the view where state lines were a mesh.
    hash: "#lat=30&lon=24&alt=1.1",
    satellite: true,
  },
  {
    name: "close-europe",
    // Central Spain, on clear winter land, close enough to read a region.
    hash: "#lat=40&lon=-4&alt=0.16",
    satellite: true,
  },
  {
    name: "close-us",
    // The central United States, where state lines are large shapes.
    hash: "#lat=39&lon=-98&alt=0.16",
    satellite: true,
  },
];

const THEMES = ["dark", "light"];

const FRAMES = [
  { name: "desktop-1440x900", width: 1440, height: 900, phone: false },
  { name: "phone-390x844", width: 390, height: 844, phone: true },
];

function stepTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`timeout ${label}`)), ms)
    ),
  ]);
}

async function boot(page, { hash, satellite, theme }) {
  // A string, not a function: the function form was not leaving helpers on
  // window. Cap the draw loop from the first frame so a phone close-up
  // cannot pin software WebGL forever.
  const capMs = Number(process.env.CAP_MS ?? 10000);
  await page.addInitScript(`
    (() => {
      const start = performance.now();
      const native = window.requestAnimationFrame.bind(window);
      window.__RAF_N__ = 0;
      const hidden = Object.getOwnPropertyDescriptor(
        HTMLElement.prototype,
        "hidden"
      );
      if (hidden && hidden.set && hidden.get) {
        Object.defineProperty(HTMLElement.prototype, "hidden", {
          configurable: true,
          enumerable: hidden.enumerable,
          get() {
            return hidden.get.call(this);
          },
          set(value) {
            const force =
              this.classList && this.classList.contains("near-here");
            hidden.set.call(this, force ? true : value);
          },
        });
      }
      const rect = HTMLElement.prototype.getBoundingClientRect;
      HTMLElement.prototype.getBoundingClientRect = function () {
        if (this.closest && this.closest(".near-here")) {
          return new DOMRect(0, 0, 0, 0);
        }
        return rect.call(this);
      };
      const drawCap = ${Number(process.env.DRAW_CAP_MS ?? 0)};
      if (drawCap > 0) {
        const drawStart = performance.now();
        for (const Ctor of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
          if (!Ctor) continue;
          for (const name of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
            const orig = Ctor.prototype[name];
            if (!orig) continue;
            Ctor.prototype[name] = function (...args) {
              if (performance.now() - drawStart > drawCap) return;
              return orig.apply(this, args);
            };
          }
        }
      }
      if (${process.env.NO_PHONE === "1" ? "true" : "false"}) {
        const origMatch = window.matchMedia.bind(window);
        window.matchMedia = (query) => {
          const text = String(query);
          if (text.includes("540") || text.includes("coarse")) {
            return {
              matches: false,
              media: text,
              addListener() {},
              removeListener() {},
              addEventListener() {},
              removeEventListener() {},
              dispatchEvent() {
                return false;
              },
            };
          }
          return origMatch(query);
        };
      }
      window.requestAnimationFrame = (cb) => {
        window.__RAF_N__++;
        if (performance.now() - start > ${capMs}) {
          window.__FRAMES_DONE__ = true;
          return 0;
        }
        return native(cb);
      };
    })();
  `);
  await page.addInitScript(
    ({ satellite: photo, theme: mode }) => {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", mode);
      const style = document.createElement("style");
      style.textContent = ".near-here{display:none !important}";
      document.documentElement.append(style);
      const overlays = ["hd", "atmosphere", "borders"];
      if (photo) overlays.push("today-earth");
      window.localStorage.setItem(
        "roamingeye:session",
        JSON.stringify({
          layer: "ndvi",
          overlays,
          atlasBorders: "on",
        })
      );
    },
    { satellite, theme }
  );
  // The close province mesh is large enough to pin software WebGL on a
  // narrow window. The coarser state lines stay on screen instead, which is
  // the clutter this preview is about.
  let stateLinesFetched = false;
  page.on("response", (res) => {
    if (res.ok() && res.url().includes("admin1")) stateLinesFetched = true;
  });
  if (process.env.SKIP_HEAVY === "1") {
    await page.route("**/*", (route) => {
      const url = route.request().url();
      let hostname;
      try {
        hostname = new URL(url).hostname;
      } catch {
        hostname = "";
      }
      if (
        url.includes("admin1-detail.json") ||
        url.includes("us-counties.json") ||
        (process.env.SKIP_STATES === "1" &&
          url.includes("admin1-lines.json")) ||
        url.includes("elevation-tiles-prod") ||
        hostname === "tiles.overturemaps.org" ||
        url.includes("/wmts/")
      ) {
        return route.abort();
      }
      return route.continue();
    });
  }
  await page.goto(`http://127.0.0.1:${port}/${hash}`, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  console.log("goto done", hash);
  await stepTimeout(
    page.waitForFunction(
      () => {
        const loader = document.querySelector("#loader");
        return (
          window.__APP_READY__ === true &&
          !!loader &&
          loader.classList.contains("is-hidden")
        );
      },
      null,
      { timeout: 25_000 }
    ),
    30_000,
    "app ready"
  );
  console.log("app ready");
  await stepTimeout(
    page.waitForFunction(
      () => {
        const button = document.querySelector('[data-overlay="borders"]');
        return button?.getAttribute("aria-pressed") === "true";
      },
      null,
      { timeout: 15_000 }
    ),
    20_000,
    "borders"
  );
  console.log("borders on");
  if (hash.includes("alt=0.16")) {
    const started = Date.now();
    while (!stateLinesFetched && Date.now() - started < 12_000) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    console.log("state lines", stateLinesFetched ? "fetched" : "missing");
    // The mesh is built on the next frames after the file arrives.
    await new Promise((resolve) => setTimeout(resolve, 3500));
  }
  const raf = await stepTimeout(
    page.evaluate(() => ({
      n: window.__RAF_N__ || 0,
      done: window.__FRAMES_DONE__ === true,
      now: Math.round(window.performance.now()),
      canvas: (() => {
        const c = document.querySelector("canvas");
        return c
          ? { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight }
          : null;
      })(),
      near: (() => {
        const el = document.querySelector(".near-here");
        if (!el) return null;
        return {
          hidden: el.hidden,
          display: window.getComputedStyle(el).display,
          items: el.querySelectorAll(".near-here__item").length,
        };
      })(),
    })),
    5_000,
    "raf"
  ).catch((err) => String(err));
  console.log("raf", JSON.stringify(raf));
  if (process.env.PHONE_TRACE === "1") {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const later = await stepTimeout(
      page.evaluate(() => ({
        n: window.__RAF_N__ || 0,
        now: Math.round(window.performance.now()),
        done: window.__FRAMES_DONE__ === true,
      })),
      3_000,
      "raf later"
    ).catch((err) => String(err));
    console.log("raf later", JSON.stringify(later));
  }
  if (process.env.PHONE_TRACE === "1") return;
  const sleepMs = Number(
    process.env.SLEEP_MS ?? (process.env.FAST === "1" ? 0 : 6000)
  );
  if (sleepMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, sleepMs));
  }
  if (process.env.SKIP_HIDE === "1") return;
  await stepTimeout(
    page.evaluate(() => {
      document.querySelectorAll(".near-here").forEach((el) => {
        el.style.setProperty("display", "none", "important");
      });
    }),
    3_000,
    "hide near"
  ).catch((err) => console.log(String(err)));
}

for (const frame of FRAMES) {
  for (const theme of THEMES) {
    for (const view of VIEWS) {
      if (onlyView && view.name !== onlyView) continue;
      if (onlyTheme && theme !== onlyTheme) continue;
      if (onlyFrame && !frame.name.startsWith(onlyFrame)) continue;
      const file = `${outDir}/${phase}-${view.name}-${theme}-${frame.name}.jpg`;
      if (process.env.SKIP_EXISTING === "1" && existsSync(file)) {
        console.log("skip", file);
        continue;
      }
      const page = await browser.newPage({
        viewport: { width: frame.width, height: frame.height },
        // A phone close-up at 2x pegs software WebGL and the shot never
        // returns. The frame is still 390 by 844.
        deviceScaleFactor: frame.phone && view.name === "region" ? 2 : 1,
        colorScheme: theme,
        // Width 390 is what the app treats as a phone. The mobile user agent
        // made a close-up pin software WebGL, so the shot stays a narrow window.
        hasTouch: false,
        isMobile: false,
      });
      try {
        await boot(page, { hash: view.hash, satellite: view.satellite, theme });
        if (process.env.STACK === "1") {
          const client = await page.context().newCDPSession(page);
          client.on("Debugger.paused", (event) => {
            const frames = (event.callFrames || []).slice(0, 18).map((f) => {
              const url = String(f.url || "")
                .split("/")
                .slice(-2)
                .join("/");
              return `${f.functionName || "(anon)"} ${url}:${f.location?.lineNumber}`;
            });
            console.log("paused", JSON.stringify(frames));
          });
          await client.send("Debugger.enable");
          await new Promise((resolve) => setTimeout(resolve, 1800));
          console.log("pausing");
          await stepTimeout(client.send("Debugger.pause"), 5000, "pause").catch(
            (err) => console.log(String(err))
          );
          await new Promise((resolve) => setTimeout(resolve, 2500));
          continue;
        }
        console.log("shooting", file);
        if (process.env.CDP_SHOT === "1") {
          const client = await page.context().newCDPSession(page);
          const shot = await stepTimeout(
            client.send("Page.captureScreenshot", {
              format: "jpeg",
              quality: 72,
            }),
            15_000,
            "cdp shot"
          );
          await writeFile(file, Buffer.from(shot.data, "base64"));
        } else {
          await stepTimeout(
            page.screenshot({
              path: file,
              type: "jpeg",
              quality: 72,
              animations: "disabled",
              timeout: 8_000,
            }),
            12_000,
            "screenshot"
          );
        }
        console.log("wrote", file);
      } catch (err) {
        console.error("failed", file, err instanceof Error ? err.message : err);
      }
      await Promise.race([
        page.close().catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ]);
    }
  }
}

await browser.close();

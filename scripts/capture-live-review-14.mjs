// Live Review 14 of https://roamingeye.org. Docs evidence only.
// One browser per shot: a screenshot wedges SwiftShader for later pages.
// JPEGs are written from PNG so a light button face survives.
//
//   node scripts/capture-live-review-14.mjs
//   ONLY=home,paris node scripts/capture-live-review-14.mjs
//   FORCE=1 ONLY=desk-paris node scripts/capture-live-review-14.mjs
import { chromium } from "@playwright/test";
import { execFile } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const LIVE = process.env.LIVE_URL ?? "https://roamingeye.org";
const outDir = "docs/live-review-14";
const notesPath = "/tmp/live-review-14-notes.jsonl";
const only = (process.env.ONLY ?? "all")
  .split(",")
  .map((part) => part.trim())
  .filter(Boolean);
const force = process.env.FORCE === "1";
const workers = Number(process.env.WORKERS ?? "2");

const glArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

const DESK = { tag: "desk", width: 1440, height: 900, phone: false };
const PHONE = { tag: "phone", width: 390, height: 844, phone: true };

await mkdir(outDir, { recursive: true });

function wanted(name) {
  if (only.length === 0 || only.includes("all")) return true;
  return only.some((part) => name.includes(part));
}

function note(row) {
  const line = JSON.stringify(row);
  appendFileSync(notesPath, `${line}\n`);
  console.log("NOTE", line.slice(0, 700));
}

async function tick(page, ms) {
  await page.waitForTimeout(ms);
}

async function saveJpeg(page, name) {
  await page.mouse.move(2, 2).catch(() => {});
  const png = `/tmp/lr14-${name}.png`;
  const file = `${outDir}/${name}.jpg`;
  await page.screenshot({
    path: png,
    type: "png",
    animations: "disabled",
    timeout: 8_000,
  });
  await execFileAsync("python3", [
    "-c",
    "from PIL import Image\n" +
      "Image.open(" +
      JSON.stringify(png) +
      ").convert('RGB').save(" +
      JSON.stringify(file) +
      ", quality=72, optimize=True)\n",
  ]);
  console.log("SHOT", file);
}

async function boot(page, { theme, welcome, hash }) {
  await page.addInitScript(
    ({ theme: mode, welcome: showWelcome }) => {
      try {
        if (!showWelcome) {
          window.localStorage.setItem("roamingeye:stories-welcome", "done");
        }
        window.localStorage.setItem("roamingeye:time-hint", "done");
        window.localStorage.setItem("roamingeye:theme", mode);
      } catch {
        /* a blocked store still gets the theme attribute below */
      }
    },
    { theme, welcome: welcome === true }
  );
  const target = hash ? new URL(hash, `${LIVE}/`) : new URL("/", `${LIVE}/`);
  await page.goto(target.href, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        loader.classList.contains("is-hidden")
      );
    },
    null,
    { timeout: 90_000 }
  );
  await page.evaluate((mode) => {
    document.documentElement.setAttribute("data-theme", mode);
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  }, theme);
  await page
    .waitForFunction(() => document.fonts.status === "loaded", null, {
      timeout: 4_000,
    })
    .catch(() => {});
  if (welcome) {
    await page
      .waitForSelector("#intro:not([hidden])", { timeout: 25_000 })
      .catch(() => {});
    await tick(page, 1800);
    return;
  }
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
}

async function openMore(page) {
  const menu = page.locator("#more-menu");
  if (await menu.isVisible().catch(() => false)) return;
  await page.locator("#more-button").click();
  await menu.waitFor({ state: "visible", timeout: 10_000 });
}

async function openMap(page, phone) {
  if (!phone) return;
  const item = page.locator(".toolbar__item").first();
  if (await item.isVisible().catch(() => false)) return;
  await openMore(page);
  await page.locator("#map-overlays-link").click();
  await item.waitFor({ state: "visible", timeout: 15_000 });
}

async function openFold(page, fold) {
  if (!fold) return;
  const details = page.locator(`.toolbar__fold--${fold}`);
  await details.waitFor({ state: "attached", timeout: 15_000 });
  const open = await details.evaluate((el) => el.hasAttribute("open"));
  if (!open) await details.locator("summary").click();
}

async function closeSheet(page, phone) {
  if (!phone) return;
  const close = page.locator(".toolbar__handle--close");
  if (await close.isVisible().catch(() => false)) await close.click();
}

async function pressOverlay(page, phone, id, fold, keepSheet = false) {
  await openMap(page, phone);
  await openFold(page, fold);
  const button = page.locator(`[data-overlay="${id}"]`);
  await button.scrollIntoViewIfNeeded();
  const pressed = await button.getAttribute("aria-pressed");
  if (pressed !== "true") await button.click();
  await page.waitForFunction(
    (overlayId) =>
      document
        .querySelector(`[data-overlay="${overlayId}"]`)
        ?.getAttribute("aria-pressed") === "true",
    id,
    { timeout: 20_000 }
  );
  if (!keepSheet) await closeSheet(page, phone);
}

async function dismissFloaters(page) {
  for (const sel of [".place-insights__close", ".near-here__close"]) {
    const button = page.locator(sel);
    if (await button.isVisible().catch(() => false)) {
      await button.click();
      await page.waitForTimeout(250);
    }
  }
}

async function searchPlaceDom(page, query) {
  await page.evaluate((q) => {
    const input = document.querySelector(".search__input");
    if (!input) return;
    input.focus();
    input.value = q;
    const Ctor = document.defaultView.Event;
    input.dispatchEvent(new Ctor("input", { bubbles: true }));
  }, query);
  await page.waitForFunction(
    (q) =>
      [...document.querySelectorAll(".search__result-name")].some(
        (el) => (el.textContent ?? "").trim() === q
      ),
    query,
    { timeout: 20_000 }
  );
  await page.evaluate((q) => {
    const name = [...document.querySelectorAll(".search__result-name")].find(
      (el) => (el.textContent ?? "").trim() === q
    );
    const row = name?.closest("li");
    if (row) row.click();
  }, query);
  await page
    .waitForFunction(
      () =>
        (
          document.querySelector(".layer-selector__current")?.textContent ?? ""
        ).includes("Satellite"),
      null,
      { timeout: 25_000 }
    )
    .catch(() => {});
}

async function searchPlace(page, query, label) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("");
  await input.fill(query);
  const row = page.locator(".search__result-name", { hasText: label }).first();
  await row.waitFor({ state: "visible", timeout: 25_000 });
  await row.click();
  await page.waitForFunction(
    () =>
      (
        document.querySelector(".layer-selector__current")?.textContent ?? ""
      ).trim().length > 0,
    null,
    { timeout: 40_000 }
  );
}

async function wheelOnce(page) {
  await Promise.race([
    page.mouse.wheel(0, -140),
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error("wheel timed out")), 4000);
    }),
  ]);
}

async function zoomIn(page, notches, xFrac, yFrac) {
  await dismissFloaters(page);
  const canvas = page.locator("canvas").first();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  const x = box.x + box.width * xFrac;
  const y = box.y + box.height * yFrac;
  await page.mouse.move(x, y);
  for (let i = 0; i < notches; i += 1) {
    try {
      await wheelOnce(page);
    } catch {
      break;
    }
    await page.waitForTimeout(280);
  }
}

async function waitPhoto(page, ms = 35_000) {
  const seen = (page._tiles ?? []).filter(
    (tile) => tile.kind === "esri" && tile.status === 200
  ).length;
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const ok = (page._tiles ?? []).filter(
      (tile) => tile.kind === "esri" && tile.status === 200
    ).length;
    if (ok - seen >= 6) break;
    await page.waitForTimeout(400);
  }
  await tick(page, 10_000);
}

async function measure(page) {
  return page.evaluate(() => {
    const clean = (value) => (value ?? "").replace(/\s+/g, " ").trim();
    const text = (sel) =>
      clean(document.querySelector(sel)?.textContent ?? "").slice(0, 500);
    const boxOf = (el) => {
      if (!el) return null;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden")
        return null;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return null;
      return {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
        bottom: Math.round(rect.bottom),
      };
    };
    const play = document.querySelector(".timeline__play");
    const shape = play?.querySelector("path, rect");
    const storyTitle = document.querySelector(".stories__expand-title");
    const rows = [...document.querySelectorAll(".near-here__item")].map(
      (row) => {
        const detail = row.querySelector(".near-here__detail");
        return {
          title: clean(
            row.querySelector(".near-here__item-title")?.textContent
          ),
          detail: clean(detail?.textContent),
          row: boxOf(row),
          detailBox: boxOf(detail),
        };
      }
    );
    const feeds = [...document.querySelectorAll(".fleet__feed")].map((feed) =>
      clean(feed.textContent).slice(0, 220)
    );
    return {
      hash: window.location.hash.slice(0, 220),
      script:
        document.querySelector('script[type="module"]')?.getAttribute("src") ??
        "",
      theme: document.documentElement.dataset.theme ?? "",
      pill: text(".layer-selector__current"),
      cards: [...document.querySelectorAll(".view-card")].map((card) => ({
        title: clean(card.querySelector(".view-card__title")?.textContent),
        current: card.classList.contains("is-current"),
      })),
      pitch: window.__VIEW_PITCH__ ?? null,
      tiltPressed:
        document
          .querySelector(".tilt-dock__3d")
          ?.getAttribute("aria-pressed") ?? "",
      intro: text(".intro__caption"),
      weather: text(".weather-card"),
      delay: text(".data-delay, .data-delay__pill, .weather-card__age"),
      cyclones: text(".cyclones-empty"),
      cycloneMarkers: document.querySelectorAll(".cyclone-marker").length,
      today: text("#today-earth-label"),
      answer: text(".answer-card"),
      compare: text("#compare-divider"),
      chart: text(".probe"),
      storyTitle: clean(storyTitle?.textContent),
      storyCut:
        !!storyTitle && storyTitle.scrollWidth > storyTitle.clientWidth + 2,
      nearRows: rows,
      nearBox: boxOf(document.querySelector(".near-here:not([hidden])")),
      fleetStatus: text(".fleet__status"),
      feeds,
      share: text(".share-button__label"),
      playing: play?.classList.contains("is-playing") === true,
      playFill: shape ? window.getComputedStyle(shape).fill : "",
      playBox: boxOf(play),
    };
  });
}

function shotName(view, name, theme) {
  const themeBit = theme === "light" ? "-light" : "";
  return `${view.tag}-${name}${themeBit}`;
}

function base(view, name, theme, extra = {}) {
  return {
    name: shotName(view, name, theme),
    view,
    theme,
    welcome: false,
    hash: "",
    settle: 3500,
    ...extra,
  };
}

const shots = [];

function addPair(name, run, extra = {}) {
  for (const view of [DESK, PHONE]) {
    const hash =
      typeof extra.hash === "function" ? extra.hash(view) : (extra.hash ?? "");
    shots.push({
      ...base(view, name, "dark", { ...extra, hash }),
      run: (page) => run(page, view),
    });
  }
}

for (const theme of ["dark", "light"]) {
  for (const view of [DESK, PHONE]) {
    shots.push({
      ...base(view, "welcome", theme, { welcome: true, settle: 0 }),
      run: async () => {},
    });
    shots.push({
      ...base(view, "home", theme, { settle: 4500 }),
      run: async () => {},
    });
  }
}

const places = {
  paris: {
    query: "Paris",
    label: /^Paris$/,
    notches: 7,
    x: 0.42,
    y: 0.46,
  },
  tokyo: {
    query: "Tokyo",
    label: /^Tokyo$/,
    notches: 4,
    x: 0.5,
    y: 0.62,
  },
};

for (const [id, place] of Object.entries(places)) {
  shots.push({
    ...base(DESK, id, "dark", { deadline: 200_000 }),
    run: async (page) => {
      await searchPlace(page, place.query, place.label);
      await waitPhoto(page, 40_000);
      await dismissFloaters(page);
    },
  });
  shots.push({
    ...base(PHONE, id, "dark", { settle: 400, deadline: 40_000 }),
    run: async (page) => {
      await searchPlaceDom(page, place.query);
      await page.waitForTimeout(1500);
    },
  });
  shots.push({
    ...base(DESK, `${id}-close`, "dark", {
      settle: 0,
      deadline: 220_000,
    }),
    run: async (page) => {
      await searchPlace(page, place.query, place.label);
      await waitPhoto(page, 28_000);
      await zoomIn(page, place.notches, place.x, place.y);
      await waitPhoto(page, 18_000);
      await dismissFloaters(page);
    },
  });
  shots.push({
    ...base(PHONE, `${id}-close`, "dark", { settle: 400, deadline: 40_000 }),
    run: async (page) => {
      await searchPlaceDom(page, place.query);
      await page.waitForTimeout(1500);
    },
  });
}

shots.push({
  ...base(DESK, "paris-close", "light", { settle: 0 }),
  run: async (page) => {
    await searchPlace(page, "Paris", /^Paris$/);
    await waitPhoto(page, 28_000);
    await zoomIn(page, 7, 0.42, 0.46);
    await waitPhoto(page, 16_000);
    await dismissFloaters(page);
  },
  deadline: 220_000,
});

addPair(
  "today",
  async (page) => {
    await page
      .waitForFunction(
        () =>
          (
            document.getElementById("today-earth-label")?.textContent ?? ""
          ).trim().length > 6,
        null,
        { timeout: 40_000 }
      )
      .catch(() => {});
  },
  { hash: "#do=layer:today-earth", settle: 8000 }
);

addPair(
  "north",
  async (page) => {
    await page
      .waitForFunction(
        () =>
          (
            document.getElementById("today-earth-label")?.textContent ?? ""
          ).trim().length > 6,
        null,
        { timeout: 40_000 }
      )
      .catch(() => {});
  },
  {
    hash: (view) =>
      view.phone
        ? "#lat=84&lon=12&alt=0.8&pitch=18&do=layer:today-earth"
        : "#lat=76&lon=0&alt=1.45&pitch=20&do=layer:today-earth",
    settle: 6000,
  }
);

addPair("dateline", async () => {}, {
  hash: (view) =>
    view.phone
      ? "#lat=76&lon=180&alt=0.9&pitch=34&hdg=0&do=layer:today-earth"
      : "#lat=70&lon=180&alt=1.25&pitch=36&hdg=0&do=layer:today-earth",
  settle: 10000,
});

addPair("weather", async (page, view) => {
  await pressOverlay(page, view.phone, "weather", "live", true);
  await page
    .waitForFunction(
      () =>
        (document.querySelector(".weather-card")?.textContent ?? "").trim()
          .length > 12,
      null,
      { timeout: 50_000 }
    )
    .catch(() => {});
  if (!view.phone) await closeSheet(page, false);
  else await closeSheet(page, true);
});

addPair("cyclones", async (page, view) => {
  await pressOverlay(page, view.phone, "cyclones", "live");
  await page
    .waitForFunction(
      () =>
        document.querySelectorAll(".cyclone-marker").length > 0 ||
        (document.querySelector(".cyclones-empty")?.textContent ?? "").trim()
          .length > 8,
      null,
      { timeout: 40_000 }
    )
    .catch(() => {});
  await tick(page, 2500);
});

addPair("fires", async () => {}, {
  hash: (view) =>
    view.phone
      ? "#lat=2&lon=22&alt=2.05&pitch=18&hdg=0&do=layer:fires"
      : "#lat=2&lon=22&alt=2.2&pitch=0&do=layer:fires",
  settle: 8000,
});

addPair("stations", async (page, view) => {
  await pressOverlay(page, view.phone, "sat-stations", "live");
  await tick(page, 6000);
});

addPair(
  "borders",
  async (page, view) => {
    await pressOverlay(page, view.phone, "borders", "details");
    await tick(page, 2500);
  },
  { hash: "#lat=32&lon=20&alt=1.05&pitch=12", settle: 3000 }
);

shots.push({
  ...base(DESK, "borders-sat", "dark", {
    hash: "#lat=30&lon=24&alt=1.15&pitch=8&do=layer:today-earth",
    settle: 4000,
  }),
  run: async (page) => {
    await pressOverlay(page, false, "borders", "details");
    await tick(page, 5000);
  },
});

addPair(
  "cities",
  async (page, view) => {
    await pressOverlay(page, view.phone, "cities", "details");
    await tick(page, 4000);
  },
  { hash: "#lat=48&lon=8&alt=0.7&pitch=8" }
);

addPair(
  "quakes",
  async (page, view) => {
    await pressOverlay(page, view.phone, "quakes", "details");
    await tick(page, 5000);
  },
  { hash: "#lat=8&lon=125&alt=1.3&pitch=12" }
);

addPair(
  "volcanoes",
  async (page, view) => {
    await pressOverlay(page, view.phone, "volcanoes", "details");
    await tick(page, 4000);
  },
  { hash: "#lat=35.36&lon=138.73&alt=0.55" }
);

addPair(
  "plates",
  async (page, view) => {
    await pressOverlay(page, view.phone, "plates", "details");
    await tick(page, 4000);
  },
  {
    hash: (view) =>
      view.phone
        ? "#lat=18&lon=155&alt=1.85&pitch=22"
        : "#lat=18&lon=155&alt=2.35&pitch=10",
  }
);

addPair(
  "timezones",
  async (page, view) => {
    await pressOverlay(page, view.phone, "timezones", "details");
    await tick(page, 4000);
  },
  { hash: "#lat=20&lon=15&alt=1.8&pitch=12" }
);

addPair("ask", async (page) => {
  await page.locator(".search__input").click();
  await page
    .locator(".search__group", { hasText: "Try these" })
    .waitFor({ state: "visible", timeout: 15_000 });
  await tick(page, 600);
});

addPair("ask-answer", async (page) => {
  const input = page.locator(".search__input");
  await input.click();
  const row = page
    .locator(".search__result-name", { hasText: "Earthquakes today" })
    .first();
  await row.waitFor({ state: "visible", timeout: 15_000 });
  await row.click();
  await page
    .waitForFunction(
      () =>
        (document.querySelector(".answer-card")?.textContent ?? "").trim()
          .length > 20,
      null,
      { timeout: 40_000 }
    )
    .catch(() => {});
  await tick(page, 4000);
});

addPair("compare", async (page, view) => {
  if (view.phone) await openMore(page);
  const button = page.locator(".compare-button");
  await button.waitFor({ state: "visible", timeout: 25_000 });
  await button.click();
  await page
    .waitForFunction(
      () =>
        (
          document.querySelector("#compare-divider")?.textContent ?? ""
        ).includes("Now"),
      null,
      { timeout: 20_000 }
    )
    .catch(() => {});
  await tick(page, 3500);
});

async function armDraw(page, phone) {
  if (phone) await openMore(page);
  await page.locator(".draw-button").click();
  await page.waitForFunction(
    () =>
      document.querySelector(".draw-button")?.getAttribute("aria-pressed") ===
      "true",
    null,
    { timeout: 15_000 }
  );
  await tick(page, 500);
}

async function dragBox(page, phone) {
  const canvas = page.locator("canvas").first();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  const cx = box.x + box.width * (phone ? 0.55 : 0.42);
  const cy = box.y + box.height * 0.48;
  const dx = Math.min(box.width, box.height) * (phone ? 0.16 : 0.1);
  const dy = Math.min(box.width, box.height) * (phone ? 0.1 : 0.07);
  await page.mouse.move(cx - dx, cy - dy);
  await page.mouse.down();
  await page.mouse.move(cx + dx, cy + dy, { steps: 12 });
  await page.mouse.up();
}

addPair(
  "draw",
  async (page, view) => {
    await armDraw(page, view.phone);
  },
  { hash: "#layer=ndvi&t=2026-11&lat=-3.4&lon=-62&alt=0.85", settle: 2500 }
);

addPair(
  "chart",
  async (page, view) => {
    await armDraw(page, view.phone);
    await dragBox(page, view.phone);
    await page
      .locator(".probe.is-open")
      .waitFor({ state: "visible", timeout: 25_000 });
    await page
      .waitForFunction(
        () => {
          const status =
            document.querySelector(".probe__status")?.textContent ?? "";
          return /%|Lush|No data|green/i.test(status);
        },
        null,
        { timeout: 40_000 }
      )
      .catch(() => {});
    await tick(page, 1500);
  },
  { hash: "#layer=ndvi&t=2026-11&lat=-3.4&lon=-62&alt=0.85", settle: 2000 }
);

async function openStory(page) {
  await page
    .waitForFunction(
      () => {
        const title = document.querySelector(
          ".stories__expand-title, .stories__title"
        );
        const line = (title?.textContent ?? "").trim();
        if (!line) return false;
        if (document.querySelector('button[title="Resume the tour"]'))
          return true;
        const pause = document.querySelector('button[title="Pause the tour"]');
        if (
          pause instanceof window.HTMLButtonElement &&
          pause.getAttribute("aria-disabled") !== "true"
        ) {
          pause.click();
          return false;
        }
        return line.length > 4;
      },
      null,
      { timeout: 40_000 }
    )
    .catch(() => {});
  await tick(page, 800);
}

for (const theme of ["dark", "light"]) {
  shots.push({
    ...base(PHONE, "story", theme, {
      hash: "#story=saharan-dust-2020",
      settle: 1500,
    }),
    run: openStory,
  });
}
shots.push({
  ...base(DESK, "story", "dark", {
    hash: "#story=saharan-dust-2020",
    settle: 2000,
  }),
  run: openStory,
});

addPair(
  "near",
  async (page) => {
    await page
      .waitForFunction(
        () => {
          const card = document.querySelector(".near-here:not([hidden])");
          return (card?.textContent ?? "").includes("km");
        },
        null,
        { timeout: 30_000 }
      )
      .catch(() => {});
    await tick(page, 1200);
  },
  {
    hash: "#lat=35.68&lon=139.69&alt=0.08&pitch=55",
    settle: 4000,
    deadline: 180_000,
  }
);

for (const theme of ["dark", "light"]) {
  for (const view of [DESK, PHONE]) {
    shots.push({
      ...base(view, "settings", theme, { settle: 500 }),
      run: async (page) => {
        await openMap(page, view.phone);
        await openFold(page, "settings");
        await page
          .locator(".toolbar__fold--settings")
          .locator("summary")
          .scrollIntoViewIfNeeded();
        await tick(page, 800);
      },
    });
  }
}

async function saveVideo(page, phone) {
  if (phone) {
    await openMap(page, true);
  }
  const save = page
    .locator(".view-card__action", { hasText: "Save video" })
    .first();
  await save.scrollIntoViewIfNeeded();
  await save.click();
  await page
    .locator(".timeline__play.is-playing")
    .waitFor({ state: "visible", timeout: 20_000 });
  await closeSheet(page, phone);
  await tick(page, 700);
}

shots.push({
  ...base(PHONE, "save", "dark"),
  run: (page) => saveVideo(page, true),
});
shots.push({
  ...base(PHONE, "save", "light"),
  run: (page) => saveVideo(page, true),
});
shots.push({
  ...base(DESK, "save", "light"),
  run: (page) => saveVideo(page, false),
});

addPair("share", async (page, view) => {
  if (view.phone) await openMore(page);
  const button = page.locator(".share-button");
  await button.waitFor({ state: "visible", timeout: 20_000 });
  await button.click();
  await page
    .waitForFunction(
      () =>
        (
          document.querySelector(".share-button__label")?.textContent ?? ""
        ).includes("copied"),
      null,
      { timeout: 8_000 }
    )
    .catch(() => {});
  await tick(page, 300);
});

async function openSources(page, phone) {
  if (phone) {
    await openMore(page);
    await page.locator("#sources-link").click();
  } else {
    await page.locator("#providers-link").click();
  }
  await page.locator(".sources__tab, .sources").first().waitFor({
    state: "visible",
    timeout: 20_000,
  });
  await tick(page, 1200);
}

async function openStatus(page, phone) {
  if (phone) {
    await openMore(page);
    await page.locator("#data-status-link").click();
  } else {
    await page.locator("#fleet-link").click();
  }
  await page
    .waitForFunction(
      () => {
        const status =
          document.querySelector(".fleet__status")?.textContent ?? "";
        return status.length > 0 && !/Checking each source/i.test(status);
      },
      null,
      { timeout: 40_000 }
    )
    .catch(() => {});
  await tick(page, 800);
}

addPair("sources", openSources);
addPair("status", openStatus);

async function runOne(spec) {
  const file = `${outDir}/${spec.name}.jpg`;
  if (!force && existsSync(file)) {
    console.log("SKIP", spec.name);
    return;
  }
  const browser = await chromium.launch({ args: glArgs });
  const errors = [];
  const cap = setTimeout(() => {
    browser.close().catch(() => {});
  }, spec.deadline ?? 100_000);
  try {
    const context = await browser.newContext({
      viewport: { width: spec.view.width, height: spec.view.height },
      deviceScaleFactor: 1,
      colorScheme: spec.theme,
      hasTouch: spec.view.phone,
      isMobile: spec.view.phone,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    page._tiles = [];
    page.on("response", (res) => {
      const url = res.url();
      const kind = /arcgisonline/i.test(url)
        ? "esri"
        : /earthdata|gibs/i.test(url)
          ? "gibs"
          : "";
      if (!kind) return;
      page._tiles.push({ status: res.status(), kind });
    });
    page.on("pageerror", (err) => errors.push(String(err).slice(0, 240)));
    page.on("dialog", (dialog) => {
      errors.push(`dialog:${dialog.type()}:${dialog.message().slice(0, 120)}`);
      dialog.dismiss().catch(() => {});
    });
    await boot(page, spec);
    if (spec.settle) await tick(page, spec.settle);
    await spec.run(page);
    await saveJpeg(page, spec.name);
    const pending = measure(page).catch((err) => {
      errors.push(String(err).slice(0, 160));
      return { measure: "failed" };
    });
    const detail = await Promise.race([
      pending,
      new Promise((resolve) => {
        setTimeout(() => resolve({ measure: "timeout" }), 8_000);
      }),
    ]);
    const tiles = page._tiles ?? [];
    note({
      name: spec.name,
      errors,
      esriOk: tiles.filter(
        (tile) => tile.kind === "esri" && tile.status === 200
      ).length,
      gibsOk: tiles.filter(
        (tile) => tile.kind === "gibs" && tile.status === 200
      ).length,
      ...detail,
    });
  } finally {
    globalThis.clearTimeout(cap);
    await browser.close();
  }
}

const queue = shots.filter((spec) => wanted(spec.name));
console.log(`live-review-14: ${queue.length} shots, ${workers} at a time`);
let cursor = 0;
async function worker() {
  while (cursor < queue.length) {
    const index = cursor;
    cursor += 1;
    const spec = queue[index];
    try {
      await runOne(spec);
    } catch (err) {
      note({
        name: spec.name,
        error: err instanceof Error ? err.message : String(err),
      });
      console.error(
        "FAIL",
        spec.name,
        err instanceof Error ? err.message : err
      );
    }
  }
}
await Promise.all(Array.from({ length: Math.max(1, workers) }, () => worker()));
console.log("live-review-14: done");

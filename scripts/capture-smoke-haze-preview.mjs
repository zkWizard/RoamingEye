// Before and after shots for soft smoke haze and the laptop legend row.
// Usage: npm run dev, then node scripts/capture-smoke-haze-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173.
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits the window.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

function isEsriTile(url) {
  try {
    return new URL(url).hostname === "server.arcgisonline.com";
  } catch {
    return false;
  }
}

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const outDir = "docs/smoke-haze-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
].filter((view) => viewFilter === "all" || view.name === viewFilter);

function watchSharp(page, day) {
  let sharp = false;
  const onResponse = (response) => {
    const url = response.url();
    if (response.ok() && url.includes("WIDTH=2048") && url.includes(day)) {
      sharp = true;
    }
  };
  page.on("response", onResponse);
  return {
    seen: () => sharp,
    stop: () => page.off("response", onResponse),
  };
}

async function boot(page, hash) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:${port}/${hash}`, {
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
    { timeout: 90000 }
  );
}

async function juneStory(page) {
  const sharp = watchSharp(page, "2023-06-01");
  await boot(page, "#story=canada-smoke-2023");
  const june = page.locator(".stories__caption", {
    hasText: "Smoke builds through June",
  });
  await page
    .locator(".stories__card:not([hidden])")
    .waitFor({ state: "visible", timeout: 40000 });
  const narrow = (page.viewportSize()?.width ?? 800) < 500;
  // On a phone the open card covers the plume. Leave the strip folded.
  if (!narrow && !(await june.isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "Skip", exact: true }).click();
  }
  if (narrow) {
    const onJune = async () =>
      (await page.locator(".timeline__readout").innerText()).includes(
        "Jun 2023"
      );
    if (!(await onJune())) {
      await page.evaluate(() => {
        const skip = [...document.querySelectorAll("button")].find((button) =>
          button.textContent?.includes("Skip")
        );
        skip?.click();
      });
    }
    await page.locator(".timeline__readout").getByText("Jun 2023").waitFor({
      timeout: 20000,
    });
  } else {
    await june.waitFor({ state: "visible", timeout: 20000 });
  }
  const pause = page.getByRole("button", { name: "Pause", exact: true });
  if (await pause.isVisible().catch(() => false)) {
    await pause.click();
  } else {
    await page.evaluate(() => {
      const button = [...document.querySelectorAll("button")].find((item) =>
        item.textContent?.includes("Pause")
      );
      button?.click();
    });
  }
  await page.locator(".timeline__readout").getByText("Jun 2023").waitFor({
    timeout: 20000,
  });
  await settle(page, sharp);
}

async function smokeView(page) {
  // June 2020, the Smoke and dust view from the crisp-plume pass.
  const sharp = watchSharp(page, "2020-06-01");
  await boot(page, "#layer=aerosol&t=2020-06&lat=12&lon=-15&alt=2.55");
  await page.locator(".layer-selector__current").getByText("Smoke").waitFor({
    timeout: 20000,
  });
  await page.locator(".timeline__readout").getByText("Jun 2020").waitFor({
    timeout: 20000,
  });
  await settle(page, sharp);
}

async function settle(page, sharp) {
  await page
    .waitForResponse(
      (response) => isEsriTile(response.url()) && response.ok(),
      { timeout: 20000 }
    )
    .catch(() => {});
  const deadline = Date.now() + 25000;
  while (!sharp.seen() && Date.now() < deadline) {
    await page.waitForTimeout(400);
  }
  sharp.stop();
  if (!sharp.seen()) console.log("sharp image still missing");
  // The paint runs after the bytes arrive. A shot during that wait is the old colour.
  await page.waitForTimeout(4000);
}

function overlaps(a, b) {
  if (!a || !b) return false;
  if (a.width < 2 || b.width < 2 || a.height < 2 || b.height < 2) return false;
  return (
    a.left < b.right - 2 &&
    a.right > b.left + 2 &&
    a.top < b.bottom - 2 &&
    a.bottom > b.top + 2
  );
}

async function layout(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const box = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden")
        return null;
      return {
        left: box.left,
        top: box.top,
        right: box.right,
        bottom: box.bottom,
        width: box.width,
        height: box.height,
      };
    };
    return {
      track: rect(".timeline__track"),
      bar: rect(".legend__bar"),
      reading: rect(".legend__reading"),
      years: [...document.querySelectorAll(".timeline__year")].map((el) => {
        const box = el.getBoundingClientRect();
        return {
          text: el.textContent,
          left: box.left,
          top: box.top,
          right: box.right,
          bottom: box.bottom,
          width: box.width,
          height: box.height,
        };
      }),
    };
  });
}

async function shoot(page, name) {
  const boxes = await layout(page);
  const file = `${outDir}/${phase}-${name}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 82 });
  const reading = await page
    .locator(".legend__reading")
    .innerText()
    .catch(() => "");
  const wide = (page.viewportSize()?.width ?? 0) >= 900;
  if (wide && phase === "after") {
    if (!boxes.track || boxes.track.width < 120) {
      throw new Error(`${name}: year slider has no room`);
    }
    if (!boxes.bar) throw new Error(`${name}: colour bar is missing`);
    if (!boxes.reading) throw new Error(`${name}: legend sentence is missing`);
    if (overlaps(boxes.track, boxes.reading)) {
      throw new Error(`${name}: sentence covers the year slider`);
    }
    if (overlaps(boxes.track, boxes.bar)) {
      throw new Error(`${name}: colour bar covers the year slider`);
    }
    for (const year of boxes.years) {
      if (overlaps(year, boxes.reading) || overlaps(year, boxes.bar)) {
        throw new Error(`${name}: year ${year.text} sits on the legend`);
      }
    }
  }
  console.log(
    phase,
    name,
    reading.replaceAll("\n", " "),
    "track",
    boxes.track && Math.round(boxes.track.width),
    "years",
    boxes.years.map((year) => year.text).join(",")
  );
}

for (const view of views) {
  const story = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    isMobile: view.width < 500,
    hasTouch: view.width < 500,
  });
  await juneStory(story);
  await shoot(story, `${view.name}-canada-story`);
  await story.close();

  const dust = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    isMobile: view.width < 500,
    hasTouch: view.width < 500,
  });
  await smokeView(dust);
  await shoot(dust, `${view.name}-smoke-dust`);
  await dust.close();
}

await browser.close();

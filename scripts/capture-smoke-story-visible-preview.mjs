// Before and after shots for the smoke story and the Smoke and dust view.
// Usage: npm run dev, then node scripts/capture-smoke-story-visible-preview.mjs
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
const outDir = "docs/smoke-story-visible-preview";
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
  // The base photo streams in after the haze. A shot during that wait is one colour.
  await page
    .waitForResponse(
      (response) => isEsriTile(response.url()) && response.ok(),
      { timeout: 20000 }
    )
    .catch(() => {});
  await page.waitForTimeout(6000);
}

async function smokeView(page) {
  // June 2020, the Smoke and dust view from the crisp-plume pass.
  await boot(page, "#layer=aerosol&t=2020-06&lat=12&lon=-15&alt=2.55");
  await page.locator(".layer-selector__current").getByText("Smoke").waitFor({
    timeout: 20000,
  });
  await page.locator(".timeline__readout").getByText("Jun 2020").waitFor({
    timeout: 20000,
  });
  await page
    .waitForResponse(
      (response) => isEsriTile(response.url()) && response.ok(),
      { timeout: 20000 }
    )
    .catch(() => {});
  await page.waitForTimeout(6000);
}

async function shoot(page, name) {
  const file = `${outDir}/${phase}-${name}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 82 });
  const reading = await page
    .locator(".legend__reading")
    .innerText()
    .catch(() => "");
  console.log(phase, name, reading.replaceAll("\n", " "));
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

// Home globe before and after the first-script trim.
// FRAME_PHASE=before|after  FRAME_PORT=4191
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "4191";
const outDir = "docs/entry-trim-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function settle(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:${port}/`, {
    waitUntil: "domcontentloaded",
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
    { timeout: 60_000 }
  );
  await page.waitForFunction(() => {
    const bar = document.querySelector(".legend__bar");
    const source = document.getElementById("provenance");
    const compare = document.querySelector(".compare-button");
    const share = document.querySelector(".share-button");
    return (
      !!bar &&
      bar.getBoundingClientRect().width > 20 &&
      (source?.textContent ?? "").includes("NASA") &&
      !!compare &&
      !!share
    );
  });
  await page.waitForTimeout(1500);
}

const shots = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

for (const shot of shots) {
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: shot.width < 500 ? 2 : 1,
    colorScheme: "dark",
    hasTouch: shot.width < 500,
    isMobile: shot.width < 500,
  });
  await settle(page);
  await page.screenshot({
    path: `${outDir}/${phase}-home-${shot.name}.jpg`,
    type: "jpeg",
    quality: 70,
  });
  await page.close();
}

await browser.close();
console.log(`wrote ${phase} home shots to ${outDir}`);

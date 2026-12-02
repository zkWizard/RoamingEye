import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const outDir = "/agent/repos/RoamingEye/docs/near-here-preview";
const phase = process.argv[2] === "after" ? "after" : "before";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:time-hint", "done");
  });
  await page.goto(
    "http://127.0.0.1:5173/#layer=ndvi&t=2024-06&lat=35.68&lon=139.69&alt=0.08",
    { waitUntil: "domcontentloaded" }
  );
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
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page
    .waitForFunction(
      () => {
        const status = document.querySelector("#status")?.textContent ?? "";
        return status === "" || status.includes("failed");
      },
      null,
      { timeout: 20000 }
    )
    .catch(() => undefined);
  await page.waitForTimeout(8000);
  return errors;
}

const shots = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

for (const shot of shots) {
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
  });
  const errors = await boot(page);
  if (phase === "after") {
    await page.waitForFunction(
      () => {
        const panel = document.querySelector(".near-here:not([hidden])");
        const text = panel?.textContent ?? "";
        return (
          text.includes("km") ||
          text.includes("Right here") ||
          text.includes("Nothing else nearby")
        );
      },
      null,
      { timeout: 30000 }
    );
    await page
      .waitForFunction(
        () => {
          const text =
            document.querySelector(".near-here__weather")?.textContent ?? "";
          return text.length > 0 && !text.startsWith("Checking");
        },
        null,
        { timeout: 20000 }
      )
      .catch(() => undefined);
    await page.waitForTimeout(600);
  }
  const file = `${outDir}/${phase}-${shot.name}.png`;
  await page.screenshot({ path: file });
  const panel = await page.locator(".near-here").count();
  console.log(
    `${phase} ${shot.name} panel=${panel} errors=${errors.length} -> ${file}`
  );
  if (errors.length) console.log(errors.slice(0, 5).join("\n"));
  await page.close();
}

await browser.close();

import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const outDir = "/agent/repos/RoamingEye/docs/action-url-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page, hash) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:5173/${hash}`, {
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
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  return errors;
}

const shots = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

for (const shot of shots) {
  const plain = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
  });
  const beforeErrors = await boot(plain, "");
  await plain.waitForTimeout(600);
  await plain.screenshot({ path: `${outDir}/before-${shot.name}.png` });
  await plain.close();

  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
  });
  const errors = await boot(page, "#do=layer:purple;look:nvg");
  await page.waitForFunction(
    () =>
      (document.querySelector(".error-toast__text")?.textContent ?? "").length >
      0,
    null,
    { timeout: 20000 }
  );
  await page.waitForTimeout(400);
  const toast = await page.locator(".error-toast__text").textContent();
  await page.screenshot({ path: `${outDir}/after-${shot.name}.png` });
  console.log(shot.name, JSON.stringify({ toast, errors, beforeErrors }));
  await page.close();
}

await browser.close();

import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";
import { holdIdleSpin, readLiveCamera } from "./globe";

/**
 * The globe hover readout must stay inside the window.
 *
 * Overlay records describe themselves with six provenance-bearing fields, so
 * a volcano hover runs ~138 characters — far wider than the window. The box
 * used to be `white-space: nowrap` and was only ever FLIPPED to the far side
 * of the cursor, never clamped, so the overflow landed on the left: at
 * 1280x800 the readout started at x=-166 and at 390x844 at x=-612, cutting
 * off the record's NAME, which sits at that end. See docs/BACKLOG.md.
 *
 * Chromium-only by construction: the webkit/firefox projects `testMatch` a
 * named list of specs, which this file is deliberately not on.
 */

/** Acatenango faces the desktop camera. A phone frames the whole Earth on
 * the Gulf of Guinea, so that window uses Cameroon instead. */
const DESKTOP_VOLCANO = { lat: 14.501, lon: -90.876 };
const PHONE_VOLCANO = { lat: 4.203, lon: 9.17 };

/** Globe angle for a WGS84 latitude. Markers sit on this angle. */
function globeLatitude(geodeticDeg: number): number {
  const polar = (1 - 1 / 298.257223563) ** 2;
  const phi = (geodeticDeg * Math.PI) / 180;
  return (Math.atan(Math.tan(phi) * polar) * 180) / Math.PI;
}

function markerPoint(
  lat: number,
  lon: number,
  geodetic: boolean
): { x: number; y: number; z: number } {
  const DEG2RAD = Math.PI / 180;
  const phi = (90 - (geodetic ? globeLatitude(lat) : lat)) * DEG2RAD;
  const theta = (lon + 180) * DEG2RAD;
  const r = 1.005;
  return {
    x: -r * Math.sin(phi) * Math.cos(theta),
    y: r * Math.cos(phi),
    z: r * Math.sin(phi) * Math.sin(theta),
  };
}

/**
 * Screen position of a catalog lat/lon. The camera looks at the origin
 * from `cameraLat`/`cameraLon`, fov 45°. `pan` is the phone vertical shift
 * added to the projection, which moves the picture the other way.
 */
function screenPointFor(
  lat: number,
  lon: number,
  width: number,
  height: number,
  distance: number,
  pan: number,
  geodetic: boolean,
  cameraLat: number,
  cameraLon: number
): { x: number; y: number } {
  const DEG2RAD = Math.PI / 180;
  const marker = markerPoint(lat, lon, geodetic);
  const camPhi = (90 - cameraLat) * DEG2RAD;
  const camTheta = (cameraLon + 180) * DEG2RAD;
  const cam = {
    x: -distance * Math.sin(camPhi) * Math.cos(camTheta),
    y: distance * Math.cos(camPhi),
    z: distance * Math.sin(camPhi) * Math.sin(camTheta),
  };
  const fl = Math.hypot(cam.x, cam.y, cam.z) || 1;
  const fwd = { x: -cam.x / fl, y: -cam.y / fl, z: -cam.z / fl };
  let rx = fwd.y * 0 - fwd.z * 1;
  let ry = fwd.z * 0 - fwd.x * 0;
  let rz = fwd.x * 1 - fwd.y * 0;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;
  const ux = ry * fwd.z - rz * fwd.y;
  const uy = rz * fwd.x - rx * fwd.z;
  const uz = rx * fwd.y - ry * fwd.x;
  const rel = {
    x: marker.x - cam.x,
    y: marker.y - cam.y,
    z: marker.z - cam.z,
  };
  const vx = rel.x * rx + rel.y * ry + rel.z * rz;
  const vy = rel.x * ux + rel.y * uy + rel.z * uz;
  const vz = rel.x * fwd.x + rel.y * fwd.y + rel.z * fwd.z;
  const f = 1 / Math.tan((45 / 2) * DEG2RAD);
  const ndcX = (f / (width / height)) * (vx / vz);
  const ndcY = f * (vy / vz) - pan;
  return { x: ((ndcX + 1) / 2) * width, y: ((1 - ndcY) / 2) * height };
}

// 390x844 is the tighter case — the box is capped at viewport-28, leaving so
// little slack that the flip always overshoots and the clamp always fires.
// 1280x800 proves the defect was never phone-only.
for (const vp of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`a long overlay hover readout stays on screen at ${vp.width}px`, async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize(vp);
    await page.goto("/");
    await awaitAppInteractive(page);
    // Hold the idle turn before the overlay loads. A slow sheet can sit
    // past the 2.8s wait, and a drifted camera makes the projected marker miss.
    await holdIdleSpin(page);

    // On a phone the toggles live in a collapsed sheet, so the row is not
    // visible until Map is opened. Close it again before the hover: an open
    // sheet would cover the marker and the hit-test below would not be globe.
    const handle = page.locator(".toolbar__handle");
    const volcanoes = page.locator('.toolbar__item[data-overlay="volcanoes"]');
    const compact = await page.evaluate(() =>
      document.getElementById("app")?.classList.contains("mobile-compact-ui")
    );
    if (compact) {
      await page.locator("#more-button").click();
      await page.locator("#map-overlays-link").click();
      await volcanoes.click();
      await page.getByRole("button", { name: "Close map" }).click();
    } else if (await handle.isVisible()) {
      await handle.click();
      await volcanoes.click();
      await handle.click();
    } else {
      await volcanoes.click();
    }

    await holdIdleSpin(page);
    const camera = await readLiveCamera(page);
    const pan = await page.evaluate((distance) => {
      const compact = document
        .getElementById("app")
        ?.classList.contains("mobile-compact-ui");
      if (!compact) return 0;
      const header = document.querySelector(".overlay--top");
      const dock = document.querySelector(".overlay--bottom");
      const search = document.querySelector(".search");
      const canvas = document.querySelector("#globe");
      const tilt = document.querySelector(".tilt-dock");
      if (!header || !dock || !canvas) return 0;
      const top = Math.max(
        header.getBoundingClientRect().bottom,
        search?.getBoundingClientRect().bottom ?? 0
      );
      const bottom = dock.getBoundingClientRect().top;
      const height = canvas.getBoundingClientRect().height;
      const width = canvas.getBoundingClientRect().width;
      const radius =
        (1 /
          Math.sqrt(Math.max(distance * distance - 1, 1e-8)) /
          Math.tan((45 * Math.PI) / 180 / 2)) *
        height *
        0.5;
      let aim = (top + bottom) / 2;
      const low = top + radius + 12;
      const high = bottom - radius - 12;
      aim = high >= low ? Math.min(Math.max(aim, low), high) : low;
      if (tilt instanceof HTMLElement) {
        for (const el of tilt.querySelectorAll(
          ".tilt-dock__compass, .tilt-dock__3d, .tilt-dock__orbit"
        )) {
          const box = el.getBoundingClientRect();
          if (box.width < 1 || box.height < 1) continue;
          const reach = radius + 12;
          const nearestX = Math.min(Math.max(width / 2, box.left), box.right);
          const nearestY = Math.min(Math.max(aim, box.top), box.bottom);
          const dx = width / 2 - nearestX;
          const dy = aim - nearestY;
          if (dx * dx + dy * dy >= reach * reach - 0.25) continue;
          const nearX =
            width / 2 < box.left
              ? box.left
              : width / 2 > box.right
                ? box.right
                : width / 2;
          const gapX = Math.abs(width / 2 - nearX);
          if (gapX >= reach) continue;
          aim = Math.min(aim, box.top - Math.sqrt(reach * reach - gapX * gapX));
        }
      }
      return (2 * Math.min(height, Math.max(0, aim))) / height - 1;
    }, camera.distance);
    await holdIdleSpin(page);
    const volcano = vp.width >= 1280 ? DESKTOP_VOLCANO : PHONE_VOLCANO;
    const pt = screenPointFor(
      volcano.lat,
      volcano.lon,
      vp.width,
      vp.height,
      camera.distance,
      vp.width >= 1280 ? 0 : pan,
      true,
      camera.lat,
      camera.lon
    );
    // A HUD panel over this point would swallow the pointermove and fail the
    // hover for a reason unrelated to the tooltip, so state the precondition.
    const hitId = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.id ?? "",
      [pt.x, pt.y] as const
    );
    expect(hitId).toBe("globe");

    const tooltip = page.locator("#hover-tooltip");
    let jitter = 0;
    await expect(async () => {
      // Re-fire pointermove each retry (the first may precede the data parse).
      await page.mouse.move(pt.x + (jitter ^= 1), pt.y);
      await expect(tooltip).toContainText(/last erupted/, { timeout: 300 });
    }).toPass({ timeout: 15_000 });

    const box = await page.evaluate(() => {
      const el = document.querySelector("#hover-tooltip") as HTMLElement;
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        chars: (el.textContent ?? "").length,
        // A box that clips rather than wraps overflows its own content area.
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        // One client rect per line box, so this counts rendered lines
        // without hardcoding a font metric (`line-height` is `normal` here,
        // which computes to the string, not a number).
        lines: (() => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getClientRects().length;
        })(),
        vw: window.innerWidth,
        vh: window.innerHeight,
      };
    });

    // Premise: if this fails the overlay copy shrank, not the layout — the
    // readout is no longer long enough for this test to be measuring anything.
    expect(
      box.chars,
      "overlay hover text is long enough to overflow the window"
    ).toBeGreaterThan(100);
    expect(
      box.lines,
      "the readout wrapped onto more than one line"
    ).toBeGreaterThan(1);

    // The regression guard: every edge inside the window.
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(box.vw);
    expect(box.bottom).toBeLessThanOrEqual(box.vh);
    // ...and wrapped rather than clipped inside its own box.
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth + 1);

    expect(pageErrors).toEqual([]);
  });
}

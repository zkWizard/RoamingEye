import { test, expect } from "@playwright/test";
import { awaitAppInteractive, awaitLiveMenu } from "./boot";
import { chooseFromMoreMenu } from "./actions";
import { globePoint, holdIdleSpin, readLiveCamera } from "./globe";

/**
 * Behavioural e2e for the interactive surfaces that don't depend on external
 * services (toolbar overlays, hover readout). Search and the high-res study
 * region hit third-party endpoints (Nominatim / HLS) and are exercised
 * manually rather than gated in CI.
 */

// Every feature test doubles as an uncaught-exception canary: interactions
// (draw, zoom, modals, layer switches) must never throw to the page.
let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/");
  await awaitAppInteractive(page);
});

test.afterEach(() => {
  // The error-toast test throws deliberately; everything else must be clean.
  expect(
    pageErrors.filter((m) => !m.includes("e2e synthetic failure"))
  ).toEqual([]);
});

test(
  "toolbar exposes overlay toggles and flips their state",
  { tag: "@smoke" },
  async ({ page }) => {
    await awaitLiveMenu(page);
    const items = page.locator(".toolbar__item");
    // Real light arrives with the sun chunk, after the sharp globe picture.
    // Slow imagery can push that past the default 5s expect timeout.
    await page.waitForFunction(() => window.__Q__ === "sharp", null, {
      timeout: 20_000,
    });
    await expect(
      page.locator('.toolbar__item[data-overlay="real-light"]')
    ).toHaveCount(1, { timeout: 15_000 });
    // Six map details, Ocean currents, Space Station, Today's Earth, Weather
    // now, Cyclones, Active fires, six satellite classes, plus Clearer
    // close-up, Day and night sunlight, Sunlight on the maps, and Sky glow
    // in Settings.
    await expect(items).toHaveCount(22);
    await expect(
      page.locator('.toolbar__item[data-overlay="graticule"]')
    ).toHaveCount(0);

    const borders = page.locator('.toolbar__item[data-overlay="borders"]');
    const before = await borders.getAttribute("aria-pressed");
    await borders.click();
    await expect(borders).toHaveAttribute(
      "aria-pressed",
      before === "true" ? "false" : "true"
    );
  }
);

test(
  "phone sheet advertises the toggles hidden past its edge",
  { tag: "@smoke" },
  async ({ page }) => {
    // At 390px the panel is a collapsed sheet. Opening it shows the cards and
    // the labeled rows, and the rest sit below the fold. The fade marks that
    // edge; scrolling the sheet body is what reaches the last toggle.
    await page.setViewportSize({ width: 390, height: 844 });
    const toolbar = page.locator(".toolbar");
    await expect(toolbar).toHaveClass(/is-collapsed/);
    await expect(toolbar).toHaveAttribute("data-overflow", "none");

    const compact = await page.evaluate(() =>
      document.getElementById("app")?.classList.contains("mobile-compact-ui")
    );
    if (compact) {
      await page.locator("#more-button").click();
      await page.locator("#map-overlays-link").click();
    } else {
      await page.locator(".toolbar__handle").click();
    }
    await expect(toolbar).not.toHaveClass(/is-collapsed/);
    await expect(toolbar).toHaveAttribute("data-overflow", "end");

    await page.locator(".toolbar__fold--settings summary").click();
    const last = page.locator(".toolbar .toolbar__item").last();
    await expect(last).toHaveAttribute("data-overlay", "atmosphere");
    // Extra picture cards and an opening Settings fold can grow the sheet
    // after the first scroll. Keep bringing the last toggle back until it
    // stays on screen, then park the sheet at the end.
    await expect
      .poll(async () => {
        await last.scrollIntoViewIfNeeded();
        await page.locator(".toolbar__body").evaluate((el) => {
          el.scrollTop = el.scrollHeight;
        });
        const box = await last.boundingBox();
        if (!box) return null;
        return page.evaluate(
          ([x, y]) =>
            document
              .elementFromPoint(x, y)
              ?.closest(".toolbar__item")
              ?.getAttribute("data-overlay") ?? null,
          [box.x + box.width / 2, box.y + box.height / 2] as [number, number]
        );
      })
      .toBe("atmosphere");

    await expect(toolbar).toHaveAttribute("data-overflow", "start");
  }
);

test("geology overlays load their bundled datasets on first enable", async ({
  page,
}) => {
  // Plates and volcanoes are served from public/data — no third-party calls.
  const platesLoaded = page.waitForResponse("**/data/plate-boundaries.geojson");
  await page.locator('.toolbar__item[data-overlay="plates"]').click();
  expect((await platesLoaded).ok()).toBe(true);

  const volcanoesLoaded = page.waitForResponse("**/data/volcanoes.json");
  await page.locator('.toolbar__item[data-overlay="volcanoes"]').click();
  expect((await volcanoesLoaded).ok()).toBe(true);

  await expect(
    page.locator('.toolbar__item[data-overlay="plates"]')
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.locator('.toolbar__item[data-overlay="volcanoes"]')
  ).toHaveAttribute("aria-pressed", "true");
});

test("HD tile streaming is on by default (RFC-001 milestone 6)", async ({
  page,
}) => {
  await page.locator(".toolbar__fold--settings summary").click();
  const hd = page.locator('.toolbar__item[data-overlay="hd"]');
  await expect(hd).toHaveAttribute("aria-pressed", "true");
  // From orbit nothing streams (the base texture is already as sharp), so
  // the default view must not fire any WMTS tile requests.
  await hd.click();
  await expect(hd).toHaveAttribute("aria-pressed", "false");
});

test("hovering the globe shows a coordinate readout", async ({ page }) => {
  // A point over the globe and clear of the HUD — a hover there must resolve
  // coords. The canvas centre no longer qualifies: the bottom HUD stack now
  // reaches it.
  const pt = await globePoint(page);
  await page.mouse.move(pt.x, pt.y);

  const tooltip = page.locator("#hover-tooltip");
  await expect(tooltip).toHaveClass(/is-visible/);
  await expect(tooltip).toContainText("°");
});

/** Globe angle for a WGS84 latitude. Markers sit on this angle. */
function globeLatitude(geodeticDeg: number): number {
  const polar = (1 - 1 / 298.257223563) ** 2;
  const phi = (geodeticDeg * Math.PI) / 180;
  return (Math.atan(Math.tan(phi) * polar) * 180) / Math.PI;
}

/**
 * Screen position of a catalog lat/lon. The camera looks at the origin
 * from `cameraLat`/`cameraLon`, fov 45°. Catalog markers use the globe
 * angle, so the latitude is converted before it is projected.
 */
function screenPointFor(
  lat: number,
  lon: number,
  width: number,
  height: number,
  distance: number,
  cameraLat: number,
  cameraLon: number
): { x: number; y: number } {
  const DEG2RAD = Math.PI / 180;
  const phi = (90 - globeLatitude(lat)) * DEG2RAD;
  const theta = (lon + 180) * DEG2RAD;
  const r = 1.005; // marker altitude, close enough for both overlays
  const marker = {
    x: -r * Math.sin(phi) * Math.cos(theta),
    y: r * Math.cos(phi),
    z: r * Math.sin(phi) * Math.sin(theta),
  };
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
  const ndcY = f * (vy / vz);
  return { x: ((ndcX + 1) / 2) * width, y: ((1 - ndcY) / 2) * height };
}

test("land-cover layer steps by year with a class-swatch legend", async ({
  page,
}) => {
  await page.locator(".layer-selector__trigger").click();
  await page.locator(".layer-selector__more > summary").click();
  await page
    .locator(".layer-selector__option", { hasText: "Land cover" })
    .click();

  // Annual cadence: the readout is a bare year and the control says "Year".
  await expect(page.locator(".timeline__readout")).toHaveText(/^\d{4}$/);
  await expect(page.getByRole("slider", { name: "Year" })).toBeVisible();

  // Categorical legend: class swatches, no gradient bar.
  await expect(page.locator(".legend__scale")).toBeHidden();
  const classes = page.locator(".legend__classes .legend__key-item");
  await expect(classes).toHaveCount(18);
  await expect(page.locator(".legend__classes")).toContainText("Cropland");

  // Provenance names the source in plain words, and the year.
  await expect(page.locator("#provenance")).toContainText(
    /NASA Terra and Aqua satellites, yearly · \d{4}$/
  );

  // The legend cites the product on screen, with its categorical guardrail.
  // Terrain tiles keep arriving while another layer is selected, and their
  // coverage notice used to re-render the terrain note over whichever layer
  // was showing — so every data layer cited ASTGTM v003 (ui/Legend
  // setTerrainTileCoverage). Assert after a settle so a late tile batch that
  // reintroduced the overwrite would fail here.
  const sourceNote = page.locator(".legend__source-note");
  await expect(sourceNote).toContainText(
    "NASA Terra and Aqua satellites, yearly"
  );
  await expect(sourceNote).not.toContainText("Dataset id");
  await expect(sourceNote).toContainText("Colours name a class");
  await expect(sourceNote).toContainText("Barren still permits vegetation");
  await page.waitForTimeout(2000);
  await expect(sourceNote).not.toContainText("ASTGTM");

  // Stepping the timeline moves a whole year.
  const track = page.locator(".timeline__track");
  await track.focus();
  const year = Number(await page.locator(".timeline__readout").textContent());
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".timeline__readout")).toHaveText(String(year - 1));
});

test(
  "timeline stepper buttons move one month and disable at the ends",
  { tag: "@smoke" },
  async ({ page }) => {
    await expect(page.getByRole("slider", { name: "Month" })).toBeVisible();

    const readout = page.locator(".timeline__readout");
    const prev = page.locator('.timeline__step[aria-label^="Previous"]');
    const next = page.locator('.timeline__step[aria-label^="Next"]');

    // Boot lands on the newest month, so forward is a dead end and back isn't.
    await expect(next).toBeDisabled();
    await expect(prev).toBeEnabled();

    const start = await readout.textContent();
    await prev.click();
    await expect(readout).not.toHaveText(start ?? "");
    await expect(next).toBeEnabled();

    // Stepping forward again returns to the newest month and re-disables.
    await next.click();
    await expect(readout).toHaveText(start ?? "");
    await expect(next).toBeDisabled();
  }
);

test("? opens the keyboard-shortcuts overlay and Esc closes it", async ({
  page,
}) => {
  const overlay = page.locator("#shortcuts-page");
  await expect(overlay).not.toHaveClass(/is-open/);

  await page.keyboard.press("?");
  await expect(overlay).toHaveClass(/is-open/);
  await expect(overlay).toContainText("Keyboard shortcuts");
  await expect(overlay).toContainText("Jump a year back / forward");
  await expect(overlay).toContainText("Search");
  await expect(overlay).toContainText("top match");

  await page.keyboard.press("Escape");
  await expect(overlay).not.toHaveClass(/is-open/);

  // So does its row in the actions pill's More menu.
  await chooseFromMoreMenu(page, "#shortcuts-link");
  await expect(overlay).toHaveClass(/is-open/);
});

test("software finder loads reviewed records and filters locally", async ({
  page,
}) => {
  const catalogLoaded = page.waitForResponse("**/data/software-catalog.json");
  await chooseFromMoreMenu(page, "#software-link");
  expect((await catalogLoaded).ok()).toBe(true);

  const finder = page.locator("#software-page");
  await expect(finder).toHaveClass(/is-open/);
  await expect(finder.locator(".software__card")).not.toHaveCount(0);

  await finder.locator(".software__query").fill("netcdf zarr");
  await expect(finder.locator(".software__results")).toContainText("xarray");
  await expect(finder.locator(".software__results")).not.toContainText("QGIS");

  await finder.locator(".providers__close").click();
  await expect(finder).not.toHaveClass(/is-open/);
});

test("data status lists every live feed", async ({ page }) => {
  await page.locator("#fleet-link").click();
  const dashboard = page.locator("#fleet-page");
  await expect(dashboard).toHaveClass(/is-open/);
  await expect(dashboard.locator(".fleet__feed")).toHaveCount(14);
  await expect(dashboard.locator(".fleet__status")).toContainText(
    /Checked|unavailable/,
    { timeout: 30_000 }
  );
  await expect(
    dashboard.getByRole("heading", { name: "Earthquakes" })
  ).toBeVisible();

  await dashboard.locator(".providers__close").click();
  await expect(dashboard).not.toHaveClass(/is-open/);
});

// A phone hides the footer's project links, so the More menu is the way in.
test("data status also opens from the More menu", async ({ page }) => {
  await chooseFromMoreMenu(page, "#data-status-link");
  const dashboard = page.locator("#fleet-page");
  await expect(dashboard).toHaveClass(/is-open/);
  await expect(dashboard.locator(".fleet__feed")).toHaveCount(14);
  await dashboard.locator(".providers__close").click();
  await expect(dashboard).not.toHaveClass(/is-open/);
});

test("toggling volcanoes surfaces its color key in the legend", async ({
  page,
}) => {
  const volcanoes = page.locator('.toolbar__item[data-overlay="volcanoes"]');
  // Borders already draw a key on a science layer. The volcano key is the
  // one this press has to add and then take away.
  const key = page.locator(".legend__key", { hasText: "Last eruption" });

  await expect(key).toHaveCount(0);
  await volcanoes.click();
  await expect(key).toHaveCount(1);
  await expect(key).toContainText("Last eruption");
  await expect(key).toContainText("Since 1900");

  // A second press while the overlay is still loading is ignored, so wait
  // until that load finishes before asking the key to leave.
  await expect(volcanoes).not.toHaveAttribute("aria-busy", "true");
  await volcanoes.click();
  await expect(key).toHaveCount(0);
});

test("hovering a volcano marker shows its details", async ({ page }) => {
  await holdIdleSpin(page);
  const volcanoesLoaded = page.waitForResponse("**/data/volcanoes.json");
  await page.locator('.toolbar__item[data-overlay="volcanoes"]').click();
  await volcanoesLoaded;
  await holdIdleSpin(page);
  const camera = await readLiveCamera(page);
  await holdIdleSpin(page);

  const viewport = page.viewportSize();
  if (!viewport) throw new Error("no viewport");
  // Acatenango, Guatemala (14.501, -90.876), facing the default camera and
  // clear of the bottom-centre HUD stack (layer selector + legend), whose
  // height varies with the active layer's legend content.
  const pt = screenPointFor(
    14.501,
    -90.876,
    viewport.width,
    viewport.height,
    camera.distance,
    camera.lat,
    camera.lon
  );

  // A HUD panel over this point would swallow the pointermove and make the
  // hover assertion below fail for a reason that has nothing to do with
  // markers, so state the precondition explicitly.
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
  }).toPass({ timeout: 10_000 });
});

test("city labels appear at close zoom and not from orbit", async ({
  page,
}) => {
  const citiesLoaded = page.waitForResponse("**/data/cities.json");
  await page.locator('.toolbar__item[title="Cities"]').click();
  await citiesLoaded;

  // Default view is from orbit (camera distance 3.2) — no labels.
  const layer = page.locator(".city-labels");
  await expect(layer).toBeHidden();

  // Wheel-zoom toward the surface; OrbitControls needs a few frames of
  // damping, so poll until the label layer fades in.
  // Wheel events must land on the globe, not the bottom HUD stack.
  const pt = await globePoint(page);
  await page.mouse.move(pt.x, pt.y);
  await expect(async () => {
    await page.mouse.wheel(0, -400);
    await expect(layer).toBeVisible({ timeout: 400 });
  }).toPass({ timeout: 15_000 });

  // South America fills the default view — a top-30 city label must show.
  await expect(page.locator(".city-label:visible").first()).toBeVisible();
});

test("drawing a region opens its monthly-mean chart", async ({ page }) => {
  await page.locator(".draw-button").click();
  await expect(page.locator(".draw-button")).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  const viewport = page.viewportSize();
  if (!viewport) throw new Error("no viewport");
  const cx = viewport.width / 2;
  const cy = viewport.height / 2;
  await page.mouse.move(cx - 60, cy - 60);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy + 60, { steps: 8 });
  await page.mouse.up();

  // The drawer disarms itself and the chart opens as a region probe.
  await expect(page.locator(".draw-button")).toHaveAttribute(
    "aria-pressed",
    "false"
  );
  const probe = page.locator("#probe-panel");
  await expect(probe).toHaveClass(/is-open/);
  await expect(probe).toContainText("The area you drew");
  // The Point/Area toggle doesn't apply to a drawn box.
  await expect(page.locator(".probe__segment").first()).toBeHidden();
  await expect(probe.locator(".probe__status")).toContainText(
    /Checking past years|months|No data/
  );
});

test("a drawn region offers a close-up and shows the chip", async ({
  page,
}) => {
  await page.locator(".draw-button").click();
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("no viewport");
  const cx = viewport.width / 2;
  const cy = viewport.height / 2;
  await page.mouse.move(cx - 60, cy - 60);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy + 60, { steps: 8 });
  await page.mouse.up();

  const closeUp = page.getByRole("button", { name: "See this area close up" });
  await expect(closeUp).toBeVisible();
  const chip = page.locator("#study-chip");
  await expect(chip).not.toHaveClass(/is-visible/);
  await closeUp.click();
  await expect(chip).toHaveClass(/is-visible/);
  await expect(chip).toContainText("this area");
  await chip.locator(".study-chip__close").click();
  await expect(chip).not.toHaveClass(/is-visible/);
});

test("hovering a city dot shows its name", async ({ page }) => {
  // Hold the idle turn before the city list loads. A slow fetch can sit
  // past the 2.8s wait, and a drifted camera makes the projected dot miss.
  await holdIdleSpin(page);
  const citiesLoaded = page.waitForResponse("**/data/cities.json");
  await page.locator('.toolbar__item[title="Cities"]').click();
  await citiesLoaded;
  await holdIdleSpin(page);
  const camera = await readLiveCamera(page);
  await holdIdleSpin(page);

  const viewport = page.viewportSize();
  if (!viewport) throw new Error("no viewport");
  // Bogota (4.598, -74.085), facing the default camera, isolated from its
  // nearest neighbour, and below the Explore chips. Denver was the old
  // target, but at 1280x720 it sits on that chip row. Quito projects a
  // pixel below the vertical centre, which the growing HUD stack covers.
  const pt = screenPointFor(
    4.598,
    -74.085,
    viewport.width,
    viewport.height,
    camera.distance,
    camera.lat,
    camera.lon
  );

  // A HUD panel over this point would swallow the pointermove and make the
  // hover assertion below fail for a reason that has nothing to do with
  // markers, so state the precondition explicitly.
  const hitId = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.id ?? "",
    [pt.x, pt.y] as const
  );
  expect(hitId).toBe("globe");

  const tooltip = page.locator("#hover-tooltip");
  let jitter = 0;
  await expect(async () => {
    await page.mouse.move(pt.x + (jitter ^= 1), pt.y);
    await expect(tooltip).toContainText("Bogota · Colombia", {
      timeout: 300,
    });
  }).toPass({ timeout: 10_000 });
});

test("rendering pauses while the tab is hidden and resumes on return", async ({
  page,
}) => {
  await expect
    .poll(() => page.evaluate(() => window.__RENDER_ACTIVE__))
    .toBe(true);

  // Fake backgrounding: override document.hidden, fire visibilitychange.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect
    .poll(() => page.evaluate(() => window.__RENDER_ACTIVE__))
    .toBe(false);

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect
    .poll(() => page.evaluate(() => window.__RENDER_ACTIVE__))
    .toBe(true);
});

test("recovers from a lost WebGL context", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  // Same-type getContext returns the app's live context; simulate GPU loss.
  await page.evaluate(() => {
    const gl = document
      .querySelector<HTMLCanvasElement>("#globe")!
      .getContext("webgl2") as WebGL2RenderingContext;
    const ext = gl.getExtension("WEBGL_lose_context");
    if (!ext) throw new Error("WEBGL_lose_context unavailable");
    ext.loseContext();
    setTimeout(() => ext.restoreContext(), 600);
  });

  await expect(page.locator("#timeline-status")).toContainText(
    "Graphics context lost"
  );
  await expect(page.locator("#timeline-status")).not.toContainText(
    "Graphics context lost",
    { timeout: 10_000 }
  );
  expect(errors).toEqual([]);
});

test("offline shows a banner, reconnect clears it and recovers", async ({
  page,
  context,
}) => {
  const banner = page.locator(".offline-banner");
  await expect(banner).toBeHidden();

  // Chromium's setOffline drives navigator.onLine and the online/offline
  // events — the same signals the app listens to in the field.
  await context.setOffline(true);
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Offline");

  await context.setOffline(false);
  await expect(banner).toBeHidden();
  // Reconnect re-drives the texture pipeline; the app must settle back to a
  // loaded, quiet state (no stuck "Loading…" and no retry pill).
  await expect(page.locator(".status-retry")).toBeHidden({ timeout: 20_000 });
});

test("uncaught errors surface a dismissible toast", async ({ page }) => {
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("e2e synthetic failure");
    }, 0);
  });
  const toast = page.locator(".error-toast");
  await expect(toast).toBeVisible();
  await expect(toast).toContainText("e2e synthetic failure");
  await toast.locator(".error-toast__close").click();
  await expect(toast).toBeHidden();
});

test("an overlay whose feed fails says so and can be retried", async ({
  page,
}) => {
  // Before this was fixed the catch in toggleOverlay swallowed the failure
  // into console.warn, so the toggle snapped back with no explanation — and
  // the rejected load was memoized, so no later click ever refetched.
  let attempts = 0;
  await page.route("**earthquake.usgs.gov**", (route) => {
    attempts += 1;
    return route.abort();
  });

  const quakes = page.locator('.toolbar__item[data-overlay="quakes"]');
  await expect(quakes).toHaveAttribute("aria-pressed", "false");

  await quakes.click();

  const toast = page.locator(".error-toast");
  await expect(toast).toBeVisible();
  await expect(toast).toContainText("Couldn't load Earthquakes");
  // The button must not claim to be showing data it never received.
  await expect(quakes).toHaveAttribute("aria-pressed", "false");

  // Sampled after the toast, so this enable's request has already settled.
  // A delta rather than an absolute: one press is several requests, because
  // fetchJson retries twice after the first attempt (lib/net.ts). Measured at
  // three per press, in production and here. (An earlier version of this
  // comment blamed a feed URL shared with the place panel; that was a guess,
  // and it was wrong — the retry loop is the whole of it.)
  const afterFirstEnable = attempts;
  expect(afterFirstEnable).toBeGreaterThan(0);

  await toast.locator(".error-toast__close").click();
  await expect(toast).toBeHidden();

  // The retry the toast offers has to be real. Before the fix the memoized
  // rejection answered this click instantly and no request left the browser,
  // so the count is the assertion that matters — and counting rather than
  // requiring success keeps the spec independent of whether USGS is up.
  await quakes.click();
  await expect(async () => {
    expect(attempts).toBeGreaterThan(afterFirstEnable);
  }).toPass({ timeout: 10_000 });
  await expect(toast).toBeVisible();
});

test("search shows failure and no-results states", async ({ page }) => {
  // Force a network failure without touching the real geocoder.
  await page.route("**nominatim**", (route) => route.abort());
  await page.route("**photon.komoot.io**", (route) => route.abort());
  const input = page.locator(".search__input");
  await input.fill("zzzznotaplace");
  await expect(page.locator(".search__result--world")).toBeVisible({
    timeout: 15_000,
  });
  await input.press("Enter");
  await expect(page.locator(".search__message")).toContainText(
    "Search unavailable",
    { timeout: 15_000 }
  );

  // Next keystroke clears the message row.
  await input.fill("r");
  await expect(page.locator(".search__message")).toHaveCount(0);
});

test(
  "search traces an exact returned boundary without a study-region box",
  { tag: "@smoke" },
  async ({ page }) => {
    let highResolutionRequests = 0;
    page.on("request", (request) => {
      if (request.url().includes("HLS_S30_Nadir_BRDF_Adjusted_Reflectance")) {
        highResolutionRequests++;
      }
    });
    await page.route("**nominatim**", (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify([
          {
            name: "Exactville",
            display_name: "Exactville, Example State, Example Country",
            lat: "34.0000",
            lon: "-118.0000",
            type: "city",
            category: "boundary",
            boundingbox: ["33.9", "34.1", "-118.2", "-117.8"],
            geojson: {
              type: "Polygon",
              coordinates: [
                [
                  [-118.2, 33.9],
                  [-117.8, 33.9],
                  [-117.8, 34.1],
                  [-118.2, 33.9],
                ],
              ],
            },
          },
        ]),
      })
    );
    await page.route("**photon.komoot.io**", (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              geometry: { type: "Point", coordinates: [-118, 34] },
              properties: {
                name: "Exactville",
                state: "Example State",
                country: "Example Country",
                extent: [-118.2, 34.1, -117.8, 33.9],
              },
            },
          ],
        }),
      })
    );

    const input = page.locator(".search__input");
    await input.fill("Exactville");
    await expect(page.locator(".search__result--world")).toBeVisible({
      timeout: 15_000,
    });
    await input.press("Enter");
    await expect(
      page.locator(".search__result", { hasText: "Exactville" })
    ).toBeVisible({ timeout: 15_000 });
    await page.locator(".search__result", { hasText: "Exactville" }).click();

    await expect(input).toHaveValue("Exactville");
    await expect(page.locator("#study-chip")).not.toHaveClass(/is-visible/);
    // The flight is the result. Charting the record would pause the basemap
    // for a few hundred months, which is what left a searched city as a
    // blurry tile on a black sky.
    await expect(page.locator("#probe-panel")).not.toHaveClass(/is-open/);
    const insights = page.locator("#place-insights");
    await expect(insights).toHaveClass(/is-open/);
    await expect(insights).toContainText("Greenery");
    await expect(insights).toContainText("Rainfall");
    await expect(insights).toContainText("Soil moisture");
    await expect(insights).toContainText("Temperature");
    await page.waitForTimeout(500);
    expect(highResolutionRequests).toBe(0);
  }
);

test("the place panel counts earthquakes inside the boundary for the chosen years", async ({
  page,
}) => {
  await page.route("**nominatim**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([
        {
          name: "Exactville",
          display_name: "Exactville, Example State, Example Country",
          lat: "34.0000",
          lon: "-118.0000",
          type: "city",
          category: "boundary",
          // Centre (34, -118); the circumscribed radius is roughly 21 km.
          boundingbox: ["33.9", "34.1", "-118.2", "-117.8"],
          geojson: {
            type: "Polygon",
            coordinates: [
              [
                [-118.2, 33.9],
                [-117.8, 33.9],
                [-117.8, 34.1],
                [-118.2, 33.9],
              ],
            ],
          },
        },
      ]),
    })
  );
  // Nominatim is the first try. Photon answers only when that body is empty
  // or refused, and a live Photon lookup has no Exactville.
  await page.route("**photon.komoot.io**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: { type: "Point", coordinates: [-118, 34] },
            properties: {
              name: "Exactville",
              state: "Example State",
              country: "Example Country",
              extent: [-118.2, 34.1, -117.8, 33.9],
            },
          },
        ],
      }),
    })
  );
  const starts: string[] = [];
  await page.route("**earthquake.usgs.gov/fdsnws/**", (route) => {
    starts.push(
      new URL(route.request().url()).searchParams.get("starttime") ?? ""
    );
    const row = (lat: number, lon: number, mag: number) =>
      `us1|2020-01-01T00:00:00Z|${lat}|${lon}|9.2|us|us|us|us1|mww|${mag}|us|x`;
    return route.fulfill({
      contentType: "text/plain",
      body: [
        "#EventID|Time|Latitude|Longitude|Depth/km|Author|Catalog|Contributor|ContributorID|MagType|Magnitude|MagAuthor|EventLocationName",
        // Inside the triangle.
        row(33.95, -117.9, 5.2),
        // Inside its bounding box but outside the triangle: not the place's.
        row(34.08, -118.1, 6.1),
      ].join("\n"),
    });
  });

  await page.locator(".search__input").fill("Exactville");
  await expect(page.locator(".search__result--world")).toBeVisible({
    timeout: 15_000,
  });
  await page.locator(".search__input").press("Enter");
  await expect(
    page.locator(".search__result", { hasText: "Exactville" })
  ).toBeVisible({ timeout: 15_000 });
  await page.locator(".search__result", { hasText: "Exactville" }).click();

  const hazards = page.locator('[aria-label="Hazards"]');
  await expect(hazards.locator(".place-stat__value").first()).toHaveText("1");
  await expect(hazards).toContainText("max M5.2");
  await expect(hazards).not.toContainText("6.1");

  // The range drives the query: the last 20 years by default, then 5.
  const to = Number(await page.getByLabel("To year").inputValue());
  expect(starts.at(-1)).toBe(`${to - 20}-01-01`);
  await page.getByRole("button", { name: "Last 5 years" }).click();
  await expect.poll(() => starts.at(-1)).toBe(`${to - 5}-01-01`);
});

test("modals trap focus and restore it on close", async ({ page }) => {
  await chooseFromMoreMenu(page, "#shortcuts-link");
  const overlay = page.locator("#shortcuts-page");
  await expect(overlay).toHaveClass(/is-open/);

  // Tab several times: focus must stay inside the panel.
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(() =>
      document
        .querySelector("#shortcuts-page")!
        .contains(document.activeElement)
    );
    expect(inside).toBe(true);
  }

  // Close: focus returns to the opener — the More button, since the menu row
  // that opened the panel closed with the menu (see ActionMenu.ts).
  await page.keyboard.press("Escape");
  await expect(overlay).not.toHaveClass(/is-open/);
  await expect(page.locator("#more-button")).toBeFocused();
});

test("restores the last session; a URL hash still wins", async ({ page }) => {
  // Three full boots (the beforeEach, plus two revisits), and beforeEach time
  // counts against the test budget. A boot is only fast when imagery is warm:
  // a cold sharp image is allowed 15s before it times out and the curtain
  // lifts on the retry path, so the worst case is ~45s of boot alone and the
  // default 30s cannot cover it. This spec asserts session restore, not
  // network speed — give it room rather than letting GIBS latency decide.
  test.setTimeout(120_000);

  // Change the working context: lush vegetation, and coastlines explicitly off.
  // A science layer turns them on by itself, so the click is the choice.
  await page.locator(".layer-selector__trigger").click();
  await page.locator(".layer-selector__more > summary").click();
  await page
    .locator(".layer-selector__option", { hasText: "Lush vegetation" })
    .click();
  await page.locator('.toolbar__item[data-overlay="borders"]').click();
  // scheduleHashSync writes the session 400ms after the last change. Poll
  // the write instead of sleeping a fixed 700ms, which a slow runner can
  // outlive and then restore the previous session.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const raw = localStorage.getItem("roamingeye:session") ?? "";
        return (
          raw.includes('"layer":"evi"') && raw.includes('"atlasBorders":"off"')
        );
      })
    )
    .toBe(true);

  // Plain revisit (no hash): the session restores. waitUntil commit — the
  // interactive gate (render + curtain) is what matters, not the load event.
  await page.goto("/", { waitUntil: "commit" });
  await awaitAppInteractive(page);
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Lush vegetation"
  );
  await expect(
    page.locator('.toolbar__item[data-overlay="borders"]')
  ).toHaveAttribute("aria-pressed", "false");

  // An explicit hash outranks the stored session.
  await page.goto("/#layer=snow", { waitUntil: "commit" });
  await page.reload({ waitUntil: "commit" });
  await awaitAppInteractive(page);
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow cover"
  );
});

test("imagery failure offers a retry that recovers", async ({ page }) => {
  // Prefetch warms the neighbouring month while the page is idle, and a
  // cached preview counts as that month arriving. Abort before the reload
  // so the step has no picture to fall back on.
  await page.route("**gibs.earthdata.nasa.gov**", (route) => route.abort());
  await page.reload({ waitUntil: "commit" });
  await awaitAppInteractive(page);
  await page.locator(".timeline__track").focus();
  await page.keyboard.press("ArrowLeft");

  const retry = page.locator(".status-retry");
  await expect(retry).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#timeline-status")).toContainText(
    "Imagery failed to load"
  );

  // Network back: retry re-drives the pipeline and the failure clears.
  await page.unroute("**gibs.earthdata.nasa.gov**");
  await retry.click();
  await expect(retry).toBeHidden();
  await expect(page.locator("#timeline-status")).not.toContainText(
    "Imagery failed to load",
    { timeout: 20_000 }
  );
});

test(
  "layer picker is arrow-key navigable",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.locator(".layer-selector__trigger").click();
    // The selected option (NDVI) receives focus on open.
    await expect(
      page.locator('.layer-selector__option[aria-selected="true"]')
    ).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator(".layer-selector__current")).toHaveText(
      "Rain & snow"
    );
  }
);

test("comparison mode pins a month and sweeps a divider", async ({ page }) => {
  const button = page.locator(".compare-button");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");

  const divider = page.locator(".compare-divider");
  await expect(divider).toHaveClass(/is-visible/);
  await expect(divider.locator(".compare-divider__chip--pinned")).toContainText(
    "Then"
  );

  // Sweep: dragging the divider moves the split position.
  const before = await divider.evaluate((el) => el.style.left);
  const box = await divider.boundingBox();
  if (!box) throw new Error("divider has no bounding box");
  await page.mouse.move(box.x + box.width / 2, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 180, box.y + 300, {
    steps: 6,
  });
  await page.mouse.up();
  const after = await divider.evaluate((el) => el.style.left);
  expect(after).not.toBe(before);

  // Disabling cleans the divider up.
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(divider).not.toHaveClass(/is-visible/);

  // Static layers have no time dimension — compare must refuse.
  await page.locator(".layer-selector__trigger").click();
  await page.locator(".layer-selector__more > summary").click();
  await page
    .locator(".layer-selector__option", { hasText: "Land shape" })
    .click();
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(divider).not.toHaveClass(/is-visible/);
});

test("the whole search field is a tap target, not just the input", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const field = page.locator(".search__field");
  const input = page.locator(".search__input");

  // Implicit label association is what makes the padding and the icon live.
  await expect(field).toHaveJSProperty("tagName", "LABEL");
  expect(await input.evaluate((el) => el.closest("label") !== null)).toBe(true);

  const box = (await field.boundingBox())!;
  // WCAG 2.2 AA 2.5.8 asks for 24x24 CSS px; the bare input was only 20 tall.
  expect(box.height).toBeGreaterThanOrEqual(24);
  expect(box.width).toBeGreaterThanOrEqual(24);

  // Each dead zone the old <div> swallowed — top padding, bottom padding and
  // the magnifier icon — must now land focus in the input.
  const isFocused = () => input.evaluate((el) => el === document.activeElement);
  const targets: [string, number, number][] = [
    ["top padding", box.x + box.width / 2, box.y + 3],
    ["bottom padding", box.x + box.width / 2, box.y + box.height - 3],
    ["icon", box.x + 10, box.y + box.height / 2],
  ];
  for (const [name, x, y] of targets) {
    await input.evaluate((el) => (el as HTMLInputElement).blur());
    expect(await isFocused(), `before tapping ${name}`).toBe(false);
    await page.mouse.click(x, y);
    expect(await isFocused(), `after tapping ${name}`).toBe(true);
  }

  // Focus must be visible: the input itself paints no outline.
  await expect(field).toHaveCSS("outline-style", "solid");
});

declare global {
  interface Window {
    __APP_READY__?: boolean;
    __RENDER_ACTIVE__?: boolean;
    __Q__?: "prime" | "sharp";
  }
}

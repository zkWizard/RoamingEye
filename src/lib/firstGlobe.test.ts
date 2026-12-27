import { describe, expect, it } from "vitest";
import { LAYERS } from "./timeline";
import {
  FIRST_GLOBE_HEIGHT,
  FIRST_GLOBE_WIDTH,
  firstGlobeUrl,
  primeGlobeUrl,
} from "./firstGlobe";

describe("primeGlobeUrl", () => {
  it("asks for the small transparent composite, not the settled 2048 image", () => {
    const url = primeGlobeUrl(LAYERS.ndvi, { year: 2024, month: 8 });
    const params = new URL(url).searchParams;
    expect(params.get("WIDTH")).toBe(String(FIRST_GLOBE_WIDTH));
    expect(params.get("HEIGHT")).toBe(String(FIRST_GLOBE_HEIGHT));
    expect(params.get("FORMAT")).toBe("image/png");
    expect(params.get("TRANSPARENT")).toBe("TRUE");
    expect(params.get("LAYERS")).toBe(LAYERS.ndvi.wmsLayer);
    expect(params.get("TIME")).toBe("2024-08-01");
  });
});

describe("firstGlobeUrl", () => {
  it("defaults to vegetation when nothing is shared or stored", () => {
    const url = firstGlobeUrl("", null);
    const params = new URL(url).searchParams;
    expect(params.get("LAYERS")).toBe(LAYERS.ndvi.wmsLayer);
    expect(params.get("WIDTH")).toBe("512");
    expect(params.get("TIME")).toBe(
      `${LAYERS.ndvi.latest?.year}-${String(LAYERS.ndvi.latest?.month).padStart(2, "0")}-01`
    );
  });

  it("follows a shared layer and month", () => {
    const url = firstGlobeUrl("#layer=lst&t=2020-01", null);
    const params = new URL(url).searchParams;
    expect(params.get("LAYERS")).toBe(LAYERS.lst.wmsLayer);
    expect(params.get("TIME")).toBe("2020-01-01");
  });

  it("opens snow water on a winter or early spring month when no date is named", () => {
    const url = firstGlobeUrl("#layer=swe", null);
    expect(new URL(url).searchParams.get("TIME")).toBe("2025-03-01");
    const august = firstGlobeUrl("#layer=swe&t=2025-08", null);
    expect(new URL(august).searchParams.get("TIME")).toBe("2025-08-01");
  });

  it("opens snow cover on a winter month when no date is named", () => {
    const url = firstGlobeUrl("#layer=snow", null);
    expect(new URL(url).searchParams.get("TIME")).toBe("2026-11-01");
    const july = firstGlobeUrl("#layer=snow&t=2026-07", null);
    expect(new URL(july).searchParams.get("TIME")).toBe("2026-07-01");
  });

  it("opens smoke and dust on a summer month when no date is named", () => {
    const url = firstGlobeUrl("#layer=aerosol", null);
    expect(new URL(url).searchParams.get("TIME")).toBe("2026-08-01");
    const october = firstGlobeUrl("#layer=aerosol&t=2026-10", null);
    expect(new URL(october).searchParams.get("TIME")).toBe("2026-10-01");
  });

  it("asks surface water for the mid-month day, or the fallback day", () => {
    const june = firstGlobeUrl("#layer=water&t=2024-06", null);
    expect(new URL(june).searchParams.get("TIME")).toBe("2024-06-15");
    const january = firstGlobeUrl("#layer=water&t=2024-01", null);
    expect(new URL(january).searchParams.get("TIME")).toBe("2024-01-14");
  });

  it("omits TIME for a static layer such as terrain", () => {
    const url = firstGlobeUrl("#layer=terrain", null);
    const params = new URL(url).searchParams;
    expect(params.get("LAYERS")).toBe(LAYERS.terrain.wmsLayer);
    expect(params.get("TIME")).toBeNull();
  });

  it("uses the stored session when the hash does not name a layer", () => {
    const url = firstGlobeUrl(
      "",
      JSON.stringify({ layer: "snow", month: { year: 2019, month: 2 } })
    );
    const params = new URL(url).searchParams;
    expect(params.get("LAYERS")).toBe(LAYERS.snow.wmsLayer);
    expect(params.get("TIME")).toBe("2019-02-01");
  });

  it("lets the hash beat the stored session", () => {
    const url = firstGlobeUrl(
      "#layer=ndvi&t=2021-06",
      JSON.stringify({ layer: "snow", month: { year: 2019, month: 2 } })
    );
    expect(new URL(url).searchParams.get("LAYERS")).toBe(LAYERS.ndvi.wmsLayer);
    expect(new URL(url).searchParams.get("TIME")).toBe("2021-06-01");
  });
});

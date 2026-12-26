import { describe, expect, it } from "vitest";
import { myPlacesBadgeText, renderMyPlacesDrawer } from "./myPlacesMarkup";
import type { SavedSpot } from "./savedSpots";

const hawaii: SavedSpot = {
  id: "spot-hawaii",
  label: "Hawaii",
  savedAt: new Date(2026, 11, 18).getTime(),
  lat: 20.8,
  lon: -156.33,
  alt: 1.8,
  todayEarth: true,
};

const greenery: SavedSpot = {
  id: "spot-green",
  label: "Home garden",
  savedAt: new Date(2026, 10, 2).getTime(),
  lat: 40.7,
  lon: -74,
  alt: 0.4,
  layer: "ndvi",
};

describe("My Places drawer rendering", () => {
  it("shows a warm empty state with three starter suggestions", () => {
    const html = renderMyPlacesDrawer({ spots: [] });
    expect(html).toContain("My Places");
    expect(html).toContain("No saved spots yet");
    expect(html).toContain("Save where you're looking now");
    expect(html).toContain("Tokyo, Japan");
    expect(html).toContain("Hawaii");
    expect(html).toContain('data-starter="now"');
    expect(html).toContain('data-starter="tokyo"');
    expect(html).toContain('data-starter="hawaii"');
    expect(html).toContain("Save this view");
  });

  it("lists saved spots with a friendly name, layer tag, and date", () => {
    const html = renderMyPlacesDrawer({ spots: [hawaii, greenery] });
    expect(html).toContain("Hawaii");
    expect(html).toContain("Today's Earth");
    expect(html).toContain("Home garden");
    expect(html).toContain("Greenery");
    expect(html).toContain("Dec 18, 2026");
    expect(html).toContain("Nov 2, 2026");
    expect(html).toContain("Rename");
    expect(html).toContain("Copy link");
    expect(html).toContain("Delete");
    expect(html).toContain("2 saved spots");
  });

  it("flashes Shared on the copy button after a phone share", () => {
    const html = renderMyPlacesDrawer({
      spots: [hawaii],
      sharedId: hawaii.id,
    });
    expect(html).toContain("Shared");
    expect(html).not.toContain("Copy link");
  });

  it("escapes a renamed label so markup cannot leak into the drawer", () => {
    const html = renderMyPlacesDrawer({
      spots: [{ ...hawaii, label: `<img src=x onerror=alert(1)>` }],
    });
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img src=x");
  });

  it("shows a rename field for the spot being edited", () => {
    const html = renderMyPlacesDrawer({
      spots: [hawaii],
      renamingId: hawaii.id,
    });
    expect(html).toContain("data-rename-input");
    expect(html).toContain("Save name");
  });

  it("formats the badge count for the My Places button", () => {
    expect(myPlacesBadgeText(0)).toBe("");
    expect(myPlacesBadgeText(3)).toBe("3");
    expect(myPlacesBadgeText(12)).toBe("9+");
  });
});

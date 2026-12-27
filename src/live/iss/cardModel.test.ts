import { describe, expect, it } from "vitest";
import { astronautCardMarkup, astronautCardModel } from "./cardModel";

describe("Space Station live card", () => {
  it("builds plain readouts and the four actions", () => {
    const model = astronautCardModel({
      where: "Flying over the Pacific Ocean",
      speedKmh: 27600,
      altKm: 420,
      daylight: true,
      following: true,
      live: true,
    });
    expect(model.title).toBe("Space Station live");
    expect(model.where).toBe("Flying over the Pacific Ocean");
    expect(model.speed).toBe("27,600 km/h (17,150 mph)");
    expect(model.altitude).toBe("420 km (261 mi) high");
    expect(model.light).toBe("Daylight");
    expect(model.followLabel).toBe("Following");
    expect(model.followPressed).toBe(true);
    expect(model.snapLabel).toBe("Snap to station");
    expect(model.shareLabel).toBe("Share this view");
    expect(model.closeLabel).toBe("Close");
    expect(model.orbitNote).toBe("Circles Earth every 93 minutes");
    expect(model.statusNote).toBe("");
    expect(model.showRetry).toBe(false);
  });

  it("renders the card markup with follow, snap, share, and close", () => {
    const html = astronautCardMarkup(
      astronautCardModel({
        where: "Near Tokyo, Japan",
        speedKmh: 27600,
        altKm: 420,
        daylight: false,
        following: false,
        live: false,
      })
    );
    expect(html).toContain("Space Station live");
    expect(html).toContain("Near Tokyo, Japan");
    expect(html).toContain("Earth's shadow (night)");
    expect(html).toContain("Follow station");
    expect(html).toContain("Snap to station");
    expect(html).toContain("Share this view");
    expect(html).toContain("Close");
    expect(html).toContain("Try again");
    expect(html).toContain("usual path");
    expect(html).toContain("Circles Earth every 93 minutes");
    expect(html).not.toContain("NORAD");
    expect(html).not.toMatch(/\u2014/);
  });
});

import { describe, expect, it } from "vitest";
import { astronautCardMarkup, astronautCardModel } from "./cardModel";

describe("Astronaut View card", () => {
  it("builds plain readouts and the three actions", () => {
    const model = astronautCardModel({
      where: "Flying over the South Pacific",
      speedKmh: 27600,
      altKm: 408,
      daylight: true,
      following: true,
      live: true,
    });
    expect(model.title).toBe("Astronaut View");
    expect(model.where).toBe("Flying over the South Pacific");
    expect(model.speed).toContain("mph");
    expect(model.altitude).toContain("miles");
    expect(model.light).toBe("In daylight");
    expect(model.followLabel).toBe("Following");
    expect(model.followPressed).toBe(true);
    expect(model.snapLabel).toBe("Snap to ISS");
    expect(model.closeLabel).toBe("Close");
    expect(model.note).toBe("");
  });

  it("renders the card markup with follow, snap, and close", () => {
    const html = astronautCardMarkup(
      astronautCardModel({
        where: "Near Tokyo, Japan",
        speedKmh: 27600,
        altKm: 408,
        daylight: false,
        following: false,
        live: false,
      })
    );
    expect(html).toContain("Astronaut View");
    expect(html).toContain("Near Tokyo, Japan");
    expect(html).toContain("In Earth's night shadow");
    expect(html).toContain("Follow station");
    expect(html).toContain("Snap to ISS");
    expect(html).toContain("Close");
    expect(html).toContain("usual path");
    expect(html).not.toContain("NORAD");
    expect(html).not.toMatch(/\u2014/);
  });
});

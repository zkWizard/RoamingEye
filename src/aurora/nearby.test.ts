import { describe, expect, it } from "vitest";
import { nearbyPlaceFromView } from "./nearby";

describe("nearby place", () => {
  it("skips the whole Earth view", () => {
    expect(
      nearbyPlaceFromView({
        lat: 18,
        lon: 12,
        distance: 3.2,
        placeName: "Mali",
      })
    ).toBeNull();
  });

  it("names the place the visitor was looking at", () => {
    expect(
      nearbyPlaceFromView({
        lat: 69.65,
        lon: 18.96,
        distance: 1.7,
        placeName: "Tromso",
      })
    ).toEqual({ lat: 69.65, lon: 18.96, name: "Tromso" });
  });

  it("skips a close view with no place name", () => {
    expect(
      nearbyPlaceFromView({
        lat: 20,
        lon: -40,
        distance: 1.6,
        placeName: "Open ocean",
      })
    ).toBeNull();
  });

  it("uses the searched place coordinates for the nearby chance", () => {
    expect(
      nearbyPlaceFromView({
        lat: 69.52,
        lon: 22.75,
        distance: 1.03,
        placeName: "Tromsø",
        placeLat: 69.65,
        placeLon: 18.96,
      })
    ).toEqual({ lat: 69.65, lon: 18.96, name: "Tromsø" });
  });

  it("names a viewing spot when the place lookup is still empty", () => {
    expect(
      nearbyPlaceFromView({
        lat: 69.65,
        lon: 18.96,
        distance: 1.7,
        placeName: null,
      })
    ).toEqual({ lat: 69.65, lon: 18.96, name: "Tromso" });
  });
});

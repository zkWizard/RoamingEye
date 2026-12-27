import { describe, expect, it } from "vitest";
import {
  activeCardForDock,
  activeViewCardId,
  activeViewCardLayer,
  dockPhotoCoversLayer,
} from "./Toolbar";

describe("active picture card", () => {
  it("highlights the layer that is actually on the globe", () => {
    expect(activeViewCardLayer("ndvi", false)).toBe("ndvi");
    expect(activeViewCardLayer("aerosol", false)).toBe("aerosol");
    expect(activeViewCardId("ndvi", false)).toBe("ndvi");
    expect(activeViewCardId("nightlights", false)).toBe("nightlights");
  });

  it("selects the Satellite photo card while a photo covers the colour", () => {
    expect(activeViewCardId("ndvi", true)).toBe("photo");
    expect(activeViewCardId("aerosol", true)).toBe("photo");
    expect(activeViewCardLayer("ndvi", true)).toBeNull();
    expect(activeViewCardLayer(undefined, false)).toBeNull();
    expect(activeViewCardId(undefined, false)).toBeNull();
  });

  it("clears Greenery when a city search puts Satellite photo on the dock", () => {
    const dock = {
      todayEarth: false,
      photoBase: false,
      satelliteLabel: true,
    };
    expect(dockPhotoCoversLayer(dock)).toBe(true);
    expect(activeCardForDock("ndvi", dock)).toBe("photo");
    expect(activeViewCardLayer("ndvi", true)).toBeNull();
  });

  it("follows a programmatic layer change onto that card", () => {
    const dock = {
      todayEarth: false,
      photoBase: false,
      satelliteLabel: false,
    };
    expect(activeCardForDock("aerosol", dock)).toBe("aerosol");
    expect(activeCardForDock("ndvi", dock)).toBe("ndvi");
    expect(activeCardForDock("ndvi", { ...dock, todayEarth: true })).toBe(
      "photo"
    );
    expect(activeCardForDock("ndvi", { ...dock, photoBase: true })).toBe(
      "photo"
    );
  });
});

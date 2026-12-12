import { describe, expect, it } from "vitest";
import {
  activeCardForDock,
  activeViewCardLayer,
  dockPhotoCoversLayer,
} from "./Toolbar";

describe("active picture card", () => {
  it("highlights the layer that is actually on the globe", () => {
    expect(activeViewCardLayer("ndvi", false)).toBe("ndvi");
    expect(activeViewCardLayer("aerosol", false)).toBe("aerosol");
  });

  it("selects no card while Today's Earth or a satellite photo covers the colour", () => {
    expect(activeViewCardLayer("ndvi", true)).toBeNull();
    expect(activeViewCardLayer("aerosol", true)).toBeNull();
    expect(activeViewCardLayer(undefined, false)).toBeNull();
  });

  it("clears Greenery when a city search puts Satellite photo on the dock", () => {
    const dock = {
      todayEarth: false,
      photoBase: false,
      satelliteLabel: true,
    };
    expect(dockPhotoCoversLayer(dock)).toBe(true);
    expect(activeCardForDock("ndvi", dock)).toBeNull();
  });

  it("follows a programmatic layer change onto that card", () => {
    const dock = {
      todayEarth: false,
      photoBase: false,
      satelliteLabel: false,
    };
    expect(activeCardForDock("aerosol", dock)).toBe("aerosol");
    expect(activeCardForDock("ndvi", dock)).toBe("ndvi");
    expect(activeCardForDock("ndvi", { ...dock, todayEarth: true })).toBeNull();
    expect(activeCardForDock("ndvi", { ...dock, photoBase: true })).toBeNull();
  });
});

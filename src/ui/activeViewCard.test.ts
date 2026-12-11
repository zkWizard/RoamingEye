import { describe, expect, it } from "vitest";
import { activeViewCardLayer } from "./Toolbar";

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
});

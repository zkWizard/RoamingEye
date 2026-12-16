import { describe, expect, it } from "vitest";
import { createBuildingMaterial } from "./buildingMaterial";

describe("building material", () => {
  it("projects the satellite picture onto roofs", () => {
    const material = createBuildingMaterial();
    expect(material.fragmentShader).toContain("uRoofMap");
    expect(material.fragmentShader).toContain("uRoofBox");
    expect(material.fragmentShader).toContain("uHasRoofMap");
    expect(material.uniforms.uHasRoofMap.value).toBe(0);
    expect(material.uniforms.uRoofMap.value).toBeTruthy();
    material.dispose();
  });
});

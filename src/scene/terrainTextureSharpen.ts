import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Material,
  Mesh,
  Object3D,
  type Texture,
} from "three";

/** Building meshes share the terrain group and must keep their own material. */
export function isOsmBuilding(obj: Object3D): boolean {
  let cur: Object3D | null = obj;
  while (cur) {
    if (cur.name === "osm-buildings") return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Anisotropic filtering on streamed terrain tiles. Oblique views stretch
 * texels along the view axis; max anisotropy keeps the satellite base sharp.
 */

export function sharpenTerrainMaterial(
  material: Material | Material[],
  maxAnisotropy: number
): void {
  if (Array.isArray(material)) {
    for (const entry of material) sharpenTerrainMaterial(entry, maxAnisotropy);
    return;
  }
  const maps = material as {
    map?: Texture | null;
    bumpMap?: Texture | null;
    displacementMap?: Texture | null;
    emissiveMap?: Texture | null;
  };
  touchTexture(maps.map, maxAnisotropy);
  touchTexture(maps.bumpMap, maxAnisotropy);
  touchTexture(maps.displacementMap, maxAnisotropy);
  touchTexture(maps.emissiveMap, maxAnisotropy);
}

export function sharpenTerrainObject(
  root: Object3D,
  maxAnisotropy: number
): void {
  root.traverse((child) => {
    if (!(child instanceof Mesh) || isOsmBuilding(child)) return;
    sharpenTerrainMaterial(child.material, maxAnisotropy);
  });
}

function touchTexture(
  texture: Texture | null | undefined,
  maxAnisotropy: number
): void {
  if (!texture) return;
  const aniso = Math.max(1, maxAnisotropy);
  if (texture.anisotropy >= aniso) return;
  texture.anisotropy = aniso;
  texture.magFilter = LinearFilter;
  // Anisotropic filtering needs a mip chain. Without it the tilted ground
  // picks the steep-axis derivative and the street streaks. A GPU that
  // cannot filter anisotropically stays on the base mip.
  if (aniso > 1) {
    texture.generateMipmaps = true;
    texture.minFilter = LinearMipmapLinearFilter;
  }
  texture.needsUpdate = true;
}

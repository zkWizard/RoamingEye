import type { Group } from "three";
import { TodayEarthDrape } from "./drape";

/**
 * Build the drape into the scene group. The chunk stays unloaded until
 * Today's Earth is turned on.
 */
export function mountTodayEarth(
  root: Group,
  maxAnisotropy: number
): TodayEarthDrape {
  const drape = new TodayEarthDrape(maxAnisotropy);
  root.add(drape.object);
  return drape;
}

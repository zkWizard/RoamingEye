/**
 * Snow water is a 25 km microwave grid. Linear filtering and mipmaps blend
 * those sparse cells into the photo underneath, and a whole-Earth view then
 * looks like a pale wash instead of a snow map.
 *
 * Surface water is a class map. Linear filtering would smear open water into
 * the keyed-out dry land, so those pixels stay hard.
 */
export function scienceUsesNearest(layerId: string | undefined): boolean {
  return layerId === "swe" || layerId === "water";
}

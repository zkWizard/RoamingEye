import { decodePlatePair, type PlateIdentity } from "./platePairs";
import { PLATE_EDGE_WORDS } from "./plateStyle";
import type { PlateBoundary } from "./plates";

function named(plate: PlateIdentity): string {
  return plate.name ?? plate.code;
}

/**
 * Hover text for one plate edge, in everyday words.
 * The scientific readout (codes, "subducts", the source label) stays on
 * the place panel. This is what the globe says under the pointer.
 */
export function plainPlateBoundaryLabel(name: string | null): string {
  if (!name) return PLATE_EDGE_WORDS;
  const decoded = decodePlatePair(name);
  if (!decoded) return PLATE_EDGE_WORDS;
  const { subducting, overriding } = decoded.subduction;
  if (subducting && overriding) {
    return `Where the ${named(subducting)} plate goes under the ${named(overriding)} plate`;
  }
  const [first, second] = decoded.plates;
  return `Where the ${named(first)} plate meets the ${named(second)} plate`;
}

/** The boundary that owns a rendered segment, or nothing if the index is stale. */
export function plainPlateSegmentLabel(
  boundaries: readonly PlateBoundary[],
  segmentBoundaries: readonly number[],
  segmentIndex: number
): string | undefined {
  if (!Number.isInteger(segmentIndex) || segmentIndex < 0) return undefined;
  if (segmentIndex >= segmentBoundaries.length) return undefined;
  const boundary = boundaries[segmentBoundaries[segmentIndex]];
  return boundary === undefined
    ? undefined
    : plainPlateBoundaryLabel(boundary.name);
}

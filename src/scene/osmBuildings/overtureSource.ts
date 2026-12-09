/**
 * Overture buildings, as PMTiles on a public host.
 *
 * The catalogue names the current monthly release. A release is deleted
 * after about 60 days, so the version is not pinned in the URL. One known
 * release is the backup when the catalogue does not answer. OpenFreeMap is
 * the backup when neither archive can be read.
 *
 * Licence is ODbL for the theme. Esri Community Maps, Google Open
 * Buildings, and some regional sets are CC BY 4.0. Microsoft footprints
 * are ODbL. The footer and the data-sources page carry the credit.
 */

import { PmArchive } from "./pmtiles";

const CATALOG = "https://stac.overturemaps.org/catalog.json";
const TILES = "https://tiles.overturemaps.org";
/** Last release checked while this was written. Used only if the catalogue fails. */
const PINNED_RELEASE = "2026-11-18.0";
const RELEASE = /^\d{4}-\d{2}-\d{2}\.\d+$/;

export function buildingsArchiveUrl(release: string): string | null {
  if (!RELEASE.test(release)) return null;
  return `${TILES}/${release}/buildings.pmtiles`;
}

async function catalogueRelease(): Promise<string | null> {
  const res = await fetch(CATALOG, { cache: "force-cache" });
  if (!res.ok) return null;
  const json = (await res.json()) as { latest?: unknown };
  return typeof json.latest === "string" ? json.latest : null;
}

/** Open the current buildings archive, or null when it cannot be read. */
export async function openBuildingArchive(): Promise<PmArchive | null> {
  const versions: string[] = [];
  try {
    const latest = await catalogueRelease();
    if (latest) versions.push(latest);
  } catch {
    /* the pinned release is the next try */
  }
  if (!versions.includes(PINNED_RELEASE)) versions.push(PINNED_RELEASE);
  for (const version of versions) {
    const url = buildingsArchiveUrl(version);
    if (!url) continue;
    try {
      const archive = new PmArchive(url);
      await archive.ready();
      return archive;
    } catch {
      /* try the next release */
    }
  }
  return null;
}

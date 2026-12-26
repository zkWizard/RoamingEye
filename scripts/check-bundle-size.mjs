/**
 * Post-build bundle-size budget (issue #78). Fails the build when a JS chunk
 * outgrows its gzip budget, so bundle growth is a deliberate decision (bump
 * the numbers here in the same PR that justifies them), never an accident.
 *
 * Budgets vs. current (2026-12-26): app 43.1 kB, three 145.8 kB,
 * terrain 38.5 kB, buildings 19.3 kB gzipped.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

export const BUDGETS_KB = {
  // App code, everything that isn't the vendor or terrain chunk.
  // Measured 43.1 kB gzip for the entry on 2026-12-26.
  // The cap is that size plus room to land a small change, and it does not
  // go below 50.
  app: 50,
  // three.js vendor chunk. Measured 145.8 kB gzip on 2026-12-26 after
  // named imports, with GLTFLoader moved to the lazy tiles-extras chunk.
  // The cap is that size plus a little room, rounded up to a whole number.
  three: 148,
  // 3d-tiles-renderer, loaded on demand with the terrain globe.
  // Measured 38.5 kB gzip on 2026-12-26 after 0.5.5; the headroom is for a
  // patch, not a feature.
  terrain: 40,
  // Lazy OSM building extrusions (OpenFreeMap vector tiles).
  // Measured 19.3 kB gzip on 2026-12-26.
  buildings: 28,
};

export function budgetForChunk(file) {
  if (file.startsWith("three-")) return BUDGETS_KB.three;
  if (file.startsWith("terrain-")) return BUDGETS_KB.terrain;
  if (file.startsWith("buildings-")) return BUDGETS_KB.buildings;
  return BUDGETS_KB.app;
}

export function gzipKilobytes(bytes) {
  return gzipSync(bytes).length / 1024;
}

export function formatHeadroom(gzKb, budgetKb) {
  const headroomKb = budgetKb - gzKb;
  if (headroomKb >= 0) return `${headroomKb.toFixed(2)} kB left`;
  return `${(-headroomKb).toFixed(2)} kB over`;
}

export function formatChunkLine(file, gzKb, budgetKb) {
  const ok = gzKb <= budgetKb;
  return `${ok ? "ok " : "FAIL"} ${file}: ${gzKb.toFixed(1)} kB gzip (budget ${budgetKb} kB, ${formatHeadroom(gzKb, budgetKb)})`;
}

export function checkBundleSize({
  assetsDir = join(process.cwd(), "dist", "assets"),
  log = console.log,
  error = console.error,
} = {}) {
  const chunks = readdirSync(assetsDir).filter((f) => f.endsWith(".js"));
  if (chunks.length === 0) {
    error("check-bundle-size: no JS chunks in dist/assets. Build first.");
    return 1;
  }

  // One three.js copy. Named imports from "three" and the vendor chunk share
  // a single module graph. A second copy (a deep import of three.module.js,
  // or the sources and the build both ending up in the graph) breaks
  // `instanceof` across chunks. The engine stamp is written once per
  // WebGLRenderer constructor.
  const engineStamp = /three\.js r\d+/g;
  const threeChunks = chunks.filter((file) => file.startsWith("three-"));
  const stampHits = [];
  for (const file of chunks) {
    const text = readFileSync(join(assetsDir, file), "utf8");
    const found = text.match(engineStamp);
    if (found) stampHits.push({ file, count: found.length });
  }
  const stampCount = stampHits.reduce((sum, hit) => sum + hit.count, 0);
  if (threeChunks.length !== 1 || stampCount !== 1) {
    error(
      `check-bundle-size: expected one three chunk and one three.js engine stamp, found ${threeChunks.length} chunk(s) and ${stampCount} stamp(s) (${stampHits
        .map((hit) => `${hit.file} x${hit.count}`)
        .join(", ")})`
    );
    return 1;
  }

  let failed = false;
  let totalKb = 0;
  for (const file of chunks) {
    const gzKb = gzipKilobytes(readFileSync(join(assetsDir, file)));
    totalKb += gzKb;
    const budgetKb = budgetForChunk(file);
    const ok = gzKb <= budgetKb;
    if (!ok) failed = true;
    log(formatChunkLine(file, gzKb, budgetKb));
  }
  log(`     total JS: ${totalKb.toFixed(1)} kB gzip`);

  if (failed) {
    error(
      "check-bundle-size: budget exceeded. Split or trim the code, or raise the budget deliberately in scripts/check-bundle-size.mjs"
    );
    return 1;
  }
  return 0;
}

const invoked =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invoked) {
  process.exit(checkBundleSize());
}

// Copy hashed files from the previous gh-pages tree into a new build.
//
// Every publish force-pushes a fresh gh-pages commit, so a visitor who already
// has the site open would 404 the lazy chunks that build referenced (Near
// here, place insights, export, and the rest). Hashed names do not collide.
// This copies the previous assets/ files the new build does not already have,
// and drops carried files whose first-seen time is older than 7 days.
//
// The clock lives in assets/.asset-manifest.json on gh-pages. The first
// publish has no manifest: carried files are kept and the clock starts now.
// index.html, the service worker, the web manifest, and every other unhashed
// file are left untouched, so they always come from the new build.
//
// Usage (from the repo root, after `npm run build`):
//   node scripts/retain-pages-assets.mjs --dist dist
//   node scripts/retain-pages-assets.mjs --previous <gh-pages-tree> --dist dist
//
// With no --previous, the script reads origin/gh-pages. A missing branch is
// the first publish and is not an error. A failed read is: publishing anyway
// would wipe the chunks open tabs still need.

import { execFileSync, execSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

export const MANIFEST_NAME = ".asset-manifest.json";
export const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

// Vite's content hash is 8 characters from [A-Za-z0-9_-], appended as
// name-<hash>.ext. The hash itself may contain a hyphen or an underscore
// (cities-DQtPS6O-.js, boot-u8x2niU_.js), so a "last hyphen segment" check
// drops real chunks. Match a hyphen plus 8 or more of those characters
// sitting just before the extension.
const HASHED_ASSET = /-[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9]+)+$/;

// These stay with the new build even when a plugin gives them a hash.
// A carried service worker would keep controlling pages after the HTML moved on.
const ALWAYS_FRESH = [
  /^index\.html$/i,
  /^manifest\.json$/i,
  /^manifest\.webmanifest$/i,
  /^sw(?:-[A-Za-z0-9_-]+)?\.js$/i,
  /^service-worker(?:-[A-Za-z0-9_-]+)?\.js$/i,
  /^registerSW(?:-[A-Za-z0-9_-]+)?\.js$/i,
  /^workbox-[A-Za-z0-9._-]+\.js$/i,
];

/** True for a Vite hashed file path relative to assets/. */
export function isHashedAsset(relPath) {
  if (typeof relPath !== "string" || relPath.length === 0) return false;
  if (relPath.startsWith("/") || relPath.includes("\\")) return false;
  const parts = relPath.split("/");
  if (parts.some((part) => part === "" || part === "." || part === "..")) {
    return false;
  }
  const base = parts[parts.length - 1];
  if (base === MANIFEST_NAME) return false;
  if (ALWAYS_FRESH.some((pattern) => pattern.test(base))) return false;
  return HASHED_ASSET.test(base);
}

/**
 * Read a manifest. Null means missing structure (absent file, or JSON that
 * is not an object). A present manifest with nothing usable is {}.
 * @param {string} text
 * @returns {Record<string, string> | null}
 */
export function parseManifest(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }
  /** @type {Record<string, string>} */
  const files = {};
  for (const [key, value] of Object.entries(data)) {
    if (!isHashedAsset(key) || typeof value !== "string") continue;
    const seen = Date.parse(value);
    if (!Number.isFinite(seen)) continue;
    files[key] = new Date(seen).toISOString();
  }
  return files;
}

/**
 * Decide which previous hashed files to carry and the manifest to commit.
 * Files in `next` are never copied. Carried files older than the retention
 * window are pruned. A null manifest, or a file the manifest does not
 * mention, counts as first seen now.
 * @param {{
 *   previous: string[],
 *   next: string[],
 *   manifest: Record<string, string> | null,
 *   now: number,
 *   retentionMs?: number,
 * }} input
 */
export function planAssetRetention(input) {
  const retentionMs = input.retentionMs ?? RETENTION_MS;
  const known = input.manifest ?? {};
  const nowIso = new Date(input.now).toISOString();
  const nextHashed = new Set(input.next.filter(isHashedAsset));
  /** @type {Record<string, string>} */
  const manifest = {};
  for (const file of nextHashed) {
    manifest[file] = stampOf(known[file], nowIso);
  }
  /** @type {string[]} */
  const copy = [];
  /** @type {string[]} */
  const pruned = [];
  for (const file of input.previous) {
    if (!isHashedAsset(file) || nextHashed.has(file) || file in manifest) {
      continue;
    }
    const seen = Date.parse(known[file] ?? "");
    if (Number.isFinite(seen) && input.now - seen > retentionMs) {
      pruned.push(file);
      continue;
    }
    copy.push(file);
    manifest[file] = Number.isFinite(seen)
      ? new Date(seen).toISOString()
      : nowIso;
  }
  copy.sort();
  pruned.sort();
  return { copy, pruned, manifest };
}

/**
 * Copy the plan into distRoot and write assets/.asset-manifest.json.
 * @param {{ previousRoot: string, distRoot: string, now?: number }} input
 */
export function retainPagesAssets(input) {
  const now = input.now ?? Date.now();
  const distRoot = input.distRoot;
  if (!existsSync(distRoot) || !statSync(distRoot).isDirectory()) {
    throw new Error(
      `retain-pages-assets: dist directory not found: ${distRoot}`
    );
  }
  const previousAssets = join(input.previousRoot, "assets");
  const distAssets = join(distRoot, "assets");
  const previousFiles = listFiles(previousAssets);
  const nextFiles = listFiles(distAssets);
  const manifestPath = join(previousAssets, MANIFEST_NAME);
  let manifest = null;
  /** @type {string[]} */
  const warnings = [];
  if (existsSync(manifestPath)) {
    manifest = parseManifest(readFileSync(manifestPath, "utf8"));
    if (manifest === null) {
      warnings.push(
        "retain-pages-assets: previous asset manifest could not be read. Carried files start a new 7 day clock."
      );
    }
  }
  const plan = planAssetRetention({
    previous: previousFiles,
    next: nextFiles,
    manifest,
    now,
  });
  let copied = 0;
  for (const rel of plan.copy) {
    const from = abs(previousAssets, rel);
    const to = abs(distAssets, rel);
    if (existsSync(to)) continue;
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
    copied += 1;
  }
  mkdirSync(distAssets, { recursive: true });
  writeFileSync(join(distAssets, MANIFEST_NAME), formatManifest(plan.manifest));
  const current = nextFiles.filter(isHashedAsset).length;
  let note = "";
  if (!existsSync(previousAssets)) {
    note = " No previous assets to carry.";
  } else if (manifest === null) {
    note = " No usable manifest, so carried files start a 7 day clock now.";
  }
  const summary = `retain-pages-assets: ${current} from this build, ${copied} carried, ${plan.pruned.length} pruned.${note}`;
  return {
    current,
    copied,
    pruned: plan.pruned,
    manifest: plan.manifest,
    warnings,
    summary,
  };
}

/** @param {Record<string, string>} files */
export function formatManifest(files) {
  /** @type {Record<string, string>} */
  const sorted = {};
  for (const key of Object.keys(files).sort((a, b) => a.localeCompare(b))) {
    sorted[key] = files[key];
  }
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

/**
 * @param {string | undefined} stamp
 * @param {string} nowIso
 */
function stampOf(stamp, nowIso) {
  const seen = Date.parse(stamp ?? "");
  return Number.isFinite(seen) ? new Date(seen).toISOString() : nowIso;
}

/** @param {string} dir */
function listFiles(dir) {
  if (!existsSync(dir)) return [];
  /** @type {string[]} */
  const out = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const absPath = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(absPath);
      } else if (entry.isFile()) {
        out.push(relative(dir, absPath).split(sep).join("/"));
      }
    }
  };
  walk(dir);
  return out;
}

/** @param {string} root @param {string} rel */
function abs(root, rel) {
  return join(root, ...rel.split("/"));
}

function shQuote(value) {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function git(args, inherit) {
  return execFileSync("git", args, {
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    stdio: inherit ? "inherit" : ["ignore", "pipe", "pipe"],
    encoding: "utf8",
  });
}

/** Download origin/gh-pages. An empty dir means the branch does not exist yet. */
function stagePreviousPublish() {
  const dest = mkdtempSync(join(tmpdir(), "gh-pages-prev-"));
  let status = 0;
  try {
    git(["ls-remote", "--exit-code", "--heads", "origin", "gh-pages"], false);
  } catch (err) {
    status = typeof err.status === "number" ? err.status : 1;
    if (status !== 2) {
      rmSync(dest, { recursive: true, force: true });
      const detail =
        (err.stderr && String(err.stderr).trim()) || err.message || "";
      throw new Error(
        `Could not read the gh-pages branch (git ls-remote exited ${status}). ${detail}`,
        { cause: err }
      );
    }
  }
  if (status === 2) return dest;
  try {
    git(["fetch", "--depth=1", "origin", "gh-pages"], true);
    execSync(`git archive FETCH_HEAD | tar -x -C ${shQuote(dest)}`, {
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      stdio: "inherit",
      shell: "/bin/bash",
    });
  } catch (err) {
    rmSync(dest, { recursive: true, force: true });
    throw err;
  }
  return dest;
}

function parseArgs(argv) {
  let dist = "dist";
  /** @type {string | null} */
  let previous = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dist" || arg === "--previous") {
      const value = argv[i + 1];
      if (!value || value.startsWith("--")) {
        throw new Error(`${arg} needs a path`);
      }
      i += 1;
      if (arg === "--dist") dist = value;
      else previous = value;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }
  return { dist, previous };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let previousRoot = args.previous;
  let cleanup = null;
  if (previousRoot === null) {
    previousRoot = stagePreviousPublish();
    cleanup = previousRoot;
  } else if (!existsSync(previousRoot)) {
    throw new Error(
      `retain-pages-assets: previous publish not found: ${previousRoot}`
    );
  }
  try {
    const result = retainPagesAssets({
      previousRoot,
      distRoot: resolve(args.dist),
    });
    for (const warning of result.warnings) console.warn(warning);
    console.log(result.summary);
  } finally {
    if (cleanup) rmSync(cleanup, { recursive: true, force: true });
  }
}

const invoked =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invoked) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}

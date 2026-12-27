/**
 * Write public/<slug>/index.html for each indexable story page.
 *
 * Usage: node scripts/write-story-pages.mjs
 *
 * The production build runs this before Vite copies public/ into dist/, so
 * GitHub Pages can serve each story at /<slug>/ with no backend.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { STORY_PAGES, renderStoryPage } from "./story-pages.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

for (const page of STORY_PAGES) {
  const file = join(root, page.slug, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, renderStoryPage(page));
  console.log(`wrote ${file}`);
}

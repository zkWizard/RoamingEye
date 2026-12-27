/**
 * Canonical URLs and the search copy for https://roamingeye.org.
 *
 * Story pages live in scripts/story-pages.mjs. Each one is a real file at
 * public/<slug>/index.html, and its sitemap path keeps the trailing slash
 * GitHub Pages serves for that directory.
 *
 * scripts/write-sitemap.mjs rewrites public/sitemap.xml from this list.
 * index.html and public/manifest.json repeat the title and description by
 * hand; scripts/seo.test.mjs fails if they drift.
 */
import { STORY_ORIGIN, STORY_PAGES, storyPagePath } from "./story-pages.mjs";

export const SITE_ORIGIN = STORY_ORIGIN;

export const SEO = {
  title: "RoamingEye: scrub decades of NASA data on a 3D globe",
  description:
    "Scrub decades of NASA satellite data on a 3D globe. Click anywhere to see that place's history. Free, and no account needed.",
  name: "RoamingEye",
  shortName: "RoamingEye",
  themeColor: "#05070d",
  backgroundColor: "#05070d",
};

const CHANGE_FREQ = new Set([
  "always",
  "hourly",
  "daily",
  "weekly",
  "monthly",
  "yearly",
  "never",
]);

/** @type {{ path: string, changefreq: string, priority: string }[]} */
export const INDEXABLE_PAGES = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  ...STORY_PAGES.map((page) => ({
    path: storyPagePath(page.slug),
    changefreq: "monthly",
    priority: "0.8",
  })),
];

function xmlEscape(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/**
 * @param {{ path: string, changefreq: string, priority: string }[]} pages
 * @returns {string}
 */
export function renderSitemap(pages) {
  if (!pages.length) throw new Error("Sitemap needs at least one page");
  const seen = new Set();
  const urls = pages.map((page) => {
    if (typeof page.path !== "string" || !page.path.startsWith("/")) {
      throw new Error(`Sitemap path must start with /: ${String(page.path)}`);
    }
    if (page.path.includes("//")) {
      throw new Error(`Sitemap path must not contain //: ${page.path}`);
    }
    if (/[?#\s]/.test(page.path)) {
      throw new Error(`Sitemap path must be a bare path: ${page.path}`);
    }
    if (!CHANGE_FREQ.has(page.changefreq)) {
      throw new Error(`Bad changefreq for ${page.path}: ${page.changefreq}`);
    }
    if (!/^(?:0\.[0-9]|1\.0)$/.test(page.priority)) {
      throw new Error(`Bad priority for ${page.path}: ${page.priority}`);
    }
    if (seen.has(page.path)) {
      throw new Error(`Duplicate sitemap path: ${page.path}`);
    }
    seen.add(page.path);
    const loc = xmlEscape(`${SITE_ORIGIN}${page.path}`);
    return `  <url>
    <loc>${loc}</loc>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}

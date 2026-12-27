/**
 * After `vite build`, confirm the search files landed at the root of dist/.
 *
 * GitHub Pages serves dist/ at https://roamingeye.org/ (Vite base defaults to
 * "/"; see vite.config.ts and scripts/deploy.mjs). Crawlers request
 * /robots.txt and /sitemap.xml on that host, and the manifest link is
 * /manifest.json, so those files have to be dist/robots.txt and friends,
 * not nested under a subpath.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  INDEXABLE_PAGES,
  SEO,
  SITE_ORIGIN,
  renderSitemap,
} from "./site-index.mjs";
import {
  STORY_PAGES,
  storyImagePath,
  storyPagePath,
  storyPageUrl,
} from "./story-pages.mjs";

const dist = join(process.cwd(), "dist");
const base = process.env.DEPLOY_BASE || "/";
let failed = false;

function fail(message) {
  console.error(`check-seo-output: ${message}`);
  failed = true;
}

if (base !== "/") {
  fail(
    `DEPLOY_BASE is ${base}. This site is served at the domain root, so the build base must be /.`
  );
}

const required = [
  "robots.txt",
  "sitemap.xml",
  "manifest.json",
  "apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "favicon.svg",
  "index.html",
];

for (const rel of required) {
  if (!existsSync(join(dist, rel))) fail(`missing dist/${rel}`);
}

const robots = existsSync(join(dist, "robots.txt"))
  ? readFileSync(join(dist, "robots.txt"), "utf8")
  : "";
if (!robots.includes("Allow: /")) fail("dist/robots.txt does not allow all");
if (!robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)) {
  fail("dist/robots.txt does not point at the sitemap");
}

const sitemap = existsSync(join(dist, "sitemap.xml"))
  ? readFileSync(join(dist, "sitemap.xml"), "utf8")
  : "";
if (sitemap !== renderSitemap(INDEXABLE_PAGES)) {
  fail("dist/sitemap.xml does not match INDEXABLE_PAGES");
}

const html = existsSync(join(dist, "index.html"))
  ? readFileSync(join(dist, "index.html"), "utf8")
  : "";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasLink(rel, href) {
  const tag = /<link\b[^>]*>/g;
  const relRe = new RegExp(`\\brel=["']${escapeRegExp(rel)}["']`);
  const hrefRe = new RegExp(`\\bhref=["']${escapeRegExp(href)}["']`);
  return [...html.matchAll(tag)].some(
    (match) => relRe.test(match[0]) && hrefRe.test(match[0])
  );
}

if (!html.includes(`<title>${SEO.title}</title>`)) {
  fail("dist/index.html title does not match the search title");
}
if (!html.includes(SEO.description)) {
  fail("dist/index.html is missing the search description");
}
if (!hasLink("canonical", `${SITE_ORIGIN}/`)) {
  fail("dist/index.html is missing the canonical link");
}
if (!hasLink("manifest", "/manifest.json")) {
  fail("dist/index.html manifest link is not /manifest.json");
}
if (!hasLink("apple-touch-icon", "/apple-touch-icon.png")) {
  fail("dist/index.html is missing the apple touch icon");
}
if (!html.includes('type="application/ld+json"')) {
  fail("dist/index.html is missing JSON-LD");
}

if (existsSync(join(dist, "manifest.json"))) {
  const manifest = JSON.parse(
    readFileSync(join(dist, "manifest.json"), "utf8")
  );
  if (manifest.start_url !== "/" || manifest.display !== "standalone") {
    fail("dist/manifest.json start_url or display is wrong");
  }
  if (
    manifest.theme_color !== SEO.themeColor ||
    manifest.background_color !== SEO.backgroundColor
  ) {
    fail("dist/manifest.json colors do not match the site background");
  }
}

function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) {
    throw new Error("not a JPEG");
  }
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) break;
    const marker = buf[offset + 1];
    const size = buf.readUInt16BE(offset + 2);
    if (marker === 0xc0 || marker === 0xc2) {
      return {
        height: buf.readUInt16BE(offset + 5),
        width: buf.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + size;
  }
  throw new Error("JPEG has no size marker");
}

function metaContent(html, attr, value) {
  const re = new RegExp(`<meta\\b[^>]*\\b${attr}=["']${value}["'][^>]*>`, "g");
  const match = [...html.matchAll(re)][0];
  if (!match) return "";
  return match[0].match(/\bcontent="([^"]*)"/)?.[1] ?? "";
}

for (const page of STORY_PAGES) {
  const htmlRel = `${page.slug}/index.html`;
  const htmlPath = join(dist, htmlRel);
  if (!existsSync(htmlPath)) {
    fail(`missing dist/${htmlRel}`);
    continue;
  }
  const storyHtml = readFileSync(htmlPath, "utf8");
  const canonical = storyPageUrl(page.slug);
  const imageUrl = `${SITE_ORIGIN}${storyImagePath(page.slug)}`;
  if (!storyHtml.includes(`<title>${page.title}</title>`)) {
    fail(`dist/${htmlRel} title does not match the story title`);
  }
  if (!storyHtml.includes(page.description)) {
    fail(`dist/${htmlRel} is missing the story description`);
  }
  if (!storyHtml.includes(`rel="canonical" href="${canonical}"`)) {
    fail(`dist/${htmlRel} is missing the canonical link`);
  }
  if (metaContent(storyHtml, "property", "og:url") !== canonical) {
    fail(`dist/${htmlRel} og:url is not ${canonical}`);
  }
  if (metaContent(storyHtml, "property", "og:image") !== imageUrl) {
    fail(`dist/${htmlRel} og:image is not ${imageUrl}`);
  }
  if (metaContent(storyHtml, "property", "og:image:width") !== "1200") {
    fail(`dist/${htmlRel} is missing og:image:width 1200`);
  }
  if (metaContent(storyHtml, "property", "og:image:height") !== "630") {
    fail(`dist/${htmlRel} is missing og:image:height 630`);
  }
  if (
    metaContent(storyHtml, "name", "twitter:card") !== "summary_large_image"
  ) {
    fail(`dist/${htmlRel} is missing twitter:card summary_large_image`);
  }
  if (!sitemap.includes(`<loc>${canonical}</loc>`)) {
    fail(`dist/sitemap.xml is missing ${canonical}`);
  }
  const imageRel = storyImagePath(page.slug).slice(1);
  const imagePath = join(dist, imageRel);
  if (!existsSync(imagePath)) {
    fail(`missing dist/${imageRel}`);
    continue;
  }
  try {
    const size = jpegSize(readFileSync(imagePath));
    if (size.width !== 1200 || size.height !== 630) {
      fail(`dist/${imageRel} is ${size.width}x${size.height}, not 1200x630`);
    }
  } catch (err) {
    fail(`dist/${imageRel} is not a 1200x630 JPEG (${String(err)})`);
  }
  if (
    !existsSync(join(dist, storyPagePath(page.slug).slice(1), "index.html"))
  ) {
    fail(`dist is missing the directory index for ${storyPagePath(page.slug)}`);
  }
}

if (failed) process.exit(1);
console.log(
  "ok  dist root serves robots.txt, sitemap.xml, manifest.json, and story pages (base /)"
);

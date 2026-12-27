/**
 * Indexable story pages for GitHub Pages.
 *
 * Each page is a real file at public/<slug>/index.html, so
 * https://roamingeye.org/<slug>/ returns 200 with no backend. The hash is one
 * src/lib/viewState.ts already restores: a story id, a place comparison
 * query, or a pinned Then vs Now month.
 *
 * scripts/write-story-pages.mjs writes the HTML. scripts/site-index.mjs lists
 * the same paths in the sitemap.
 */

export const STORY_ORIGIN = "https://roamingeye.org";

/** @type {{ slug: string, hash: string, title: string, description: string, heading: string, summary: string, imageAlt: string }[]} */
export const STORY_PAGES = [
  {
    slug: "houston-vs-austin-rainfall",
    hash: "q=Houston+vs+Austin+rainfall&t=2026-11",
    title: "Houston vs Austin rainfall on a 3D globe",
    description:
      "See Houston and Austin rainfall side by side on a free 3D globe. Open the map and compare how hard the rain fell over each city.",
    heading: "Houston vs Austin rainfall",
    summary:
      "See Houston and Austin rainfall side by side on a free 3D globe. The comparison opens with both cities on the rainfall map.",
    imageAlt:
      "A 3D globe showing rainfall over Texas, with Houston and Austin compared.",
  },
  {
    slug: "arctic-ice",
    hash: "story=arctic-ice",
    title: "Watch Arctic sea ice return on a 3D globe",
    description:
      "From the September low, snow and ice spread back across the Arctic Ocean through the winter. Watch that season on a free 3D globe.",
    heading: "Ice returns to the Arctic",
    summary:
      "From the September low, snow and ice spread back across the Arctic Ocean through the winter. Open the globe and watch that season play.",
    imageAlt:
      "A 3D globe showing snow and ice spreading back across the Arctic Ocean.",
  },
  {
    slug: "sahel-summer-rains",
    hash: "story=sahel-monsoon-2024",
    title: "Sahel summer rains on a 3D globe",
    description:
      "The Sahel is the dry land just south of the Sahara. Summer rain pushes a green band north, then the land fades when the rains end.",
    heading: "Rain greens the Sahel",
    summary:
      "The Sahel is the dry land just south of the Sahara. Summer rain pushes a green band north, then the land fades when the rains end.",
    imageAlt:
      "A 3D globe showing the green band of summer rain across the Sahel.",
  },
  {
    slug: "las-vegas-then-vs-now",
    hash: "layer=landcover&t=2024-01&lat=36.17&lon=-115.14&alt=0.38&pin=2001-01",
    title: "Las Vegas then and now on a 3D globe",
    description:
      "See Las Vegas grow into the Mojave Desert from 2001 to 2024. The globe opens a yearly land cover map with 2001 pinned beside 2024.",
    heading: "Las Vegas then and now",
    summary:
      "See Las Vegas grow into the Mojave Desert from 2001 to 2024. The globe opens on a yearly land cover map, with 2001 pinned beside 2024.",
    imageAlt: "A 3D globe comparing Las Vegas land cover in 2001 and 2024.",
  },
  {
    slug: "canada-smoke-2023",
    hash: "story=canada-smoke-2023",
    title: "Canada's 2023 smoke summer on a 3D globe",
    description:
      "2023 was Canada's worst year of wildfires. Watch the smoke grow through June, when the sky over New York turned orange, and stay into autumn.",
    heading: "Canada's smoke summer",
    summary:
      "2023 was Canada's worst year of wildfires. Watch the smoke grow through June, when the sky over New York turned orange, and stay into autumn.",
    imageAlt:
      "A 3D globe showing wildfire smoke spreading from Canada in 2023.",
  },
];

export function storyPagePath(slug) {
  return `/${slug}/`;
}

export function storyPageUrl(slug) {
  return `${STORY_ORIGIN}${storyPagePath(slug)}`;
}

export function storyImagePath(slug) {
  return `/og/${slug}.jpg`;
}

export function storyImageUrl(slug) {
  return `${STORY_ORIGIN}${storyImagePath(slug)}`;
}

export function storyGlobeHref(hash) {
  return `/#${hash}`;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * @param {{ slug: string, hash: string, title: string, description: string, heading: string, summary: string, imageAlt: string }} page
 * @returns {string}
 */
export function renderStoryPage(page) {
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const heading = escapeHtml(page.heading);
  const summary = escapeHtml(page.summary);
  const imageAlt = escapeHtml(page.imageAlt);
  const canonical = storyPageUrl(page.slug);
  const image = storyImageUrl(page.slug);
  const imagePath = storyImagePath(page.slug);
  const globe = storyGlobeHref(page.hash);
  const hashJson = JSON.stringify(page.hash);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="RoamingEye" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${imageAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
    <meta name="twitter:image:alt" content="${imageAlt}" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <style>
      :root {
        color-scheme: dark;
        --bg: #05070d;
        --ink: #f4f7fb;
        --muted: #b7c3d4;
        --accent: #7eb6ff;
        --card: #101622;
      }
      * {
        box-sizing: border-box;
      }
      body {
        margin: 0;
        min-height: 100vh;
        background: var(--bg);
        color: var(--ink);
        font-family:
          "Segoe UI",
          system-ui,
          sans-serif;
      }
      main {
        width: min(760px, calc(100% - 32px));
        margin: 0 auto;
        padding: 28px 0 48px;
      }
      .brand {
        margin: 0 0 18px;
        font-size: 15px;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--accent);
      }
      h1 {
        margin: 0 0 12px;
        font-size: clamp(28px, 5vw, 40px);
        line-height: 1.15;
      }
      .summary {
        margin: 0 0 20px;
        color: var(--muted);
        font-size: 18px;
        line-height: 1.45;
      }
      img {
        display: block;
        width: 100%;
        height: auto;
        border-radius: 12px;
        background: var(--card);
      }
      .cta {
        display: inline-block;
        margin-top: 22px;
        padding: 14px 18px;
        border-radius: 999px;
        background: var(--accent);
        color: #061018;
        font-weight: 650;
        text-decoration: none;
      }
      .cta:focus-visible {
        outline: 3px solid #fff;
        outline-offset: 3px;
      }
    </style>
  </head>
  <body>
    <main>
      <p class="brand">RoamingEye</p>
      <h1>${heading}</h1>
      <p class="summary">${summary}</p>
      <img
        src="${imagePath}"
        width="1200"
        height="630"
        alt="${imageAlt}"
      />
      <p>
        <a class="cta" href="${globe}">Open interactive 3D globe</a>
      </p>
    </main>
    <script>
      (function () {
        var hash = ${hashJson};
        try {
          var params = new URLSearchParams(location.search);
          if (params.get("preview") === "1") return;
          var ua = navigator.userAgent || "";
          if (
            /bot|crawl|spider|slurp|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|embedly|pinterest|redditbot|applebot|bingpreview|googlebot|bingbot|yandex|duckduckbot|whatsapp|telegrambot/i.test(
              ua
            )
          ) {
            return;
          }
          location.replace("/#" + hash);
        } catch (err) {
          location.replace("/#" + hash);
        }
      })();
    </script>
  </body>
</html>
`;
}

import type { LayerId, YearMonth } from "./timeline";

/**
 * Curated time-lapses: a layer, a place, a stretch of months, and a sentence
 * on what to watch for. They are the first thing a new visitor can do with
 * RoamingEye that shows what it is for, the Earth changing over time, without
 * first learning the controls.
 *
 * Every story here was chosen by looking at its frames in the app, not from
 * what should be visible in principle: a signal that is real but faint at
 * globe scale (El Niño in raw sea-surface temperature, for one) is left out
 * rather than asked for with words. The captions state what the record shows
 * and name the event; the numbers stay in the probe.
 *
 * Playback is the keyframed tour with the same id (lib/scenes.ts). The camera
 * eases along one spline through those shots. The month, the layer, and the
 * card's line change when the camera arrives on a shot. The camera here is
 * the place that tour settles on, and the months are the stretch it covers.
 */
export interface Story {
  /** Deep-link id: `#story=<id>`. */
  id: string;
  title: string;
  /** One or two sentences: what happened, and what to watch for. */
  blurb: string;
  layer: LayerId;
  from: YearMonth;
  to: YearMonth;
  /** Where to look: the same fields a shared link's camera carries. */
  camera: { lat: number; lon: number; alt: number };
  /**
   * Overlays to switch on. The aerosol field covers the whole globe, so the
   * smoke and dust stories draw borders: without coastlines nobody can tell
   * which continent the plume is over.
   */
  overlays?: string[];
  /**
   * Smoke stories lift thinner plumes. Dust, and every story that omits
   * this, stays on the plain Smoke and dust ramp.
   */
  haze?: "smoke";
}

export const STORIES: readonly Story[] = [
  {
    id: "canada-smoke-2023",
    title: "Canada's smoke summer",
    blurb:
      "2023 was Canada's worst year of wildfires. Watch the smoke grow through June, when the sky over New York turned orange, and stay into autumn.",
    layer: "aerosol",
    from: { year: 2023, month: 4 },
    to: { year: 2023, month: 9 },
    camera: { lat: 55, lon: -95, alt: 1.85 },
    overlays: ["borders"],
    haze: "smoke",
  },
  {
    id: "amazon-burning-season-2020",
    title: "The Amazon's burning season",
    blurb:
      "Each dry season, fires set to clear land fill the sky over South America with smoke. In 2020 the smoke is heaviest in September, when wetlands in Brazil burned.",
    layer: "aerosol",
    from: { year: 2020, month: 5 },
    to: { year: 2020, month: 12 },
    camera: { lat: -10, lon: -60, alt: 1.85 },
    overlays: ["borders"],
    haze: "smoke",
  },
  {
    id: "saharan-dust-2020",
    title: "Saharan dust crosses the Atlantic",
    blurb:
      "Every summer, wind carries Sahara dust west across the ocean. In June 2020 a huge cloud of dust reached the Caribbean and the United States.",
    layer: "aerosol",
    from: { year: 2020, month: 2 },
    to: { year: 2020, month: 10 },
    camera: { lat: 18, lon: -30, alt: 1.85 },
    overlays: ["borders"],
  },
  {
    id: "black-summer-2019",
    title: "Australia's Black Summer",
    blurb:
      "From late 2019, bushfires burned across the southeast of Australia. The smoke is heaviest in January 2020, then blows out over the Pacific.",
    layer: "aerosol",
    from: { year: 2019, month: 9 },
    to: { year: 2020, month: 4 },
    camera: { lat: -30, lon: 150, alt: 1.85 },
    overlays: ["borders"],
    haze: "smoke",
  },
  {
    id: "sahel-monsoon-2024",
    title: "Rain greens the Sahel",
    blurb:
      "The Sahel is the dry land just south of the Sahara. Summer rain pushes a green band north, then the land fades when the rains end.",
    layer: "ndvi",
    from: { year: 2024, month: 4 },
    to: { year: 2024, month: 11 },
    camera: { lat: 13, lon: 0, alt: 1.85 },
  },
  {
    id: "northern-snow-2023",
    title: "Snow sweeps the north",
    blurb:
      "Each autumn, snow spreads south across North America, Europe, and northern Asia, then pulls back by early summer. One full season, month by month.",
    layer: "snow",
    from: { year: 2023, month: 9 },
    to: { year: 2024, month: 6 },
    camera: { lat: 60, lon: 40, alt: 1.85 },
  },
  {
    id: "arctic-ice",
    title: "Ice returns to the Arctic",
    blurb:
      "From the September low, snow and ice spread back across the Arctic Ocean through the winter.",
    layer: "snow",
    from: { year: 2023, month: 9 },
    to: { year: 2024, month: 3 },
    camera: { lat: 78, lon: -40, alt: 1.85 },
  },
];

const BY_ID = new Map(STORIES.map((story) => [story.id, story]));

/** A story by deep-link id; anything else (untrusted input) is undefined. */
export function storyById(id: string): Story | undefined {
  return BY_ID.get(id);
}

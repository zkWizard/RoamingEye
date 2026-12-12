import type { LookId } from "../fx/looks";
import type { LayerId, YearMonth } from "./timeline";

/**
 * A cinematic tour: the same curated stories (lib/stories.ts), told as a
 * short flight instead of one jump and a time-lapse.
 *
 * Every stop looks straight along a north-up heading. A sideways heading
 * rolls the planet, so the region the story is about leaves the open part
 * of the window and the story card covers it.
 *
 * The tilt stays gentle and the camera stays high enough that the place
 * is a region in the middle of the view, not a thin band on the horizon.
 * Steeper than {@link TOUR_TILT_MAX}, or closer than {@link TOUR_ALT_MIN},
 * the camera sits far south of the place and the timeline covers it.
 *
 * Each keyframe is a shot. The tour is one spline through every shot, not a
 * straight jump between them. `caption.duration` is how long that shot stays
 * on screen: the camera spends it easing toward the next shot, and the last
 * shot holds. The card shows `caption.text` from the moment the camera
 * arrives. `layers`, `look`, and `time` are the imagery for the shot.
 * `caption.easing` names the old per-shot flight. The tour uses one ease for
 * the whole path so it does not stop on each shot. Nothing here is a new
 * data feed.
 */

export const SCENE_EASINGS = [
  "linear",
  "ease-in",
  "ease-out",
  "ease-in-out",
] as const;

export type SceneEasing = (typeof SCENE_EASINGS)[number];

export interface SceneCamera {
  lat: number;
  lon: number;
  /** Altitude above the globe, the same unit a story camera uses. */
  alt: number;
}

/** The line on screen for one shot, and how the camera flies into it. */
export interface SceneCaption {
  text: string;
  /** Seconds to fly from the previous shot into this one. */
  duration: number;
  easing: SceneEasing;
}

export interface SceneLayers {
  /** Imagery layer for this shot. */
  base: LayerId;
  /** Map lines to switch on. Ones already on stay on. */
  overlays?: readonly string[];
}

export interface SceneKeyframe {
  camera: SceneCamera;
  /** Degrees clockwise from north. */
  heading: number;
  /** Degrees up from straight down. */
  tilt: number;
  /** Colour treatment. Natural leaves the globe untouched. */
  look: LookId;
  layers: SceneLayers;
  /** Month this shot is about. The tour opens on the first one. */
  time: YearMonth;
  caption: SceneCaption;
}

export interface Scene {
  /** Same id as the story it plays (`#story=<id>`). */
  id: string;
  keyframes: readonly SceneKeyframe[];
}

const borders = ["borders"] as const;

/**
 * Steepest tilt that still reads as a place, in degrees up from straight
 * down. Past this the horizon eats the subject.
 */
export const TOUR_TILT_MAX = 24;

/**
 * Closest a stop sits, as altitude above the globe. Nearer than this, a
 * tilt fills the window with the ground south of the place.
 */
export const TOUR_ALT_MIN = 1.85;

export const SCENES: readonly Scene[] = [
  {
    id: "canada-smoke-2023",
    keyframes: [
      {
        camera: { lat: 50, lon: -96, alt: 2.15 },
        heading: 0,
        tilt: 16,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2023, month: 4 },
        caption: {
          text: "Spring over the northern forest, before the big fires.",
          duration: 4.2,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 54, lon: -90, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2023, month: 6 },
        caption: {
          text: "Smoke builds through June and spreads across the middle of the continent.",
          duration: 5,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 55, lon: -95, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2023, month: 8 },
        caption: {
          text: "Over central Canada, where the summer smoke is thickest.",
          duration: 4.8,
          easing: "ease-out",
        },
      },
      {
        camera: { lat: 44, lon: -78, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2023, month: 9 },
        caption: {
          text: "The smoke drifts east, far enough to turn the sky over New York orange.",
          duration: 5.2,
          easing: "linear",
        },
      },
    ],
  },
  {
    id: "amazon-burning-season-2020",
    keyframes: [
      {
        camera: { lat: -6, lon: -62, alt: 2.1 },
        heading: 0,
        tilt: 18,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 5 },
        caption: {
          text: "The dry season opens and the Amazon sky is still mostly clear.",
          duration: 4.2,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: -8, lon: -58, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 8 },
        caption: {
          text: "Fires set to clear land fill the forest with smoke.",
          duration: 5,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: -10, lon: -60, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 9 },
        caption: {
          text: "Over the Amazon, where the smoke is thickest in September.",
          duration: 4.8,
          easing: "ease-out",
        },
      },
      {
        camera: { lat: -16, lon: -57, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 12 },
        caption: {
          text: "Wetlands to the south burn, and the smoke thins as the rains return.",
          duration: 5,
          easing: "linear",
        },
      },
    ],
  },
  {
    id: "saharan-dust-2020",
    keyframes: [
      {
        camera: { lat: 24, lon: -8, alt: 1.9 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 2 },
        caption: {
          text: "Spring winds lift dust off the Sahara.",
          duration: 4.2,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 20, lon: -22, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 6 },
        caption: {
          text: "The dust streams west over the Atlantic.",
          duration: 5,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 18, lon: -30, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 7 },
        caption: {
          text: "Out over the ocean, on the path of the huge June 2020 dust cloud.",
          duration: 4.8,
          easing: "ease-out",
        },
      },
      {
        camera: { lat: 20, lon: -68, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 10 },
        caption: {
          text: "It reaches the Caribbean and the southern United States.",
          duration: 5.2,
          easing: "linear",
        },
      },
    ],
  },
  {
    id: "black-summer-2019",
    keyframes: [
      {
        camera: { lat: -33, lon: 147, alt: 1.95 },
        heading: 0,
        tilt: 20,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2019, month: 9 },
        caption: {
          text: "Late 2019, and the southeast of Australia is already dry.",
          duration: 4.2,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: -35, lon: 149, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2019, month: 12 },
        caption: {
          text: "Bushfires run along the mountains and the smoke thickens.",
          duration: 5,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: -30, lon: 150, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 1 },
        caption: {
          text: "Over the southeast of Australia, when the January smoke is thickest.",
          duration: 4.8,
          easing: "ease-out",
        },
      },
      {
        camera: { lat: -33, lon: 162, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "aerosol", overlays: borders },
        time: { year: 2020, month: 4 },
        caption: {
          text: "The smoke blows east and out over the Pacific.",
          duration: 5.2,
          easing: "linear",
        },
      },
    ],
  },
  {
    id: "sahel-monsoon-2024",
    keyframes: [
      {
        camera: { lat: 15, lon: 2, alt: 2.05 },
        heading: 0,
        tilt: 16,
        look: "natural",
        layers: { base: "ndvi" },
        time: { year: 2024, month: 4 },
        caption: {
          text: "South of the Sahara the land is brown, waiting for rain.",
          duration: 4.5,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 14, lon: 4, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "ndvi" },
        time: { year: 2024, month: 7 },
        caption: {
          text: "The summer rains arrive and a green band pushes north.",
          duration: 5,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 13, lon: 0, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "ndvi" },
        time: { year: 2024, month: 9 },
        caption: {
          text: "Over the dry land south of the Sahara, where the green is widest.",
          duration: 4.8,
          easing: "ease-out",
        },
      },
      {
        camera: { lat: 11, lon: -4, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "ndvi" },
        time: { year: 2024, month: 11 },
        caption: {
          text: "When the rains end, the green fades back toward the south.",
          duration: 5,
          easing: "linear",
        },
      },
    ],
  },
  {
    id: "northern-snow-2023",
    keyframes: [
      {
        camera: { lat: 64, lon: 30, alt: 2.15 },
        heading: 0,
        tilt: 18,
        look: "natural",
        layers: { base: "snow" },
        time: { year: 2023, month: 9 },
        caption: {
          text: "Early autumn, and the far north is still mostly bare.",
          duration: 4.2,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 58, lon: 48, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "snow" },
        time: { year: 2023, month: 11 },
        caption: {
          text: "Snow spreads south across Europe and northern Asia.",
          duration: 5,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 60, lon: 40, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "snow" },
        time: { year: 2024, month: 1 },
        caption: {
          text: "Over northern Europe and Asia, deep in the winter snow.",
          duration: 4.8,
          easing: "ease-out",
        },
      },
      {
        camera: { lat: 66, lon: 35, alt: 1.9 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "snow" },
        time: { year: 2024, month: 6 },
        caption: {
          text: "Through spring the snow retreats back toward the pole.",
          duration: 5.2,
          easing: "linear",
        },
      },
    ],
  },
  {
    id: "arctic-ice",
    keyframes: [
      {
        camera: { lat: 74, lon: -30, alt: 1.85 },
        heading: 0,
        tilt: 22,
        look: "natural",
        layers: { base: "snow" },
        time: { year: 2023, month: 9 },
        caption: {
          text: "September, and the Arctic Ocean is at its smallest ice cover.",
          duration: 4.2,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 80, lon: -20, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "snow" },
        time: { year: 2023, month: 11 },
        caption: {
          text: "New ice spreads out from the pole as the sun drops.",
          duration: 5,
          easing: "ease-in-out",
        },
      },
      {
        camera: { lat: 78, lon: -40, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "snow" },
        time: { year: 2024, month: 1 },
        caption: {
          text: "Over the Arctic Ocean, now frozen from shore to shore.",
          duration: 4.8,
          easing: "ease-out",
        },
      },
      {
        camera: { lat: 70, lon: -55, alt: 1.85 },
        heading: 0,
        tilt: 24,
        look: "natural",
        layers: { base: "snow" },
        time: { year: 2024, month: 3 },
        caption: {
          text: "The edge of the ice is the line that will pull back again next summer.",
          duration: 5,
          easing: "linear",
        },
      },
    ],
  },
];

const BY_ID = new Map(SCENES.map((scene) => [scene.id, scene]));

/** The scene for a story id. Anything else (a bad link) is undefined. */
export function sceneForStory(id: string): Scene | undefined {
  return BY_ID.get(id);
}

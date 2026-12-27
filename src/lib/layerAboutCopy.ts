/**
 * Plain words for the About this layer sheet.
 *
 * The catalog description and the dataset id stay in the data model for
 * citations. A first visit reads this instead.
 */
import type { LayerId } from "./timeline";

export type AboutMode = "layer" | "today" | "photo";

export interface AboutCopy {
  title: string;
  lead: string;
  body: string;
  source: string;
  /** `#sources/<slug>` when this picture has a page. */
  sourcesSlug?: string;
}

const LAYER_ABOUT: Record<LayerId, AboutCopy> = {
  ndvi: {
    title: "Greenery",
    lead: "Darker green is where plants are thriving.",
    body: "Each month uses the greenest clear day, not an average of every day. Water, snow, ice, cloud, and a missing picture stay blank. Blank is not low greenness.",
    source: "NASA Terra satellite, one picture a month.",
    sourcesSlug: "ndvi",
  },
  evi: {
    title: "Lush vegetation",
    lead: "Darker green means a denser cover of plants.",
    body: "Each month uses a clear day, so cloud does not hide the plants. Water and a missing picture stay blank.",
    source: "NASA Terra satellite, one picture a month.",
    sourcesSlug: "evi",
  },
  lst: {
    title: "Land temperature",
    lead: "Purple is cold ground. Red is hot ground.",
    body: "This is how warm the ground was on clear days. Cloud and a missing picture stay blank.",
    source: "NASA Terra satellite, one picture a month.",
    sourcesSlug: "lst",
  },
  airtemp: {
    title: "Air temperature",
    lead: "Blue is cold air. Red is hot air.",
    body: "This is how warm the air was, about as high as a person, averaged across the month.",
    source: "NASA weather model, one picture a month.",
    sourcesSlug: "airtemp",
  },
  sst: {
    title: "Ocean temperature",
    lead: "Purple is cold water. Red is warm water.",
    body: "This is how warm the ocean surface was on clear days. Land and cloud stay blank.",
    source: "NASA Aqua satellite, one picture a month.",
    sourcesSlug: "sst",
  },
  precip: {
    title: "Rain & snow",
    lead: "Blue is light rain. Purple is heavier. White is the heaviest.",
    body: "Recent days show how hard rain and snow fell that day. Older dates show the first day of the month, not the total for the whole month. Pale blue is snow. A clear spot had almost none. If the newest day is not ready yet, the globe stays on the latest published day.",
    source: "NASA rain and snow satellite, one picture a day.",
    sourcesSlug: "precip",
  },
  soil: {
    title: "Ground moisture",
    lead: "Red is dry ground. Blue is wet ground.",
    body: "This is how wet the top of the soil is, about as deep as a hand, not the deep roots.",
    source: "NASA land model, one picture a month.",
    sourcesSlug: "soil",
  },
  snow: {
    title: "Snow cover",
    lead: "Yellow is a little snow. Red is a full cover.",
    body: "This is how much of the land was under snow that month. A blank spot can be bare ground or a missing picture. Those two look the same here.",
    source: "NASA Terra satellite, one picture a month.",
    sourcesSlug: "snow",
  },
  swe: {
    title: "Snow water",
    lead: "Purple is a little water in the snow. White is a deep snowpack.",
    body: "This is how much water the snow on the ground holds, in squares about 25 km across. A blank spot is no snow, or a place the microwave could not read. Those two look the same here. It is not a close-up snow map.",
    source: "A microwave satellite, one picture a month.",
    sourcesSlug: "swe",
  },
  aerosol: {
    title: "Smoke & dust",
    lead: "Clear air shows the land and ocean. Yellow is a light haze. Brown is thick smoke or dust.",
    body: "This is dust and smoke in the whole height of the air, not the air you breathe at the ground.",
    source: "NASA weather model, one picture a month.",
    sourcesSlug: "aerosol",
  },
  water: {
    title: "Surface water",
    lead: "Blue is open water. Pale blue is partly wet ground.",
    body: "This is a 30 metre map of one day near the middle of the month, not a mask of the whole month. Each day's satellite pass scans specific strips of land, so not every lake appears on every date. Dry land stays clear so the photo underneath can show. Cyan is snow or ice. Grey is a light cloud veil.",
    source: "NASA land satellites, one day near mid-month.",
    sourcesSlug: "water",
  },
  landcover: {
    title: "Land cover",
    lead: "Each colour is a kind of land, from forest to city.",
    body: "The picture is for the whole year, not a single day. Water, ice, and bare ground have their own colours.",
    source: "NASA Terra and Aqua satellites, one picture a year.",
    sourcesSlug: "landcover",
  },
  terrain: {
    title: "Land shape",
    lead: "Shading shows the shape of the land, from plains to peaks.",
    body: "A colour here is the lie of the land, not a height you can read as a number.",
    source: "NASA elevation model.",
    sourcesSlug: "terrain",
  },
  nightlights: {
    title: "Night lights",
    lead: "Bright spots are towns and cities glowing after dark.",
    body: "This map has two years, 2012 and 2016. Dark land and sea had little light. A bright patch is a glow, not a count of lamps.",
    source: "NASA Suomi NPP satellite, one picture a year.",
    sourcesSlug: "nightlights",
  },
};

const TODAY: AboutCopy = {
  title: "Today's Earth",
  lead: "A colour photo of the Earth for a finished day, usually yesterday.",
  body: "Clouds, oceans, and land are the colours the satellites saw. It is a picture, not a measurement, so there is no colour scale.",
  source: "NASA, one photo a day.",
  sourcesSlug: "today",
};

const PHOTO: AboutCopy = {
  title: "Satellite photo",
  lead: "A colour photo, so the marks on the map stay easy to see.",
  body: "The measurement colours are turned down. What you see is the satellite picture underneath, not a number you can read off a scale.",
  source: "A satellite picture.",
  sourcesSlug: "basemap",
};

export function aboutCopy(
  mode: AboutMode,
  layerId: LayerId,
  day?: string
): AboutCopy {
  if (mode === "photo") return PHOTO;
  if (mode === "today") {
    const when = day?.trim();
    if (!when) return TODAY;
    return {
      ...TODAY,
      lead: `A colour photo of the Earth for ${when}.`,
    };
  }
  return LAYER_ABOUT[layerId];
}

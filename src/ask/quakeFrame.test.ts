import { describe, expect, it } from "vitest";
import { countryLabelOpacity, oceanLabelOpacity } from "../lib/atlasBorders";
import { groundAngleFromCamera, openViewAngles } from "../lib/placeFrame";
import { DRAPE_EXIT_DISTANCE } from "../lib/terrainView";
import {
  answerFitHalfDeg,
  BASE_GLOBE_DEG_PER_PIXEL,
  clusterPhrase,
  coarseDegreesForLayer,
  bestNamedGroup,
  frameQuakeAnswer,
  LABEL_FRAME_FAR,
  LABEL_FRAME_NEAR,
  membersNamedByPhrase,
  namesReadableAt,
  quakeAnswerCluster,
  selectAnswerQuakes,
  quakeArc,
  quakeFacing,
  sharpImageryDistance,
  type QuakeFrameView,
} from "./quakeFrame";

const OPEN: QuakeFrameView = {
  fovDeg: 45,
  aspect: 1440 / 900,
  occlude: { top: 0.12, right: 0.28, bottom: 0.18, left: 0.02 },
  padding: 0.04,
  heightPx: 900,
  coarseDegPerPixel: BASE_GLOBE_DEG_PER_PIXEL,
};

const PHONE: QuakeFrameView = {
  fovDeg: 45,
  aspect: 390 / 844,
  occlude: { top: 0.26, right: 0.02, bottom: 0.28, left: 0.06 },
  padding: 0.04,
  heightPx: 844,
  coarseDegPerPixel: BASE_GLOBE_DEG_PER_PIXEL,
};

const WORLD = [
  { lat: 51.57, lon: 176.41 },
  { lat: -5.3, lon: 151.74 },
  { lat: -17.15, lon: -172.64 },
  { lat: -8.34, lon: 116.72 },
  { lat: -7.44, lon: 128.17 },
  { lat: -12.4, lon: 166.98 },
  { lat: -2.71, lon: 68.66 },
  { lat: -16.69, lon: -173.5 },
  { lat: 0.06, lon: 123.64 },
  { lat: 38.26, lon: 21.29 },
  { lat: 49.34, lon: 155.95 },
  { lat: -20.71, lon: -65.29 },
];

describe("sharpImageryDistance", () => {
  it("keeps greenery outside the close-up smear and the terrain drape", () => {
    const distance = sharpImageryDistance(BASE_GLOBE_DEG_PER_PIXEL, 900);
    expect(distance).toBeGreaterThanOrEqual(DRAPE_EXIT_DISTANCE);
    expect(distance).toBeGreaterThan(2.2);
    expect(distance).toBeLessThan(4);
  });

  it("backs off further when the layer's own grid is coarser than the base", () => {
    const greenery = sharpImageryDistance(BASE_GLOBE_DEG_PER_PIXEL, 900);
    const coarse = sharpImageryDistance(0.5, 900);
    expect(coarse).toBeGreaterThan(greenery);
  });

  it("treats greenery as the orbital base, not the 1 km grid", () => {
    expect(coarseDegreesForLayer("ndvi")).toBeCloseTo(BASE_GLOBE_DEG_PER_PIXEL);
    expect(coarseDegreesForLayer("airtemp")).toBeGreaterThan(
      BASE_GLOBE_DEG_PER_PIXEL
    );
  });
});

describe("frameQuakeAnswer", () => {
  it("does not fly when the window is empty", () => {
    expect(frameQuakeAnswer([], OPEN)).toBeNull();
  });

  it("holds a single quake where a country or sea name still reads", () => {
    const floor = sharpImageryDistance(OPEN.coarseDegPerPixel, OPEN.heightPx);
    const pose = frameQuakeAnswer([{ lat: 2, lon: 128 }], OPEN);
    expect(pose).not.toBeNull();
    expect(pose!.distance).toBeGreaterThanOrEqual(floor - 1e-6);
    expect(pose!.distance).toBeGreaterThanOrEqual(LABEL_FRAME_NEAR - 1e-6);
    expect(pose!.distance).toBeLessThanOrEqual(LABEL_FRAME_FAR + 0.05);
    expect(namesReadableAt(pose!.distance)).toBe(true);
    expect(
      Math.max(
        countryLabelOpacity(pose!.distance),
        oceanLabelOpacity(pose!.distance)
      )
    ).toBeGreaterThanOrEqual(0.6);
  });

  it("frames a spread of quakes at least as far as one quake", () => {
    const one = frameQuakeAnswer([{ lat: 0, lon: 120 }], OPEN);
    const many = frameQuakeAnswer(
      [
        { lat: -30, lon: 140 },
        { lat: 35, lon: 140 },
        { lat: 10, lon: 100 },
        { lat: 5, lon: 170 },
      ],
      OPEN
    );
    expect(many!.distance).toBeGreaterThanOrEqual(one!.distance - 1e-6);
  });

  it("faces a date-line cluster, not the empty ocean opposite it", () => {
    const arc = quakeArc([
      { lat: -5, lon: 175 },
      { lat: 8, lon: -175 },
    ]);
    expect(arc!.span).toBeLessThan(30);
    expect(Math.abs(arc!.midLon)).toBeGreaterThan(150);
    const pose = frameQuakeAnswer(
      [
        { lat: -5, lon: 175 },
        { lat: 8, lon: -175 },
      ],
      OPEN
    );
    expect(Math.abs(pose!.lon)).toBeGreaterThan(90);
  });

  it("faces the crowded side when the day's quakes wrap the Earth", () => {
    const today = WORLD;
    const facing = quakeFacing(today);
    expect(facing).not.toBeNull();
    expect(facing!.members.length).toBeGreaterThanOrEqual(8);
    expect(facing!.members.length).toBeLessThan(today.length);
    expect(facing!.lon).toBeGreaterThan(100);
    expect(
      facing!.members.some((point) => point.lat > 30 && point.lon < 40)
    ).toBe(false);
    expect(
      facing!.members.some((point) => point.lon < -60 && point.lon > -90)
    ).toBe(false);
    const pose = frameQuakeAnswer(today, OPEN);
    expect(pose!.lon).toBeGreaterThan(90);
    expect(pose!.distance).toBeGreaterThan(2.2);
  });

  it("frames a phone on the densest group that fits the open band", () => {
    expect(answerFitHalfDeg(PHONE)).toBeGreaterThan(8);
    expect(answerFitHalfDeg(PHONE)).toBeLessThan(24);
    expect(answerFitHalfDeg(OPEN)).toBeGreaterThan(answerFitHalfDeg(PHONE));
    expect(answerFitHalfDeg(OPEN)).toBeLessThan(48);
    const phone = quakeAnswerCluster(WORLD, PHONE);
    const desk = quakeAnswerCluster(WORLD, OPEN);
    expect(phone).not.toBeNull();
    expect(desk).not.toBeNull();
    expect(phone!.radiusDeg).toBeLessThanOrEqual(answerFitHalfDeg(PHONE) + 1);
    expect(desk!.radiusDeg).toBeLessThanOrEqual(answerFitHalfDeg(OPEN) + 1);
    expect(phone!.lon).toBeGreaterThan(100);
    const pose = frameQuakeAnswer(WORLD, PHONE);
    const floor = sharpImageryDistance(PHONE.coarseDegPerPixel, PHONE.heightPx);
    expect(pose!.distance).toBeGreaterThanOrEqual(floor - 1e-6);
    expect(pose!.distance).toBeLessThanOrEqual(LABEL_FRAME_FAR + 0.05);
    expect(namesReadableAt(pose!.distance)).toBe(true);
    expect(pose!.lon).toBeGreaterThan(90);
    expect(Math.abs(pose!.lat)).toBeLessThan(40);
  });

  it("keeps a laptop group inside the same name band", () => {
    const pose = frameQuakeAnswer(WORLD, OPEN);
    expect(pose!.distance).toBeGreaterThanOrEqual(LABEL_FRAME_NEAR - 1e-6);
    expect(pose!.distance).toBeLessThanOrEqual(LABEL_FRAME_FAR + 0.05);
    expect(namesReadableAt(pose!.distance)).toBe(true);
    expect(countryLabelOpacity(pose!.distance)).toBeGreaterThanOrEqual(0.6);
  });

  it("frames the named region in the free area, not the spread around it", () => {
    const png = [
      {
        lat: -5.88,
        lon: 150.08,
        magnitude: 5.1,
        place: "37 km S of Kimbe, Papua New Guinea",
      },
      {
        lat: -6.93,
        lon: 146.9,
        magnitude: 5.1,
        place: "25 km SSW of Lae, Papua New Guinea",
      },
    ];
    const spread = [
      ...png,
      {
        lat: -16.74,
        lon: 167.06,
        magnitude: 4.6,
        place: "80 km SSW of Lakatoro, Vanuatu",
      },
      {
        lat: -22.37,
        lon: 171.08,
        magnitude: 4.5,
        place: "southeast of the Loyalty Islands",
      },
      {
        lat: -25.33,
        lon: 179.93,
        magnitude: 4.5,
        place: "south of the Fiji Islands",
      },
      {
        lat: 0.2,
        lon: 165.4,
        magnitude: 4.7,
        place: "south of the Solomon Islands",
      },
    ];
    const named = membersNamedByPhrase(spread);
    expect(named).toHaveLength(2);
    expect(clusterPhrase(named)).toBe("around Papua New Guinea");
    const wide = frameQuakeAnswer(spread, OPEN);
    const aim = freeCenter(wide!, OPEN);
    expect(aim.lon).toBeGreaterThan(145);
    expect(aim.lon).toBeLessThan(156);
    expect(aim.lat).toBeGreaterThan(-10);
    expect(aim.lat).toBeLessThan(-3);
    expect(wide!.distance).toBeLessThan(LABEL_FRAME_NEAR);
    expect(wide!.distance).toBeGreaterThanOrEqual(2.3 - 1e-6);
    expect(namesReadableAt(wide!.distance)).toBe(true);
    expect(countryLabelOpacity(wide!.distance)).toBeGreaterThanOrEqual(1);
    // The panel shifts the nadir east, so the group sits in the free area.
    expect(wide!.lon).toBeGreaterThan(aim.lon);
    expect(wide!.lon).toBeLessThan(175);
  });

  it("zooms a short phone only until the discs clear", () => {
    const pair = [
      { lat: -6, lon: 170, magnitude: 4.5, place: "south of the Fiji Islands" },
      {
        lat: -6,
        lon: 174.6,
        magnitude: 4.5,
        place: "south of the Fiji Islands",
      },
    ];
    const short: QuakeFrameView = {
      ...PHONE,
      aspect: 360 / 780,
      heightPx: 780,
    };
    const pose = frameQuakeAnswer(pair, short);
    expect(pose!.distance).toBeGreaterThan(2.6);
    expect(pose!.distance).toBeLessThan(LABEL_FRAME_NEAR - 0.05);
    expect(countryLabelOpacity(pose!.distance)).toBeGreaterThanOrEqual(1);
  });

  it("keeps a separated phone group at the wide name distance", () => {
    const indonesia = [
      {
        lat: -8.6,
        lon: 112,
        magnitude: 5,
        place: "61 km SSW of Trenggalek, Indonesia",
      },
      {
        lat: -6.4,
        lon: 105,
        magnitude: 4.6,
        place: "133 km SW of Bandar Lampung, Indonesia",
      },
      {
        lat: -6.1,
        lon: 128,
        magnitude: 4.8,
        place: "154 km WSW of Tual, Indonesia",
      },
    ];
    const pose = frameQuakeAnswer(indonesia, PHONE);
    expect(pose!.distance).toBeGreaterThanOrEqual(LABEL_FRAME_NEAR - 1e-6);
    expect(pose!.distance).toBeLessThanOrEqual(LABEL_FRAME_FAR + 0.05);
    expect(namesReadableAt(pose!.distance)).toBe(true);
    const aim = freeCenter(pose!, PHONE);
    expect(aim.lon).toBeGreaterThan(100);
    expect(aim.lon).toBeLessThan(140);
  });
});

function freeCenter(
  pose: { lat: number; lon: number; distance: number },
  view: QuakeFrameView
): { lat: number; lon: number } {
  const { ayCenter, axCenter } = openViewAngles(view);
  const lat =
    pose.lat + (groundAngleFromCamera(ayCenter, pose.distance) * 180) / Math.PI;
  const scale = Math.max(0.25, Math.cos((pose.lat * Math.PI) / 180));
  const lon =
    pose.lon +
    (groundAngleFromCamera(axCenter, pose.distance) * 180) / Math.PI / scale;
  return { lat, lon: ((((lon + 180) % 360) + 360) % 360) - 180 };
}

describe("clusterPhrase", () => {
  it("names a shared region, then a coarse place", () => {
    expect(
      clusterPhrase([
        { lat: -6, lon: 120, place: "10 km S of Padang, Indonesia" },
        { lat: -5, lon: 122, place: "20 km N of Palu, Indonesia" },
        { lat: -7, lon: 118, place: "offshore" },
      ])
    ).toBe("around Indonesia");
    expect(
      clusterPhrase([
        { lat: 38, lon: 142 },
        { lat: 40, lon: 143 },
      ])
    ).toBe("around Japan");
    expect(
      clusterPhrase([
        { lat: 0, lon: 170 },
        { lat: 2, lon: 168 },
      ])
    ).toBe("in the Pacific");
    expect(
      clusterPhrase([
        {
          lat: -6,
          lon: 150,
          place: "30 km S of Kimbe, Papua New Guinea",
        },
      ])
    ).toBe("around Papua New Guinea");
  });
});

const PACIFIC_DAY = [
  {
    lat: -5.83,
    lon: 150.09,
    magnitude: 5.1,
    place: "30 km S of Kimbe, Papua New Guinea",
  },
  {
    lat: -6.93,
    lon: 146.9,
    magnitude: 5.1,
    place: "25 km SSW of Lae, Papua New Guinea",
  },
  {
    lat: -16.74,
    lon: 167.06,
    magnitude: 4.6,
    place: "80 km SSW of Lakatoro, Vanuatu",
  },
  {
    lat: -22.37,
    lon: 171.08,
    magnitude: 4.5,
    place: "southeast of the Loyalty Islands",
  },
  {
    lat: -25.33,
    lon: 179.93,
    magnitude: 4.5,
    place: "south of the Fiji Islands",
  },
  {
    lat: -30.2,
    lon: -177.49,
    magnitude: 5,
    place: "Kermadec Islands, New Zealand",
  },
  {
    lat: -8.59,
    lon: 111.5,
    magnitude: 5,
    place: "61 km SSW of Trenggalek, Indonesia",
  },
  {
    lat: -6.07,
    lon: 131.43,
    magnitude: 4.6,
    place: "154 km WSW of Tual, Indonesia",
  },
  {
    lat: -6.38,
    lon: 104.52,
    magnitude: 4.5,
    place: "133 km SW of Bandar Lampung, Indonesia",
  },
];

describe("selectAnswerQuakes", () => {
  it("names a place instead of the Pacific when the tight cluster has none", () => {
    const tight = bestNamedGroup(PACIFIC_DAY, 8);
    expect(tight).not.toBeNull();
    expect(clusterPhrase(tight!)).toBe("around Papua New Guinea");
    const wide = bestNamedGroup(PACIFIC_DAY, 30);
    expect(clusterPhrase(wide!)).toBe("around Indonesia");
    const phone = selectAnswerQuakes(PACIFIC_DAY, PHONE);
    const phrase = clusterPhrase(phone);
    expect(phrase).toBe(clusterPhrase(selectAnswerQuakes(PACIFIC_DAY, OPEN)));
    expect(phrase).toBe("around Papua New Guinea");
    expect(phrase).not.toContain("Pacific");
    const pose = frameQuakeAnswer(PACIFIC_DAY, PHONE);
    expect(pose).not.toBeNull();
    const aim = freeCenter(pose!, PHONE);
    const lons = phone.map((point) => point.lon);
    const west = Math.min(...lons);
    const east = Math.max(...lons);
    expect(aim.lon).toBeGreaterThan(west - 8);
    expect(aim.lon).toBeLessThan(east + 8);
    expect(namesReadableAt(pose!.distance)).toBe(true);
  });

  it("names the laptop's place on a phone when a tighter group is somewhere else", () => {
    const split = [
      {
        lat: -6,
        lon: 148,
        magnitude: 5.2,
        place: "30 km S of Kimbe, Papua New Guinea",
      },
      {
        lat: -6.8,
        lon: 147,
        magnitude: 5.1,
        place: "25 km SSW of Lae, Papua New Guinea",
      },
      {
        lat: -8,
        lon: 160,
        magnitude: 4.6,
        place: "80 km SSW of Lakatoro, Vanuatu",
      },
      {
        lat: -14,
        lon: 168,
        magnitude: 4.5,
        place: "southeast of the Loyalty Islands",
      },
      {
        lat: -20,
        lon: 175,
        magnitude: 4.5,
        place: "south of the Fiji Islands",
      },
      {
        lat: -28,
        lon: -178,
        magnitude: 4.8,
        place: "Kermadec Islands, New Zealand",
      },
      {
        lat: 36.2,
        lon: 140.9,
        magnitude: 4.7,
        place: "12 km N of Sendai, Japan",
      },
      {
        lat: 36.4,
        lon: 141.1,
        magnitude: 4.8,
        place: "18 km E of Sendai, Japan",
      },
      {
        lat: 36,
        lon: 140.7,
        magnitude: 5,
        place: "9 km W of Sendai, Japan",
      },
      {
        lat: 36.5,
        lon: 141.3,
        magnitude: 4.6,
        place: "22 km NE of Sendai, Japan",
      },
    ];
    const laptop = clusterPhrase(selectAnswerQuakes(split, OPEN));
    expect(laptop).toBe("around Papua New Guinea");
    expect(clusterPhrase(quakeAnswerCluster(split, PHONE)!.members)).toBe(
      "around Japan"
    );
    const phone = selectAnswerQuakes(split, PHONE);
    expect(clusterPhrase(phone)).toBe(laptop);
    const pose = frameQuakeAnswer(split, PHONE);
    expect(pose).not.toBeNull();
    expect(namesReadableAt(pose!.distance)).toBe(true);
    const aim = freeCenter(pose!, PHONE);
    expect(aim.lon).toBeGreaterThan(140);
    expect(aim.lon).toBeLessThan(165);
  });
});

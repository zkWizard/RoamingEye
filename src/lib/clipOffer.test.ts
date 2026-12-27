import { describe, expect, it } from "vitest";
import {
  CLIP_MAKE_ANOTHER,
  CLIP_TRY_AGAIN,
  clipAgainLabel,
  clipCaptionLine,
  clipChoices,
  clipCiteLabel,
  clipDateLabel,
  clipHasHistory,
  clipLengthPhrase,
  clipOfferCopy,
  clipPlaceLabel,
  clipProgressFraction,
  clipRange,
  clipStatusCopy,
  orbitLengthPhrase,
  type ClipOfferInput,
} from "./clipOffer";

const emDash = "\u2014";

const greenery: ClipOfferInput = {
  place: "Earth",
  view: "Greenery",
  date: "Nov 2026",
  still: false,
  daily: false,
  canOrbit: true,
  span: {
    title: "Greenery",
    fromLabel: "Oct 2024",
    toLabel: "Nov 2026",
    steps: 26,
  },
};

describe("clipRange", () => {
  it("plays from the month on screen through the last one", () => {
    expect(
      clipRange({ length: 100, index: 40, restartFrom: 0, still: false })
    ).toEqual({ from: 40, to: 99, steps: 60 });
  });

  it("restarts when the bar is already on the newest picture", () => {
    expect(
      clipRange({ length: 80, index: 79, restartFrom: 70, still: false })
    ).toEqual({ from: 70, to: 79, steps: 10 });
  });

  it("treats a still picture as nothing to play", () => {
    expect(
      clipRange({ length: 40, index: 10, restartFrom: 0, still: true })
    ).toEqual({ from: 0, to: 0, steps: 1 });
  });
});

describe("clip offer copy", () => {
  it("names the place, the view, and the date", () => {
    const offer = clipOfferCopy(greenery);
    expect(offer.heading).toBe("Save video");
    expect(offer.body).toBe("This clip will show Earth, Greenery, Nov 2026.");
    expect(offer.choices.map((choice) => choice.id)).toEqual([
      "years",
      "orbit",
    ]);
    expect(offer.choices[0]?.label).toBe("Play over the years");
    expect(offer.choices[0]?.detail).toContain("Oct 2024");
    expect(offer.choices[0]?.detail.toLowerCase()).toContain(
      clipLengthPhrase(26)
    );
    expect(offer.choices[1]?.label).toBe("Circle this spot");
    expect(`${offer.body} ${offer.note}`).not.toContain(emDash);
    expect(`${offer.body} ${offer.note}`).not.toMatch(
      /fps|bitrate|codec|webm|mp4/i
    );
  });

  it("says so when there is no history, and still offers a circle", () => {
    const offer = clipOfferCopy({
      ...greenery,
      view: "Satellite photo",
      date: "Dec 26",
      still: true,
      span: {
        title: "Satellite photo",
        fromLabel: "Dec 26",
        toLabel: "Dec 26",
        steps: 1,
      },
    });
    expect(offer.body).toBe("Satellite photo has no history to play.");
    expect(offer.note).toContain("circle this spot");
    expect(offer.choices.map((choice) => choice.id)).toEqual(["orbit"]);
    expect(clipHasHistory(greenery.span, true)).toBe(false);
  });

  it("does not offer a circle when reduced motion is on", () => {
    const choices = clipChoices({ ...greenery, canOrbit: false });
    expect(choices.map((choice) => choice.id)).toEqual(["years"]);
    const still = clipOfferCopy({
      ...greenery,
      still: true,
      canOrbit: false,
      span: { ...greenery.span, steps: 1 },
    });
    expect(still.choices).toEqual([]);
    expect(still.note).toContain("reduced motion");
  });

  it("names rain as recent days", () => {
    const choices = clipChoices({
      ...greenery,
      view: "Rain & snow",
      daily: true,
    });
    expect(choices[0]?.label).toBe("Play the recent days");
  });

  it("rounds a long record to minutes", () => {
    expect(clipLengthPhrase(30)).toMatch(/seconds/);
    expect(clipLengthPhrase(263)).toBe("about a minute");
    expect(clipLengthPhrase(900)).toBe("about 3 minutes");
    expect(orbitLengthPhrase()).toBe("about 10 seconds");
  });
});

describe("clip place and caption", () => {
  it("calls a wide view Earth, even after a place search", () => {
    expect(
      clipPlaceLabel({ searched: "Tokyo", region: "Japan", wholeEarth: true })
    ).toBe("Earth");
    expect(
      clipPlaceLabel({ searched: "", region: "Japan", wholeEarth: true })
    ).toBe("Earth");
    expect(
      clipPlaceLabel({ searched: "Tokyo", region: "Japan", wholeEarth: false })
    ).toBe("Tokyo");
    expect(
      clipPlaceLabel({ searched: "", region: "Kenya", wholeEarth: false })
    ).toBe("Kenya");
  });

  it("uses the satellite day the page is showing", () => {
    expect(clipDateLabel({ photoDate: "Dec 26", monthLabel: "Nov 2026" })).toBe(
      "Dec 26"
    );
    expect(clipDateLabel({ photoDate: "", monthLabel: "Nov 2026" })).toBe(
      "Nov 2026"
    );
  });

  it("names the satellite source that is on screen", () => {
    expect(
      clipCiteLabel({
        todayEarth: true,
        photo: true,
        closePhoto: false,
        studyClose: false,
        layerCite: "NASA GIBS · NDVI",
      })
    ).toBe("NASA GIBS true colour");
    expect(
      clipCiteLabel({
        todayEarth: false,
        photo: true,
        closePhoto: false,
        studyClose: false,
        layerCite: "NASA GIBS · NDVI",
      })
    ).toBe("Esri, Maxar, and others");
    expect(
      clipCiteLabel({
        todayEarth: false,
        photo: false,
        closePhoto: false,
        studyClose: false,
        layerCite: "NASA GIBS · NDVI",
      })
    ).toBe("NASA GIBS · NDVI");
  });

  it("writes one short caption line", () => {
    expect(clipCaptionLine("Earth", "Greenery", "Nov 2026")).toBe(
      "Earth, Greenery, Nov 2026"
    );
    expect(clipCaptionLine("Earth", "Greenery", "Nov 2026")).not.toContain(
      emDash
    );
  });
});

describe("clip status", () => {
  it("names the month while the video plays", () => {
    expect(clipStatusCopy("recording", "Jun 2024")).toBe("Playing Jun 2024");
    expect(clipStatusCopy("recording")).toBe("Starting the video");
    expect(clipStatusCopy("recording", "", "orbit")).toBe("Circling this spot");
  });

  it("uses one plain sentence for the endings", () => {
    const lines = [
      clipStatusCopy("saved"),
      clipStatusCopy("cancelled"),
      clipStatusCopy("unsupported"),
      clipStatusCopy("failed"),
      clipStatusCopy("busy"),
      CLIP_MAKE_ANOTHER,
      CLIP_TRY_AGAIN,
    ];
    expect(lines.join(" ")).not.toContain(emDash);
    expect(clipStatusCopy("unsupported")).toBe(
      "This browser cannot save a video."
    );
    expect(clipStatusCopy("unsupported")).not.toMatch(/webm|mp4|codec|fps/i);
    expect(clipStatusCopy("cancelled")).toBe("Stopped. Nothing was saved.");
    expect(clipStatusCopy("saved")).toBe("The video is saved.");
    expect(clipStatusCopy("failed")).toBe("The video did not save. Try again.");
    expect(clipAgainLabel("saved")).toBe("Make another");
    expect(clipAgainLabel("cancelled")).toBe("Try again");
    expect(clipAgainLabel("failed")).toBe("Try again");
  });

  it("moves the bar from the first picture to the last", () => {
    expect(clipProgressFraction(10, 10, 20)).toBe(0);
    expect(clipProgressFraction(15, 10, 20)).toBeCloseTo(0.5);
    expect(clipProgressFraction(20, 10, 20)).toBe(1);
    expect(clipProgressFraction(3, 3, 3)).toBe(1);
  });
});

import { describe, expect, it } from "vitest";
import {
  clipLengthPhrase,
  clipOfferCopy,
  clipProgressFraction,
  clipRange,
  clipStatusCopy,
} from "./clipOffer";

const emDash = "\u2014";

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
  it("names the dates and a plain length", () => {
    const offer = clipOfferCopy({
      title: "Greenery",
      fromLabel: "Jun 2024",
      toLabel: "Jul 2026",
      steps: 26,
    });
    expect(offer.heading).toBe("Save video");
    expect(offer.body).toBe(
      "A short video of Greenery, from Jun 2024 to Jul 2026."
    );
    expect(offer.note.toLowerCase()).toContain(clipLengthPhrase(26));
    expect(offer.note).toContain("one picture at a time");
    expect(offer.note).toContain("pictures load");
    expect(`${offer.body} ${offer.note}`).not.toContain(emDash);
    expect(`${offer.body} ${offer.note}`).not.toMatch(
      /fps|bitrate|codec|webm|mp4/i
    );
  });

  it("says so when there is only one picture", () => {
    const offer = clipOfferCopy({
      title: "Today's Earth",
      fromLabel: "Dec 11",
      toLabel: "Dec 11",
      steps: 1,
    });
    expect(offer.body).toContain("single picture");
    expect(offer.body).toContain("no time lapse");
    expect(offer.note).toBe("");
  });

  it("rounds a long record to minutes", () => {
    expect(clipLengthPhrase(30)).toMatch(/seconds/);
    expect(clipLengthPhrase(263)).toBe("about a minute");
    expect(clipLengthPhrase(900)).toBe("about 3 minutes");
  });
});

describe("clip status", () => {
  it("names the month while the video plays", () => {
    expect(clipStatusCopy("recording", "Jun 2024")).toBe("Playing Jun 2024");
    expect(clipStatusCopy("recording")).toBe("Starting the video");
  });

  it("uses plain words for the endings", () => {
    const lines = [
      clipStatusCopy("saved"),
      clipStatusCopy("cancelled"),
      clipStatusCopy("unsupported"),
      clipStatusCopy("failed"),
      clipStatusCopy("busy"),
    ];
    expect(lines.join(" ")).not.toContain(emDash);
    expect(clipStatusCopy("unsupported")).toContain("Chrome");
    expect(clipStatusCopy("unsupported")).not.toMatch(/webm|mp4|codec|fps/i);
    expect(clipStatusCopy("cancelled")).toBe("Stopped. Nothing was saved.");
    expect(clipStatusCopy("saved")).toContain("downloads");
  });

  it("moves the bar from the first picture to the last", () => {
    expect(clipProgressFraction(10, 10, 20)).toBe(0);
    expect(clipProgressFraction(15, 10, 20)).toBeCloseTo(0.5);
    expect(clipProgressFraction(20, 10, 20)).toBe(1);
    expect(clipProgressFraction(3, 3, 3)).toBe(1);
  });
});

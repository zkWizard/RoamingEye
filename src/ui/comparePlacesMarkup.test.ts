import { describe, expect, it } from "vitest";
import {
  emptySide,
  renderComparePlacesCard,
  type ComparePlacesModel,
} from "./comparePlacesMarkup";

const parisTokyo: ComparePlacesModel = {
  left: {
    name: "Paris",
    region: "Ile-de-France, France",
    time: "1:00 pm, afternoon",
    weather: "7\u00b0C, overcast",
    sun: "Sunrise 8:41 am, sunset 4:54 pm",
    population: "2.1 million",
    ready: true,
  },
  right: {
    name: "Tokyo",
    region: "Tokyo, Japan",
    time: "9:00 pm, night",
    weather: "8\u00b0C, clear skies",
    sun: "Sunrise 6:47 am, sunset 4:32 pm",
    population: "14 million",
    ready: true,
  },
  difference: "Tokyo is 8 hours ahead of Paris",
  travel: "6,030 miles, about 12h 10m by plane",
  takeaway:
    "Tokyo is warmer than Paris right now, 8\u00b0C (46\u00b0F) compared with 7\u00b0C (45\u00b0F).",
  status: "",
  picking: false,
};

describe("Compare places card rendering", () => {
  it("shows both cities, fly buttons, weather, and travel", () => {
    const html = renderComparePlacesCard(parisTokyo);
    expect(html).toContain("Compare places");
    expect(html).toContain("Paris");
    expect(html).toContain("Tokyo");
    expect(html).toContain("Ile-de-France, France");
    expect(html).toContain("Fly here");
    expect(html).toContain("1:00 pm, afternoon");
    expect(html).toContain("9:00 pm, night");
    expect(html).toContain("7\u00b0C, overcast");
    expect(html).toContain("Tokyo is warmer than Paris right now");
    expect(html).toContain("Houston vs Austin");
    expect(html).toContain("Try a pair");
    expect(html).toContain("Sunrise 8:41 am, sunset 4:54 pm");
    expect(html).toContain("2.1 million");
    expect(html).toContain("Tokyo is 8 hours ahead of Paris");
    expect(html).toContain("6,030 miles, about 12h 10m by plane");
    expect(html).toContain("Show both on globe");
    expect(html).toContain("Swap");
    expect(html).toContain("Pick another city");
    expect(html).toContain("compare-places__who");
    expect(html).toContain('data-fly="left"');
    expect(html).toContain('data-fly="right"');
    expect(html).not.toContain("\u2014");
  });

  it("opens a two-city chooser when no places are named yet", () => {
    const html = renderComparePlacesCard({
      left: emptySide("City"),
      right: emptySide("City"),
      difference: "",
      travel: "",
      takeaway: "",
      status: "Tap a pair, or type two cities.",
      picking: true,
    });
    expect(html).toContain("First city");
    expect(html).toContain("Second city");
    expect(html).toContain("data-chooser");
    expect(html).toContain("Houston vs Austin");
    expect(html).toContain("Phoenix vs Seattle");
    expect(html).toContain("London vs Tokyo");
    expect(html).toContain("Miami vs Reykjavik");
    expect(html).toContain("Rainfall");
    expect(html).toContain('data-preset="houston-austin"');
    expect(html).not.toContain("Fly here");
    expect(html).not.toContain("\u2014");
  });

  it("escapes a typed city name", () => {
    const html = renderComparePlacesCard({
      ...parisTokyo,
      left: { ...parisTokyo.left, name: `<img src=x onerror=alert(1)>` },
    });
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img src=x");
  });
});

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function source(path: string): string {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

describe("everyday funnel hooks", () => {
  it("fires the named events from each Dec 20 entry point", () => {
    const explore = source("src/explore/boot.ts");
    expect(explore).toContain(
      'track("explore_chip_tap", { chip: highlight.id })'
    );
    expect(explore).toContain('record("explore")');

    const countries = source("src/features/countries/boot.ts");
    expect(countries).toContain(
      'track("explore_chip_tap", { chip: "countries" })'
    );
    expect(countries).toContain('record("explore")');

    const discover = source("src/ui/discoverBoot.ts");
    expect(discover).toContain('track("discover_open")');
    expect(discover).toContain('track("discover_pick", { control })');

    const surprise = source("src/wonders/surprise.ts");
    expect(surprise).toContain('track("surprise_open")');
    expect(surprise).toContain('track("surprise_next")');
    expect(surprise).toContain('record("surprise")');

    const tours = source("src/tours/openTours.ts");
    expect(tours).toContain('track("tour_start", { tour: tour.id })');
    expect(tours).toContain('track("tour_complete", { tour: session.tourId })');
    expect(tours).toContain('record("tour")');

    const whatsHere = source("src/place/whatsHereController.ts");
    expect(whatsHere).toContain('track("whats_here_open")');
    expect(whatsHere).toContain('record("whatshere")');
    expect(whatsHere).toContain(
      'track("whats_here_action", { action: "closer" })'
    );
    expect(whatsHere).toContain(
      'track("whats_here_action", { action: "overtime" })'
    );
    expect(whatsHere).toContain(
      'track("whats_here_action", { action: "history" })'
    );
    expect(whatsHere).toContain(
      'track("whats_here_action", { action: "share" })'
    );
    expect(whatsHere).toContain(
      'track("whats_here_action", { action: "postcard" })'
    );
  });

  it("records a share on every share and copy conversion path", () => {
    const paths = [
      "src/explore/boot.ts",
      "src/wonders/surprise.ts",
      "src/tours/openTours.ts",
      "src/place/whatsHereController.ts",
      "src/place/placeCardController.ts",
      "src/postcard/postcardModal.ts",
      "src/share/shareSheet.ts",
      "src/features/countries/drawer.ts",
      "src/features/wonders/layer.ts",
      "src/myPlaces/myPlacesDrawer.ts",
      "src/happeningNow/drawer.ts",
    ];
    for (const path of paths) {
      expect(source(path), path).toContain('record("share")');
    }
    expect(source("src/postcard/postcardModal.ts")).toContain(
      'if (result === "copied") record("share")'
    );
    expect(source("src/share/shareSheet.ts")).toContain('record("share")');
    expect(source("src/ui/ShareButton.ts")).toContain("this.onOpen()");
  });

  it("keeps native share in the shared helper used by those paths", () => {
    const helper = source("src/lib/shareLink.ts");
    expect(helper).toContain("navigator.share");
    expect(helper).toContain("AbortError");
    expect(helper).toContain("canNativeShare");
    expect(source("src/share/shareSheet.ts")).toContain("shareOrCopy");
    expect(source("src/share/shareSheet.ts")).toContain(
      "navigator.clipboard.writeText"
    );
    for (const path of [
      "src/explore/boot.ts",
      "src/wonders/surprise.ts",
      "src/tours/openTours.ts",
      "src/place/whatsHereController.ts",
      "src/place/placeCardController.ts",
      "src/features/countries/drawer.ts",
      "src/features/wonders/layer.ts",
      "src/myPlaces/myPlacesDrawer.ts",
      "src/happeningNow/drawer.ts",
    ]) {
      expect(source(path), path).toContain("shareOrCopy");
    }
    expect(source("src/postcard/postcardModal.ts")).toContain("sharePngFile");
  });
});

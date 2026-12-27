import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../main.ts", import.meta.url), "utf8");
const layout = readFileSync(
  new URL("./drawRegionLayout.ts", import.meta.url),
  "utf8"
);
const probe = readFileSync(
  new URL("../boot/probeChart.ts", import.meta.url),
  "utf8"
);
const compare = readFileSync(
  new URL("./CompareControls.ts", import.meta.url),
  "utf8"
);
const measure = readFileSync(
  new URL("../measure/tool.ts", import.meta.url),
  "utf8"
);
const feather = readFileSync(
  new URL("../scene/seaTileFeather.ts", import.meta.url),
  "utf8"
);
const tiles = readFileSync(
  new URL("../lib/tileFallback.ts", import.meta.url),
  "utf8"
);
const study = readFileSync(
  new URL("../scene/StudyRegion.ts", import.meta.url),
  "utf8"
);

describe("Batch 7 live QA guards", () => {
  it("hides the welcome hint when a region, place, close-up, or comparison opens", () => {
    expect(probe).toContain("hideWelcomeIfOpen");
    expect(main).toContain("setHideWelcome");
    expect(compare).toContain("hideWelcomeIfOpen");
  });

  it("keeps the phone history card under Explore", () => {
    expect(layout).toContain('visibleBox("#explore")');
    expect(layout).toMatch(
      /Math\.max\(\s*search\?\.bottom \?\? 0,\s*discover\?\.bottom \?\? 0,\s*explore\?\.bottom \?\? 0/
    );
  });

  it("parks the close-up chip under the top controls", () => {
    const chip = readFileSync(
      new URL("./studyChipPlace.ts", import.meta.url),
      "utf8"
    );
    expect(chip).toContain("#surprise-me");
    expect(chip).toContain(".probe__chart-toggle");
  });

  it("marks the view picker as Satellite photo during a close-up or a photo link", () => {
    expect(main).toContain("studyDock");
    expect(main).toContain("linkedPhoto");
    expect(main).toMatch(
      /satellite \|\| closePhoto \|\| linkedPhoto \|\| studyOpen/
    );
  });

  it("drapes a first close-up pass and says so when the photo cannot load", () => {
    expect(study).toContain("drapedPartial");
    const scenes = readFileSync(
      new URL("../lib/sceneSelection.ts", import.meta.url),
      "utf8"
    );
    expect(scenes).toContain("SCENE_PARTIAL_COVER");
    expect(study).toContain("queuedMosaic");
    expect(study).toContain("reframed");
    expect(study).toContain("The close-up photo did not load. Try again.");
    expect(probe).toContain(
      "probeAbort === abort || probeAbort?.signal.aborted"
    );
    const globe = readFileSync(
      new URL("../scene/TerrainGlobe.ts", import.meta.url),
      "utf8"
    );
    expect(globe).toContain("this.studyBase");
  });

  it("writes a region sentence from months that have already arrived", () => {
    expect(probe).toContain("regionProgressSentence");
  });

  it("keeps a restored camera above the ground and names a photo link", () => {
    expect(main).toContain("minimumCameraDistance(lat)");
    expect(main).toContain(
      "satelliteDock || closePhotoOn || photoBase || linkedPhoto || studyDock"
    );
  });

  it("gives the phone Earth views Close a solid heading row", () => {
    expect(css).toContain("toolbar__views-head");
    expect(css).toMatch(
      /#toolbar\.toolbar:not\(\.is-collapsed\)\s+\.toolbar__views-head \{[\s\S]*position: sticky;/
    );
    const toolbar = readFileSync(
      new URL("./Toolbar.ts", import.meta.url),
      "utf8"
    );
    expect(toolbar).toContain("placeSheetClose");
  });

  it("folds the place card for Compare and lets Escape close Compare", () => {
    expect(css).toContain("is-compare-folded");
    expect(css).toContain("body:has(#app.is-comparing)");
    expect(css).toContain("body:has(#app.is-comparing) .close-place");
    expect(compare).toContain("escapeTakenByPanel");
    expect(measure).toContain("dismissMonthCompare");
  });

  it("releases a sea tile quietly when the cache no longer holds it", () => {
    expect(feather).toContain("source.release(...key)");
    expect(feather).toContain("already gone");
  });

  it("does not retry a missing GIBS tile on the second host", () => {
    expect(tiles).toContain("response.status === 404");
  });
});

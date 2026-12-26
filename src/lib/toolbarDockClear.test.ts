import { describe, expect, it } from "vitest";
import {
  TOOLBAR_DOCK_CLEAR_FALLBACK_PX,
  TOOLBAR_DOCK_GAP_PX,
  timelineDockClearPx,
} from "./toolbarDockClear";

describe("timeline dock clearance", () => {
  it("adds a small gap above the live dock height", () => {
    expect(timelineDockClearPx(316)).toBe(316 + TOOLBAR_DOCK_GAP_PX);
    expect(timelineDockClearPx(182.2)).toBe(195);
  });

  it("keeps the old reserve when the dock has no height yet", () => {
    expect(timelineDockClearPx(0)).toBe(TOOLBAR_DOCK_CLEAR_FALLBACK_PX);
    expect(timelineDockClearPx(Number.NaN)).toBe(
      TOOLBAR_DOCK_CLEAR_FALLBACK_PX
    );
  });
});

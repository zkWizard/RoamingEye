import { describe, expect, it } from "vitest";
import { shareSheetLayout } from "./shareSheetLayout";

describe("Share this view sheet layout", () => {
  it("parks a laptop card under the top chrome and above the dock", () => {
    const layout = shareSheetLayout({
      viewportWidth: 1280,
      viewportHeight: 800,
      topChromeBottom: 168,
      bottomChromeTop: 620,
      phone: false,
    });
    expect(layout.top).toBe(178);
    expect(layout.top + layout.maxHeight).toBeLessThanOrEqual(610);
    expect(layout.width).toBeLessThanOrEqual(384);
  });

  it("keeps a phone card between the explore chips and the dock", () => {
    const layout = shareSheetLayout({
      viewportWidth: 390,
      viewportHeight: 844,
      topChromeBottom: 210,
      bottomChromeTop: 618,
      phone: true,
    });
    expect(layout.top).toBe(220);
    expect(layout.top + layout.maxHeight).toBeLessThanOrEqual(608);
    expect(layout.width).toBeLessThanOrEqual(370);
    expect(layout.width).toBeGreaterThanOrEqual(280);
  });
});

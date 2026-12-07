import { describe, expect, it } from "vitest";
import { getChoreography } from "../vendor/cute-icons/engine/choreography";
import { renderIconSvgMarkup } from "../vendor/cute-icons/engine/styles";
import { getCuteIcon } from "../vendor/cute-icons/icons";
import { CUTE_ICON_IDS } from "./cuteIcon";

describe("vendored Cute Icons", () => {
  it("has a still outline drawing for every picture the UI asks for", () => {
    for (const id of CUTE_ICON_IDS) {
      const icon = getCuteIcon(id);
      expect(icon?.id, id).toBe(id);
      const svg = renderIconSvgMarkup(icon!, "outline", {
        size: 16,
        strokeWidth: 1.6,
      });
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).toContain('viewBox="0 0 24 24"');
      expect(svg).toContain("currentColor");
      expect(getChoreography(icon!).primary.stages.length).toBeGreaterThan(0);
    }
  });
});

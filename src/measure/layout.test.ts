import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("./layout.ts", import.meta.url), "utf8");

describe("Measure card layout", () => {
  it("keeps the phone card off the welcome hint", () => {
    expect(layout).toContain('visibleBox("#intro")');
    expect(layout).toContain("intro.top");
  });
});

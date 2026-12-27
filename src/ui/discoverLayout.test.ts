import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");

describe("Discover featured card spacing", () => {
  it("keeps featured cards from shrinking under their hint text", () => {
    expect(css).toMatch(
      /\.discover-panel__item \{[\s\S]*flex: 0 0 auto;[\s\S]*padding: 0\.5rem 0\.7rem;/
    );
    expect(css).toMatch(
      /\.discover-panel__item\.is-featured \{[\s\S]*padding: 0\.58rem 0\.75rem 0\.64rem;/
    );
    expect(css).toMatch(
      /@media \(max-width: 540px\) \{[\s\S]*\.discover-panel__item\.is-featured \{[\s\S]*padding: 0\.55rem 0\.7rem 0\.62rem;/
    );
    expect(css).toMatch(/\.discover-panel__hint \{[\s\S]*line-height: 1\.4;/);
  });
});

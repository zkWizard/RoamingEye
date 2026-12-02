import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGpList } from "./elements";

const GROUPS = [
  "stations",
  "starlink",
  "gps-ops",
  "weather",
  "resource",
  "visual",
];

describe("bundled TLE snapshot", () => {
  it("parses every group shipped in public/data/tle", () => {
    for (const group of GROUPS) {
      const body = JSON.parse(
        readFileSync(`public/data/tle/${group}.json`, "utf8")
      ) as { generated?: unknown; records?: unknown };
      expect(typeof body.generated).toBe("string");
      expect(parseGpList(body.records).length).toBeGreaterThan(0);
    }
  });
});

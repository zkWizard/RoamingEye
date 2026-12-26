import { randomBytes } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BUDGETS_KB,
  budgetForChunk,
  checkBundleSize,
  formatChunkLine,
  formatHeadroom,
  gzipKilobytes,
} from "./check-bundle-size.mjs";

describe("budgetForChunk", () => {
  it("maps vendor, terrain, and buildings prefixes onto their own caps", () => {
    expect(budgetForChunk("three-abc.js")).toBe(BUDGETS_KB.three);
    expect(budgetForChunk("terrain-abc.js")).toBe(BUDGETS_KB.terrain);
    expect(budgetForChunk("buildings-abc.js")).toBe(BUDGETS_KB.buildings);
    expect(budgetForChunk("index-abc.js")).toBe(BUDGETS_KB.app);
  });
});

describe("formatHeadroom", () => {
  it("prints remaining room under the cap", () => {
    expect(formatHeadroom(43.1, 50)).toBe("6.90 kB left");
  });

  it("prints how far a chunk went over the cap", () => {
    expect(formatHeadroom(50.25, 50)).toBe("0.25 kB over");
  });

  it("prints zero left when the chunk sits on the cap", () => {
    expect(formatHeadroom(50, 50)).toBe("0.00 kB left");
  });
});

describe("formatChunkLine", () => {
  it("keeps the leading ok token and appends headroom", () => {
    expect(formatChunkLine("index-abc.js", 43.1, 50)).toBe(
      "ok  index-abc.js: 43.1 kB gzip (budget 50 kB, 6.90 kB left)"
    );
  });

  it("keeps the leading FAIL token when the chunk is over budget", () => {
    expect(formatChunkLine("index-abc.js", 50.25, 50)).toBe(
      "FAIL index-abc.js: 50.3 kB gzip (budget 50 kB, 0.25 kB over)"
    );
  });
});

describe("checkBundleSize", () => {
  function writeAssets(files) {
    const dir = mkdtempSync(join(tmpdir(), "bundle-size-"));
    for (const [name, body] of Object.entries(files)) {
      writeFileSync(join(dir, name), body);
    }
    return dir;
  }

  it("prints headroom for a passing build and returns 0", () => {
    const dir = writeAssets({
      "index-abc.js": "console.log('app')",
      "three-abc.js": "/* three.js r187 */",
    });
    const lines = [];
    const errors = [];
    const code = checkBundleSize({
      assetsDir: dir,
      log: (line) => lines.push(line),
      error: (line) => errors.push(line),
    });
    expect(code).toBe(0);
    expect(errors).toEqual([]);
    expect(lines[0]).toMatch(
      /^ok {2}index-abc\.js: \d+\.\d kB gzip \(budget 50 kB, \d+\.\d{2} kB left\)$/
    );
    expect(lines[1]).toMatch(
      /^ok {2}three-abc\.js: \d+\.\d kB gzip \(budget 148 kB, \d+\.\d{2} kB left\)$/
    );
    expect(lines[2]).toMatch(/^ {5}total JS: \d+\.\d kB gzip$/);
  });

  it("fails a chunk that exceeds its budget and reports the overrun", () => {
    const huge = randomBytes(80_000);
    const dir = writeAssets({
      "index-abc.js": huge,
      "three-abc.js": "/* three.js r187 */",
    });
    const gzKb = gzipKilobytes(Buffer.from(huge));
    expect(gzKb).toBeGreaterThan(BUDGETS_KB.app);

    const lines = [];
    const errors = [];
    const code = checkBundleSize({
      assetsDir: dir,
      log: (line) => lines.push(line),
      error: (line) => errors.push(line),
    });
    expect(code).toBe(1);
    expect(lines[0].startsWith("FAIL index-abc.js:")).toBe(true);
    expect(lines[0]).toContain("kB over");
    expect(errors[0]).toContain("budget exceeded");
  });
});

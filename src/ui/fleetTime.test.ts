import { describe, expect, it } from "vitest";
import { formatWhen } from "./fleetTime";

const CHICAGO_AFTERNOON = Date.UTC(2026, 11, 2, 16, 21);

describe("formatWhen", () => {
  it("prints a clock time in the visitor's zone with a short zone name", () => {
    const text = formatWhen(CHICAGO_AFTERNOON, "instant");
    const expected = new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(new Date(CHICAGO_AFTERNOON));
    expect(text).toBe(expected);

    const zone = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      timeZoneName: "short",
    })
      .formatToParts(new Date(CHICAGO_AFTERNOON))
      .find((part) => part.type === "timeZoneName")?.value;
    expect(zone).toBeTruthy();
    expect(text).toContain(zone);
  });

  it("uses a short label such as CST, not the UTC clock", () => {
    const text = formatWhen(CHICAGO_AFTERNOON, "instant", "America/Chicago");
    const zone = new Intl.DateTimeFormat(undefined, {
      timeZone: "America/Chicago",
      timeZoneName: "short",
    })
      .formatToParts(new Date(CHICAGO_AFTERNOON))
      .find((part) => part.type === "timeZoneName")?.value;
    expect(text).toContain("10:21");
    expect(text).not.toContain("4:21");
    expect(text).not.toContain("16:21");
    expect(zone).toBeTruthy();
    expect(text).toContain(zone);
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (locale === "en" || locale.startsWith("en-US")) {
      expect(text).toContain("CST");
      expect(text).toContain("AM");
    }
  });

  it("keeps a daily product on its UTC calendar day", () => {
    expect(formatWhen(Date.parse("2026-12-02T00:30:00Z"), "day")).toBe(
      "2 Dec 2026 UTC"
    );
    expect(formatWhen(Date.parse("2026-12-02T23:30:00Z"), "day")).toBe(
      "2 Dec 2026 UTC"
    );
  });
});

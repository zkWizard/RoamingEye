import { describe, expect, it } from "vitest";
import fixture from "./fixtures/irma-2017.snapshot.json";
import {
  classificationLabel,
  formatMovement,
  parseCyclonesBundle,
  parseNhcActiveStorm,
} from "./parse";

describe("parseCyclonesBundle", () => {
  it("reads Hurricane Irma from the archived fixture", () => {
    const bundle = parseCyclonesBundle(fixture);
    expect(bundle.storms).toHaveLength(1);
    const storm = bundle.storms[0]!;
    expect(storm.id).toBe("al112017");
    expect(storm.name).toBe("Irma");
    expect(storm.classification).toBe("HU");
    expect(storm.intensityKnots).toBe(125);
    expect(storm.pressureMb).toBe(941);
    expect(storm.lat).toBe(22.9);
    expect(storm.lon).toBe(-79.9);
    expect(storm.track?.coordinates.length).toBeGreaterThanOrEqual(2);
    expect(storm.cone?.coordinates[0]?.length).toBeGreaterThanOrEqual(4);
  });

  it("accepts an empty storm list", () => {
    const bundle = parseCyclonesBundle({
      generated: "2026-11-30T00:00:00.000Z",
      source: "nhc",
      storms: [],
    });
    expect(bundle.storms).toEqual([]);
  });

  it("rejects a malformed bundle", () => {
    expect(() => parseCyclonesBundle(null)).toThrow();
    expect(() =>
      parseCyclonesBundle({ generated: "", source: "nhc", storms: {} })
    ).toThrow();
  });
});

describe("parseNhcActiveStorm", () => {
  it("maps NHC CurrentStorms fields", () => {
    const row = {
      id: "al052024",
      name: "Ernesto",
      classification: "HU",
      intensity: 85,
      pressure: 970,
      latitude_numeric: 28.2,
      longitude_numeric: -72.1,
      movementDir: 340,
      movementSpeed: 12,
      lastUpdate: "2024-08-14T15:00:00.000Z",
    };
    const parsed = parseNhcActiveStorm(row);
    expect(parsed).toMatchObject({
      id: "al052024",
      name: "Ernesto",
      intensityKnots: 85,
      lat: 28.2,
      lon: -72.1,
    });
  });
});

describe("classificationLabel and movement", () => {
  it("turns HU into plain language", () => {
    expect(classificationLabel("HU")).toBe("Hurricane");
  });

  it("formats movement when both values exist", () => {
    expect(formatMovement(280, 9)).toBe("Toward the west, 9 miles an hour");
    expect(formatMovement(280, 9)).not.toMatch(/[—–]|kn|°/);
  });
});

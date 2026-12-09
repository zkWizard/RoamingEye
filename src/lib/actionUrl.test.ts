import { describe, expect, it } from "vitest";
import { PITCH_3D_DEG, PITCH_MAX_DEG } from "./cameraPose";
import { decodeViewState, encodeViewState } from "./viewState";
import {
  TILT_MAX_DEG,
  TILT_ON_DEG,
  actionNote,
  parseActionHash,
  readDoList,
  type ActionStep,
} from "./actionUrl";

function shape(step: ActionStep): unknown {
  if (!step.ok) return { ok: false, message: step.message };
  if (step.verb === "tilt") return { verb: "tilt", degrees: step.degrees };
  if (step.verb === "time") {
    return { verb: "time", year: step.year, month: step.month };
  }
  return { verb: step.verb, action: step.action };
}

describe("action link grammar", () => {
  const rows: Array<{ hash: string; steps: unknown[] | null }> = [
    {
      hash: "#do=layer:wind;look:nvg;fly:everest;tilt:60;time:2026-11",
      steps: [
        {
          verb: "layer",
          action: { type: "overlay", overlayId: "weather" },
        },
        { verb: "look", action: { type: "look", lookId: "night" } },
        {
          verb: "fly",
          action: { type: "fly-query", query: "everest" },
        },
        { verb: "tilt", degrees: 60 },
        { verb: "time", year: 2026, month: 11 },
      ],
    },
    {
      hash: "#layer=lst&t=2024-08&lat=-21.2&lon=55.7&alt=1.8&do=look:night",
      steps: [{ verb: "look", action: { type: "look", lookId: "night" } }],
    },
    { hash: "#layer=lst&t=2024-08", steps: null },
    { hash: "#do=", steps: [] },
    {
      hash: "#do=layer:wind;;look:noir",
      steps: [
        { verb: "layer", action: { type: "overlay", overlayId: "weather" } },
        { verb: "look", action: { type: "look", lookId: "noir" } },
      ],
    },
    {
      hash: "#do=layer:wind;nope:1;time:2026-11",
      steps: [
        { verb: "layer", action: { type: "overlay", overlayId: "weather" } },
        { ok: false, message: "Couldn't do nope." },
        { verb: "time", year: 2026, month: 11 },
      ],
    },
    {
      hash: "#do=layer:greenness",
      steps: [{ verb: "layer", action: { type: "layer", layerId: "ndvi" } }],
    },
    {
      hash: "#do=layer:Greenery",
      steps: [{ verb: "layer", action: { type: "layer", layerId: "ndvi" } }],
    },
    {
      hash: "#do=layer:Smoke%20%26%20dust%20in%20the%20air",
      steps: [{ verb: "layer", action: { type: "layer", layerId: "aerosol" } }],
    },
    {
      hash: "#do=layer:Smoke%20%26%20dust",
      steps: [{ verb: "layer", action: { type: "layer", layerId: "aerosol" } }],
    },
    {
      hash: "#do=layer:ndvi",
      steps: [{ verb: "layer", action: { type: "layer", layerId: "ndvi" } }],
    },
    {
      hash: "#do=layer:rain",
      steps: [{ verb: "layer", action: { type: "layer", layerId: "precip" } }],
    },
    {
      hash: "#do=layer:Snow%20%26%20ice",
      steps: [{ verb: "layer", action: { type: "layer", layerId: "snow" } }],
    },
    {
      hash: "#do=layer:Snow%20cover",
      steps: [{ verb: "layer", action: { type: "layer", layerId: "snow" } }],
    },
    {
      hash: "#do=layer:fires",
      steps: [
        { verb: "layer", action: { type: "overlay", overlayId: "fires" } },
      ],
    },
    {
      hash: "#do=layer:quakes",
      steps: [
        { verb: "layer", action: { type: "overlay", overlayId: "quakes" } },
      ],
    },
    {
      hash: "#do=layer:earthquakes",
      steps: [
        { verb: "layer", action: { type: "overlay", overlayId: "quakes" } },
      ],
    },
    {
      hash: "#do=layer:cyclones",
      steps: [
        { verb: "layer", action: { type: "overlay", overlayId: "cyclones" } },
      ],
    },
    {
      hash: "#do=layer:today-earth",
      steps: [
        {
          verb: "layer",
          action: { type: "overlay", overlayId: "today-earth" },
        },
      ],
    },
    {
      hash: "#do=layer:Today's%20Earth",
      steps: [
        {
          verb: "layer",
          action: { type: "overlay", overlayId: "today-earth" },
        },
      ],
    },
    {
      hash: "#do=layer:true%20colour",
      steps: [
        {
          verb: "layer",
          action: { type: "overlay", overlayId: "today-earth" },
        },
      ],
    },
    {
      hash: "#do=layer:true-color",
      steps: [
        {
          verb: "layer",
          action: { type: "overlay", overlayId: "today-earth" },
        },
      ],
    },
    {
      hash: "#do=layer:Weather%20now",
      steps: [
        { verb: "layer", action: { type: "overlay", overlayId: "weather" } },
      ],
    },
    {
      hash: "#do=layer:purple",
      steps: [{ ok: false, message: "Couldn't find that layer." }],
    },
    {
      hash: "#do=look:NVG",
      steps: [{ verb: "look", action: { type: "look", lookId: "night" } }],
    },
    {
      hash: "#do=look:natural",
      steps: [{ verb: "look", action: { type: "look", lookId: "natural" } }],
    },
    {
      hash: "#do=look:cinematic",
      steps: [{ verb: "look", action: { type: "finish", on: true } }],
    },
    {
      hash: "#do=look:purple",
      steps: [{ ok: false, message: "Couldn't use that look." }],
    },
    {
      hash: "#do=fly:New+York",
      steps: [
        { verb: "fly", action: { type: "fly-query", query: "New York" } },
      ],
    },
    {
      hash: "#do=fly:x",
      steps: [{ ok: false, message: "Couldn't find that place." }],
    },
    { hash: "#do=tilt:60", steps: [{ verb: "tilt", degrees: 60 }] },
    { hash: "#do=tilt:0", steps: [{ verb: "tilt", degrees: 0 }] },
    { hash: "#do=tilt:on", steps: [{ verb: "tilt", degrees: TILT_ON_DEG }] },
    { hash: "#do=tilt:80", steps: [{ verb: "tilt", degrees: 80 }] },
    {
      hash: "#do=tilt:81",
      steps: [{ ok: false, message: "Couldn't use that tilt." }],
    },
    {
      hash: "#do=tilt:abc",
      steps: [{ ok: false, message: "Couldn't use that tilt." }],
    },
    {
      hash: "#do=time:2026-11",
      steps: [{ verb: "time", year: 2026, month: 11 }],
    },
    {
      hash: "#do=time:2026-11-01",
      steps: [{ verb: "time", year: 2026, month: 11 }],
    },
    {
      hash: "#do=time:Nov+2026",
      steps: [{ verb: "time", year: 2026, month: 11 }],
    },
    { hash: "#do=time:2026", steps: [{ verb: "time", year: 2026, month: 1 }] },
    {
      hash: "#do=time:2026-13",
      steps: [{ ok: false, message: "Couldn't use that month." }],
    },
    {
      hash: "#do=orbit:here",
      steps: [{ verb: "orbit", action: { type: "orbit" } }],
    },
    {
      hash: "#do=orbit:Everest",
      steps: [{ verb: "orbit", action: { type: "orbit", query: "Everest" } }],
    },
    {
      hash: "#do=track:ISS",
      steps: [
        {
          verb: "track",
          action: { type: "satellite", noradId: 25544, name: "ISS" },
        },
      ],
    },
    {
      hash: "#do=track:space-station",
      steps: [
        {
          verb: "track",
          action: { type: "satellite", noradId: 25544, name: "ISS" },
        },
      ],
    },
    {
      hash: "#do=track:hubble",
      steps: [{ ok: false, message: "Couldn't follow that." }],
    },
    {
      hash: "#do=tilt",
      steps: [{ ok: false, message: "Couldn't do tilt." }],
    },
  ];

  it.each(rows)("$hash", ({ hash, steps }) => {
    const parsed = parseActionHash(hash);
    if (steps === null) {
      expect(parsed).toBeNull();
      return;
    }
    expect(parsed?.map(shape)).toEqual(steps);
  });

  it("keeps semicolons inside the do field", () => {
    expect(readDoList("#do=layer:wind;look:nvg&layer=lst")).toBe(
      "layer:wind;look:nvg"
    );
  });

  it("stops after eight steps and says the rest were left", () => {
    const hash = `#do=${Array.from({ length: 10 }, () => "look:noir").join(";")}`;
    const parsed = parseActionHash(hash);
    expect(parsed).toHaveLength(9);
    expect(parsed?.[8]).toMatchObject({
      ok: false,
      message: "Couldn't do the rest of the steps.",
    });
  });

  it("uses the same tilt limits as the camera", () => {
    expect(TILT_ON_DEG).toBe(PITCH_3D_DEG);
    expect(TILT_MAX_DEG).toBe(PITCH_MAX_DEG);
  });
});

describe("action note", () => {
  it.each([
    { messages: [], note: null },
    { messages: ["Couldn't do nope."], note: "Couldn't do nope." },
    {
      messages: ["Couldn't find that layer.", "Couldn't use that look."],
      note: "Couldn't do 2 steps in this link.",
    },
  ])("$note", ({ messages, note }) => {
    expect(actionNote(messages)).toBe(note);
  });
});

describe("share links stay share links", () => {
  it("still reads layer, month, and camera when do is present", () => {
    const hash =
      "#layer=lst&t=2024-08&lat=-21.2&lon=55.7&alt=1.8&do=look:nvg;tilt:60";
    expect(decodeViewState(hash)).toMatchObject({
      layer: "lst",
      month: { year: 2024, month: 8 },
      camera: { lat: -21.2, lon: 55.7, alt: 1.8 },
    });
  });

  it("does not write a do field into a share link", () => {
    const encoded = encodeViewState({
      layer: "ndvi",
      month: { year: 2026, month: 10 },
      look: "night",
    });
    expect(encoded.includes("do=")).toBe(false);
    expect(decodeViewState(`#${encoded}`)).toMatchObject({
      layer: "ndvi",
      month: { year: 2026, month: 10 },
      look: "night",
    });
  });
});

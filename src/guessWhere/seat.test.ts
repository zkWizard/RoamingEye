import { describe, expect, it } from "vitest";
import {
  desktopGuessPan,
  guessGlobeRadiusPx,
  phoneGuessAim,
  phoneGuessPan,
} from "./seat";

describe("guess where globe seat", () => {
  it("gives one desktop pan for a landing radius", () => {
    const landing = guessGlobeRadiusPx(45, 800, 3.25);
    const closer = guessGlobeRadiusPx(45, 800, 2.1);
    expect(closer).toBeGreaterThan(landing);
    const pan = desktopGuessPan(340, 1280, 800, landing);
    expect(pan).toBeLessThan(0);
    expect(desktopGuessPan(340, 1280, 800, landing)).toBe(pan);
  });

  it("centres the phone globe in the open band above the card", () => {
    const aim = phoneGuessAim(90, 520, 140);
    expect(aim).toBeGreaterThan(90 + 140);
    expect(aim).toBeLessThan(520 - 140);
    expect(phoneGuessPan(844, aim)).not.toBe(0);
  });
});

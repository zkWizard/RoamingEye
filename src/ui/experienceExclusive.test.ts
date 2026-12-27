import { afterEach, describe, expect, it } from "vitest";
import {
  claimExperience,
  closeExperiences,
  currentExperience,
  registerExperience,
  resetExperiences,
} from "./experienceExclusive";

afterEach(() => {
  resetExperiences();
});

describe("claimExperience", () => {
  it("leaves only one experience open when switching cards", () => {
    const open = new Set<string>();
    const mount = (id: "wonders" | "lights" | "guess"): void => {
      registerExperience(id, () => {
        open.delete(id);
      });
    };
    mount("wonders");
    mount("lights");
    mount("guess");

    const show = (id: "wonders" | "lights" | "guess"): void => {
      claimExperience(id);
      open.add(id);
    };

    show("wonders");
    expect([...open]).toEqual(["wonders"]);
    show("lights");
    expect([...open]).toEqual(["lights"]);
    expect(currentExperience()).toBe("lights");
    show("guess");
    expect([...open]).toEqual(["guess"]);
    expect(open.size).toBe(1);
  });

  it("closes every open card before a featured map takes the globe", () => {
    const open = new Set<string>();
    registerExperience("wonders", () => {
      open.delete("wonders");
    });
    registerExperience("happening", () => {
      open.delete("happening");
    });
    claimExperience("wonders");
    open.add("wonders");
    closeExperiences();
    expect([...open]).toEqual([]);
    expect(currentExperience()).toBeNull();
  });
});

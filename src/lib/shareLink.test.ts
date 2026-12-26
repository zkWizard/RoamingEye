import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canNativeShare,
  canSharePngFile,
  pageShareUrl,
  pngShareFile,
  shareOrCopy,
  sharePngFile,
  spotShareUrl,
  tourShareUrl,
  withPageSearch,
  wonderShareUrl,
} from "./shareLink";

const originalNavigator = globalThis.navigator;
const originalWindow = globalThis.window;
const originalLocation = globalThis.location;

function stubTouchShare(options: {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data: ShareData) => boolean;
  writeText?: (text: string) => Promise<void>;
  touch?: boolean;
}): {
  share: ReturnType<typeof vi.fn>;
  writeText: ReturnType<typeof vi.fn>;
} {
  const share = vi.fn(options.share ?? (async () => undefined));
  const writeText = vi.fn(options.writeText ?? (async () => undefined));
  const touch = options.touch ?? true;
  vi.stubGlobal("navigator", {
    share,
    canShare: options.canShare ?? (() => true),
    clipboard: { writeText },
  });
  vi.stubGlobal("window", {
    matchMedia: (query: string) => ({
      matches:
        touch &&
        (query.includes("max-width: 540px") ||
          query.includes("pointer: coarse")),
      media: query,
    }),
    prompt: vi.fn(),
    setTimeout: (fn: () => void) => {
      fn();
      return 0;
    },
  });
  return { share, writeText };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal("navigator", originalNavigator);
  if (originalWindow) vi.stubGlobal("window", originalWindow);
  if (originalLocation) vi.stubGlobal("location", originalLocation);
});

describe("share links", () => {
  it("builds a clean tour link and a clean wonder link", () => {
    expect(tourShareUrl("ring-of-fire")).toContain("#tour=ring-of-fire");
    expect(wonderShareUrl("grand-canyon")).toContain("#wonder=grand-canyon");
    expect(pageShareUrl("tour=great-rivers")).toContain("#tour=great-rivers");
  });

  it("puts the tapped spot in the What's here link, not the camera at 0,0", () => {
    const url = spotShareUrl(
      -18.29,
      5.59,
      "#layer=ndvi&t=2026-11&lat=0.00&lon=0.00&alt=4.78"
    );
    expect(url).toContain("lat=-18.2900");
    expect(url).toContain("lon=5.5900");
    expect(url).not.toContain("lat=0.00");
    expect(url).not.toContain("lon=0.00");
    expect(url).toContain("alt=4.78");
    expect(url).toContain("layer=ndvi");
  });

  it("keeps a page query string on a share link", () => {
    vi.stubGlobal("location", {
      origin: "https://roamingeye.org",
      pathname: "/",
      search: "?aurora=1",
      hash: "",
    });
    expect(pageShareUrl("tour=ring-of-fire")).toBe(
      "https://roamingeye.org/?aurora=1#tour=ring-of-fire"
    );
    expect(withPageSearch("https://roamingeye.org/#layer=ndvi")).toBe(
      "https://roamingeye.org/?aurora=1#layer=ndvi"
    );
  });
});

describe("navigator.share", () => {
  it("uses the phone share sheet on a touch screen", async () => {
    const { share, writeText } = stubTouchShare({});
    await expect(
      shareOrCopy("https://roamingeye.org/#lat=1", "Share this spot")
    ).resolves.toBe("shared");
    expect(share).toHaveBeenCalledWith({
      title: "Share this spot",
      text: "Share this spot",
      url: "https://roamingeye.org/#lat=1",
    });
    expect(writeText).not.toHaveBeenCalled();
  });

  it("keeps the page query string on a phone share", async () => {
    vi.stubGlobal("location", {
      origin: "https://roamingeye.org",
      pathname: "/",
      search: "?aurora=1",
      hash: "",
    });
    const { share } = stubTouchShare({});
    await expect(
      shareOrCopy("https://roamingeye.org/#lat=1", "Share this spot")
    ).resolves.toBe("shared");
    expect(share).toHaveBeenCalledWith({
      title: "Share this spot",
      text: "Share this spot",
      url: "https://roamingeye.org/?aurora=1#lat=1",
    });
  });

  it("ignores a cancelled share sheet and does not copy", async () => {
    const abort = Object.assign(new Error("cancel"), { name: "AbortError" });
    const { writeText } = stubTouchShare({
      share: async () => {
        throw abort;
      },
    });
    await expect(
      shareOrCopy("https://roamingeye.org/#lat=1", "Share this spot")
    ).resolves.toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies the link on a desktop even when navigator.share exists", async () => {
    const { share, writeText } = stubTouchShare({ touch: false });
    expect(canNativeShare()).toBe(false);
    await expect(
      shareOrCopy("https://roamingeye.org/#lat=1", "Share view")
    ).resolves.toBe("copied");
    expect(share).not.toHaveBeenCalled();
    expect(writeText).toHaveBeenCalledWith("https://roamingeye.org/#lat=1");
  });

  it("opens a prompt when the clipboard is blocked", async () => {
    const prompt = vi.fn();
    vi.stubGlobal("navigator", {
      clipboard: {
        writeText: async () => {
          throw new Error("blocked");
        },
      },
    });
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: false }),
      prompt,
    });
    await expect(
      shareOrCopy("https://roamingeye.org/#lat=1", "Share view")
    ).resolves.toBe("prompted");
    expect(prompt).toHaveBeenCalledWith(
      "Copy this link:",
      "https://roamingeye.org/#lat=1"
    );
  });

  it("falls back to the clipboard when the share sheet is missing", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: true }),
      prompt: vi.fn(),
    });
    await expect(
      shareOrCopy("https://roamingeye.org/#lat=1", "Share view")
    ).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith("https://roamingeye.org/#lat=1");
  });

  it("shares a postcard PNG when the phone can share files", async () => {
    const { share } = stubTouchShare({
      canShare: (data) => Array.isArray(data.files) && data.files.length === 1,
    });
    const blob = new Blob(["png"], { type: "image/png" });
    const file = pngShareFile(blob, "earth.png");
    expect(canSharePngFile(file)).toBe(true);
    await expect(sharePngFile(blob, "earth.png", "Earth")).resolves.toBe(
      "shared"
    );
    expect(share).toHaveBeenCalledOnce();
  });

  it("treats a cancelled postcard share as cancelled", async () => {
    const abort = Object.assign(new Error("cancel"), { name: "AbortError" });
    stubTouchShare({
      share: async () => {
        throw abort;
      },
    });
    const blob = new Blob(["png"], { type: "image/png" });
    await expect(sharePngFile(blob, "earth.png", "Earth")).resolves.toBe(
      "cancelled"
    );
  });

  it("reports unsupported when the phone cannot share files", async () => {
    stubTouchShare({ canShare: () => false });
    const blob = new Blob(["png"], { type: "image/png" });
    await expect(sharePngFile(blob, "earth.png", "Earth")).resolves.toBe(
      "unsupported"
    );
  });
});

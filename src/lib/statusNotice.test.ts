import { describe, expect, it } from "vitest";
import {
  STATUS_NOTICE_GAP,
  statusNoticeBottom,
  statusNoticeLimit,
} from "./statusNotice";

describe("statusNoticeLimit", () => {
  it("sits on the dock when nothing else occupies the lower band", () => {
    expect(
      statusNoticeLimit({
        viewportHeight: 800,
        dockTop: 574,
        boxes: [],
      })
    ).toBe(574);
  });

  it("rises above Then and Now chips parked over the dock", () => {
    expect(
      statusNoticeLimit({
        viewportHeight: 800,
        dockTop: 574,
        boxes: [
          { top: 543, bottom: 584 },
          { top: 543, bottom: 584 },
        ],
      })
    ).toBe(543);
  });

  it("ignores phone chips that sit in the upper half", () => {
    expect(
      statusNoticeLimit({
        viewportHeight: 844,
        dockTop: 636,
        boxes: [{ top: 178, bottom: 219 }],
      })
    ).toBe(636);
  });

  it("rises above a phone story caption sitting on the dock", () => {
    expect(
      statusNoticeLimit({
        viewportHeight: 844,
        dockTop: 636,
        boxes: [
          { top: 178, bottom: 219 },
          { top: 514, bottom: 629 },
        ],
      })
    ).toBe(514);
  });
});

describe("statusNoticeBottom", () => {
  it("adds the gap above the measured ceiling", () => {
    expect(statusNoticeBottom({ viewportHeight: 800, limitTop: 543 })).toBe(
      800 - 543 + STATUS_NOTICE_GAP
    );
  });

  it("never drops the stack into the floor gap", () => {
    expect(
      statusNoticeBottom({ viewportHeight: 800, limitTop: 800, gap: 12 })
    ).toBe(12);
  });
});

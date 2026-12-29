import { describe, expect, it } from "vitest";
import { pickSheetSnap, sheetHeightFor, sheetHeights } from "../lib/sheet";

describe("sheetHeights", () => {
  it("splits a phone viewport into peek, mid and expanded heights", () => {
    const heights = sheetHeights(844);
    expect(heights).toEqual({ peek: 216, mid: 490, expanded: 780 });
    expect(sheetHeightFor("mid", 844)).toBe(490);
    expect(sheetHeightFor("expanded", 844)).toBe(844 - 64);
  });

  it("keeps the drawer within a short viewport", () => {
    const heights = sheetHeights(390);
    expect(heights.expanded).toBe(326);
    expect(heights.peek).toBe(195);
    expect(heights.mid).toBeGreaterThanOrEqual(heights.peek);
    expect(heights.mid).toBeLessThanOrEqual(heights.expanded);
  });

  it("never produces negative or out-of-order heights", () => {
    for (const height of [1, 120, 200, 568, 667, 844, 1200]) {
      const heights = sheetHeights(height);
      expect(heights.expanded).toBeGreaterThanOrEqual(0);
      expect(heights.peek).toBeGreaterThanOrEqual(0);
      expect(heights.peek).toBeLessThanOrEqual(heights.mid);
      expect(heights.mid).toBeLessThanOrEqual(heights.expanded);
    }
  });
});

describe("pickSheetSnap", () => {
  const heights = sheetHeights(844);

  it("settles on the nearest snap for a slow release", () => {
    expect(pickSheetSnap(heights, 300, 0)).toBe("peek");
    expect(pickSheetSnap(heights, 600, 0)).toBe("mid");
    expect(pickSheetSnap(heights, 760, 0)).toBe("expanded");
    expect(pickSheetSnap(heights, heights.mid, 0)).toBe("mid");
  });

  it("jumps to the next snap in the flick direction", () => {
    expect(pickSheetSnap(heights, 260, 1)).toBe("mid");
    expect(pickSheetSnap(heights, 520, 1)).toBe("expanded");
    expect(pickSheetSnap(heights, 760, 1)).toBe("expanded");
    expect(pickSheetSnap(heights, 470, -1)).toBe("peek");
    expect(pickSheetSnap(heights, 700, -1)).toBe("mid");
    expect(pickSheetSnap(heights, 240, -1)).toBe("peek");
  });

  it("ignores slow drags at the exact flick threshold", () => {
    expect(pickSheetSnap(heights, 260, 0.45)).toBe("peek");
    expect(pickSheetSnap(heights, 260, 0.45, 0.5)).toBe("peek");
  });
});

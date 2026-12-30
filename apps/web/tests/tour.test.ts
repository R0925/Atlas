import { describe, expect, it } from "vitest";
import { shouldShowTour, tourStorageKey } from "../lib/tour";

describe("tour", () => {
  it("scopes the first-run flag to the signed-in account", () => {
    expect(tourStorageKey("user-a")).not.toBe(tourStorageKey("user-b"));
    expect(tourStorageKey("user-a")).toContain("user-a");
  });

  it("shows on first visit and hides once completed", () => {
    expect(shouldShowTour(null, 0)).toBe(true);
    expect(shouldShowTour("1", 0)).toBe(false);
  });

  it("replays on request even after completion", () => {
    expect(shouldShowTour("1", 1)).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { routeDistanceKm, sortTrips, tripDurationDays, type Trip } from "@atlas/shared";
import {
  cx,
  formatCoordinates,
  formatDate,
  formatNumber,
  formatRating,
  pluralize,
  roundCoordinate,
} from "../lib/format";

describe("cx", () => {
  it("joins truthy class names and drops empty values", () => {
    expect(cx("flex", false, undefined, null, "gap-2")).toBe("flex gap-2");
  });
});

describe("formatCoordinates", () => {
  it("formats northern and eastern hemispheres", () => {
    expect(formatCoordinates(35.0116, 135.7681)).toBe("35.01° N, 135.77° E");
  });

  it("formats southern and western hemispheres", () => {
    expect(formatCoordinates(-33.8688, -151.2093, 3)).toBe("33.869° S, 151.209° W");
  });

  it("treats zero as northern and eastern", () => {
    expect(formatCoordinates(0, 0, 1)).toBe("0.0° N, 0.0° E");
  });

  it("formats Persian coordinates with Persian digits and compass words", () => {
    expect(formatCoordinates(35.0116, 135.7681, 2, "fa")).toBe("۳۵٫۰۱° شمالی، ۱۳۵٫۷۷° شرقی");
    expect(formatCoordinates(-33.8688, -151.2093, 3, "fa")).toBe("۳۳٫۸۶۹° جنوبی، ۱۵۱٫۲۰۹° غربی");
  });
});

describe("formatNumber", () => {
  it("uses locale-aware digits and separators", () => {
    expect(formatNumber(1234.5)).toBe("1,234.5");
    expect(formatNumber(1234.5, "fa")).toBe("۱٬۲۳۴٫۵");
    expect(formatNumber(4, "fa", { minimumFractionDigits: 1, maximumFractionDigits: 1 })).toBe("۴٫۰");
  });
});

describe("formatRating", () => {
  it("always shows one decimal in the locale's digits", () => {
    expect(formatRating(4)).toBe("4.0");
    expect(formatRating(4.5, "fa")).toBe("۴٫۵");
  });
});

describe("formatDate", () => {
  it("formats ISO timestamps in a readable journal style", () => {
    expect(formatDate("2026-03-03T10:00:00.000Z")).toBe("Mar 3, 2026");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatDate("not-a-date")).toBe("");
  });

  it("formats dates in the Persian calendar with Persian digits", () => {
    expect(formatDate("2026-03-03T10:00:00.000Z", "fa")).toBe("۱۲ اسفند ۱۴۰۴");
  });
});

describe("roundCoordinate", () => {
  it("rounds to six decimal places", () => {
    expect(roundCoordinate(35.0116363)).toBe(35.011636);
    expect(roundCoordinate(-0.0000004)).toBe(-0);
  });
});

describe("pluralize", () => {
  it("uses the singular form for one and the plural otherwise", () => {
    expect(pluralize(1, "place")).toBe("place");
    expect(pluralize(0, "place")).toBe("places");
    expect(pluralize(3, "country", "countries")).toBe("countries");
  });
});

describe("trip helpers", () => {
  const base = {
    notes: "",
    startDate: null,
    endDate: null,
    placeIds: [],
    cover: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  } satisfies Omit<Trip, "id" | "name">;

  it("sorts dated chapters newest first and falls back to creation time", () => {
    const trips: Trip[] = [
      { ...base, id: "a", name: "Undated", createdAt: "2026-05-01T00:00:00.000Z" },
      { ...base, id: "b", name: "Old", startDate: "2025-06-01", createdAt: "2025-01-01T00:00:00.000Z" },
      { ...base, id: "c", name: "New", startDate: "2026-03-24", createdAt: "2025-02-01T00:00:00.000Z" },
      { ...base, id: "d", name: "Undated newer", createdAt: "2026-06-01T00:00:00.000Z" },
    ];
    expect(sortTrips(trips).map((trip) => trip.id)).toEqual(["c", "b", "d", "a"]);
  });

  it("counts inclusive trip days", () => {
    expect(tripDurationDays("2026-03-24", "2026-04-05")).toBe(13);
    expect(tripDurationDays("2026-03-24", "2026-03-24")).toBe(1);
    expect(tripDurationDays("2026-03-24", null)).toBeNull();
    expect(tripDurationDays("2026-04-05", "2026-03-24")).toBeNull();
  });

  it("measures route distance along ordered stops", () => {
    const paris = { lat: 48.8566, lng: 2.3522 };
    const london = { lat: 51.5072, lng: -0.1276 };
    expect(routeDistanceKm([paris])).toBe(0);
    expect(routeDistanceKm([paris, london])).toBeGreaterThan(320);
    expect(routeDistanceKm([paris, london])).toBeLessThan(360);
  });
});

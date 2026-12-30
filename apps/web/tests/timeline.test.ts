import { describe, expect, it } from "vitest";
import type { Place, Trip } from "@atlas/shared";
import {
  buildTimeline,
  formatTimelineDay,
  formatTimelineMonth,
  timelineExcerpt,
  tripTimelineDate,
} from "../lib/timeline";

function place(overrides: Partial<Place> & Pick<Place, "id">): Place {
  return {
    name: "Kyoto",
    country: "Japan",
    category: "culture",
    status: "visited",
    notes: "",
    lat: 35,
    lng: 135,
    rating: 5,
    createdAt: "2026-05-12T10:00:00.000Z",
    updatedAt: "2026-05-12T10:00:00.000Z",
    ...overrides,
  };
}

function trip(overrides: Partial<Trip> & Pick<Trip, "id">): Trip {
  return {
    name: "Japan spring",
    notes: "",
    startDate: "2026-04-02",
    endDate: "2026-04-12",
    placeIds: [],
    cover: null,
    createdAt: "2026-03-15T09:00:00.000Z",
    updatedAt: "2026-03-15T09:00:00.000Z",
    ...overrides,
  };
}

describe("buildTimeline", () => {
  it("merges places and chapters newest first and groups them by month", () => {
    const groups = buildTimeline(
      [
        place({ id: "p1", createdAt: "2026-05-12T10:00:00.000Z" }),
        place({ id: "p2", createdAt: "2026-04-20T10:00:00.000Z" }),
      ],
      [trip({ id: "t1", startDate: "2026-04-02", endDate: "2026-04-12" })],
    );

    expect(groups.map((group) => group.key)).toEqual(["2026-05", "2026-04"]);
    expect(groups[0]?.entries.map((entry) => entry.key)).toEqual(["place:p1"]);
    expect(groups[1]?.entries.map((entry) => entry.key)).toEqual(["place:p2", "trip:t1"]);
  });

  it("files chapters under their start date, then end date, then creation date", () => {
    expect(tripTimelineDate(trip({ id: "t", startDate: "2026-04-02", endDate: "2026-04-12" }))).toBe("2026-04-02");
    expect(tripTimelineDate(trip({ id: "t", startDate: null, endDate: "2026-04-12" }))).toBe("2026-04-12");
    expect(tripTimelineDate(trip({ id: "t", startDate: null, endDate: null, createdAt: "2026-01-01T00:00:00.000Z" }))).toBe(
      "2026-01-01T00:00:00.000Z",
    );
  });

  it("skips entries with invalid dates", () => {
    const groups = buildTimeline([place({ id: "bad", createdAt: "not-a-date" })], []);
    expect(groups).toEqual([]);
  });
});

describe("timeline formatting", () => {
  it("formats month and day labels for English and Persian", () => {
    const timestamp = Date.parse("2026-05-12T10:00:00.000Z");
    expect(formatTimelineMonth(timestamp, "en")).toBe("May 2026");
    expect(formatTimelineDay(timestamp, "en")).toBe("May 12");
    expect(formatTimelineMonth(timestamp, "fa")).toContain("۱۴۰۵");
  });

  it("flattens markdown-style notes into a readable excerpt", () => {
    const excerpt = timelineExcerpt("# Day one\n\n## Morning\n- [x] Tea at **Kiyomizu**\n> Quiet and green");
    expect(excerpt).toBe("Day one · Morning · Tea at Kiyomizu · Quiet and green");
    expect(excerpt).not.toContain("#");
    expect(timelineExcerpt("a".repeat(30), 12)).toBe(`${"a".repeat(11)}…`);
  });
});

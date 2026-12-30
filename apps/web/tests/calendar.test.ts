import { describe, expect, it } from "vitest";
import { calendarDateToIso, isoToCalendarDate } from "../lib/calendar";

describe("date picker calendar helpers", () => {
  it("round-trips Gregorian ISO dates in LTR mode", () => {
    const date = isoToCalendarDate("2026-03-24", false);
    expect(date).toBeDefined();
    expect(date?.year).toBe(2026);
    expect(date?.month.number).toBe(3);
    expect(date?.day).toBe(24);
    expect(calendarDateToIso(date)).toBe("2026-03-24");
  });

  it("shows the same civil day in the Jalali calendar in RTL mode", () => {
    const date = isoToCalendarDate("2026-03-24", true);
    expect(date).toBeDefined();
    expect(date?.year).toBe(1405);
    expect(date?.month.number).toBe(1);
    expect(date?.day).toBe(4);
    expect(calendarDateToIso(date)).toBe("2026-03-24");
  });

  it("handles the Jalali new year boundary", () => {
    const date = isoToCalendarDate("2026-03-21", true);
    expect(date?.year).toBe(1405);
    expect(date?.month.number).toBe(1);
    expect(date?.day).toBe(1);
    expect(calendarDateToIso(date)).toBe("2026-03-21");
  });

  it("returns empty values for missing or malformed dates", () => {
    expect(isoToCalendarDate("", true)).toBeUndefined();
    expect(isoToCalendarDate("not-a-date", false)).toBeUndefined();
    expect(calendarDateToIso(null)).toBe("");
    expect(calendarDateToIso(undefined)).toBe("");
  });
});

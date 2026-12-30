import type { Place, Trip } from "@atlas/shared";
import { LOCALE_META, type Locale } from "./i18n/config";

interface TimelineBase {
  /** Stable key for rendering. */
  key: string;
  /** Calendar date or ISO timestamp the entry is filed under. */
  date: string;
  timestamp: number;
}

export type TimelineEntry =
  | (TimelineBase & { kind: "place"; place: Place })
  | (TimelineBase & { kind: "trip"; trip: Trip });

export interface TimelineGroup {
  /** UTC `YYYY-MM` key used for grouping. */
  key: string;
  /** Timestamp of the newest entry in the group, used for its heading. */
  timestamp: number;
  entries: TimelineEntry[];
}

function parseTimestamp(value: string): number | null {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : timestamp;
}

function monthKey(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Chapters are filed under their trip start date, falling back to end date or creation time. */
export function tripTimelineDate(trip: Pick<Trip, "startDate" | "endDate" | "createdAt">): string {
  return trip.startDate ?? trip.endDate ?? trip.createdAt;
}

/**
 * Merges places and chapters into one reverse-chronological journal, grouped by month.
 * Places use the day they were added; chapters use their travel date when set.
 */
export function buildTimeline(places: readonly Place[], trips: readonly Trip[]): TimelineGroup[] {
  const entries: TimelineEntry[] = [];

  for (const place of places) {
    const timestamp = parseTimestamp(place.createdAt);
    if (timestamp === null) continue;
    entries.push({ kind: "place", key: `place:${place.id}`, date: place.createdAt, timestamp, place });
  }

  for (const trip of trips) {
    const date = tripTimelineDate(trip);
    const timestamp = parseTimestamp(date);
    if (timestamp === null) continue;
    entries.push({ kind: "trip", key: `trip:${trip.id}`, date, timestamp, trip });
  }

  entries.sort((a, b) => b.timestamp - a.timestamp || a.key.localeCompare(b.key));

  const groups: TimelineGroup[] = [];
  const byMonth = new Map<string, TimelineGroup>();
  for (const entry of entries) {
    const key = monthKey(entry.timestamp);
    let group = byMonth.get(key);
    if (!group) {
      group = { key, timestamp: entry.timestamp, entries: [] };
      byMonth.set(key, group);
      groups.push(group);
    }
    group.entries.push(entry);
  }

  return groups;
}

export function formatTimelineMonth(timestamp: number, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_META[locale].intlLocale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(timestamp));
}

export function formatTimelineDay(timestamp: number, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_META[locale].intlLocale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(timestamp));
}

/** Turns block-based field notes into a single line of readable preview text. */
export function timelineExcerpt(notes: string, maxLength = 120): string {
  const text = notes
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s+/, "")
        .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/, "")
        .replace(/^\s*(?:[-*+]|\d+\.)\s+/, "")
        .replace(/^\s*>\s?/, "")
        .replace(/[*_`~]/g, "")
        .trim(),
    )
    .filter(Boolean)
    .join(" · ");

  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

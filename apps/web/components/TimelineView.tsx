"use client";

import { useMemo } from "react";
import {
  CATEGORY_META,
  type Place,
  type Trip,
} from "@atlas/shared";
import { BookOpen, CalendarDays, CloudOff, RotateCcw, Star, WifiOff } from "lucide-react";
import { CategoryIcon } from "./CategoryIcon";
import { TripCover } from "./TripCover";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import {
  buildTimeline,
  formatTimelineDay,
  formatTimelineMonth,
  timelineExcerpt,
  type TimelineEntry,
} from "@/lib/timeline";
import { STATUS_STYLES } from "@/lib/ui";

interface TimelineViewProps {
  places: Place[];
  trips: Trip[];
  selectedId: string | null;
  selectedTripId: string | null;
  loading: boolean;
  error: string | null;
  tripsLoading: boolean;
  tripsError: string | null;
  onSelect: (place: Place) => void;
  onSelectTrip: (trip: Trip) => void;
  onRetry: () => void;
  onRetryTrips: () => void;
}

function Tape({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "pointer-events-none absolute top-0 h-3.5 w-12 -translate-y-1/2 border border-ochre/25 bg-ochre/25 shadow-[0_1px_2px_rgba(28,42,36,0.12)]",
        className,
      )}
    />
  );
}

function PlaceEntryCard({
  place,
  date,
  timestamp,
  selected,
  onSelect,
}: {
  place: Place;
  date: string;
  timestamp: number;
  selected: boolean;
  onSelect: (place: Place) => void;
}) {
  const { t, locale, formatRating } = useI18n();
  const meta = CATEGORY_META[place.category];
  const status = STATUS_STYLES[place.status];
  const excerpt = timelineExcerpt(place.notes);

  return (
    <button
      type="button"
      onClick={() => onSelect(place)}
      aria-pressed={selected}
      className={cx(
        "atlas-timeline-card group relative block w-full rounded-[18px] border p-3.5 text-start transition-[background-color,border-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/50",
        selected
          ? "border-forest/35 shadow-[0_14px_30px_-22px_rgba(28,42,36,0.6)] ring-1 ring-forest/15"
          : "border-line/80 hover:-translate-y-px hover:border-line-strong hover:shadow-[0_14px_28px_-24px_rgba(28,42,36,0.5)]",
      )}
    >
      <Tape className="start-6" />

      <span className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-[0.13em] text-muted/75">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
          {formatTimelineDay(timestamp, locale)}
        </span>
        <span
          className={cx(
            "inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[9px] font-extrabold tracking-[0.08em]",
            status.pill,
          )}
        >
          <span className={cx("h-1.5 w-1.5 rounded-full", status.dot)} />
          {t(`status.${place.status}.label`)}
        </span>
      </span>

      <span className="mt-2.5 flex items-start gap-2.5">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px]"
          style={{ backgroundColor: meta.softColor, color: meta.color }}
        >
          <CategoryIcon category={place.category} className="h-[18px] w-[18px]" strokeWidth={2.1} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[19px] font-semibold leading-tight tracking-[-0.01em] text-ink">
            {place.name}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
            <span className="truncate">{place.country || t("common.somewhere")}</span>
            <span className="text-line-strong" aria-hidden="true">
              ·
            </span>
            <span className="shrink-0">{t(`category.${place.category}.short`)}</span>
            {place.rating ? (
              <span className="ms-auto inline-flex shrink-0 items-center gap-0.5 font-bold text-[#9A6A16]">
                <Star className="h-3 w-3 fill-current" strokeWidth={0} />
                {formatRating(place.rating)}
              </span>
            ) : null}
          </span>
        </span>
      </span>

      {excerpt ? (
        <span
          dir="auto"
          className="mt-2.5 block border-s-2 border-ochre/45 ps-2.5 text-[12px] italic leading-relaxed text-muted/85 line-clamp-3"
        >
          {excerpt}
        </span>
      ) : null}
      <span className="sr-only">{date}</span>
    </button>
  );
}

function TripEntryCard({
  trip,
  timestamp,
  selected,
  onSelect,
}: {
  trip: Trip;
  timestamp: number;
  selected: boolean;
  onSelect: (trip: Trip) => void;
}) {
  const { t, locale, count, formatDate } = useI18n();
  const dates = (() => {
    if (trip.startDate && trip.endDate) {
      if (trip.startDate === trip.endDate) return formatDate(trip.startDate);
      return t("trip.dateRange", { start: formatDate(trip.startDate), end: formatDate(trip.endDate) });
    }
    if (trip.startDate) return formatDate(trip.startDate);
    if (trip.endDate) return formatDate(trip.endDate);
    return formatTimelineDay(timestamp, locale);
  })();

  return (
    <button
      type="button"
      onClick={() => onSelect(trip)}
      aria-pressed={selected}
      aria-label={t("sidebar.tripCardAria", { name: trip.name })}
      className={cx(
        "atlas-timeline-card group relative block w-full overflow-hidden rounded-[18px] border text-start transition-[background-color,border-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/50",
        selected
          ? "border-forest/35 shadow-[0_16px_34px_-24px_rgba(28,42,36,0.6)] ring-1 ring-forest/15"
          : "border-line/80 hover:-translate-y-px hover:border-line-strong hover:shadow-[0_14px_28px_-24px_rgba(28,42,36,0.5)]",
      )}
    >
      <span className="relative block h-24 w-full overflow-hidden">
        <TripCover
          trip={trip}
          sizes="(max-width: 1023px) 100vw, 436px"
          className="absolute inset-0 transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <span
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(12,28,22,0.05)_20%,rgba(12,28,22,0.62)_100%)]"
          aria-hidden="true"
        />
        <Tape className="start-7 z-10 rotate-[-2deg]" />
        <span className="absolute inset-x-3 bottom-2 flex items-end justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-cream/85" strokeWidth={2.3} aria-hidden="true" />
            <span className="truncate font-display text-[19px] font-semibold leading-tight tracking-[-0.015em] text-cream [text-shadow:0_2px_12px_rgba(0,0,0,0.35)]">
              {trip.name}
            </span>
          </span>
          <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-[9.5px] font-extrabold tabular-nums text-cream ring-1 ring-white/25 backdrop-blur-sm">
            {count(trip.placeIds.length, "trip.stopsCount.one", "trip.stopsCount.other")}
          </span>
        </span>
      </span>
      <span className="flex items-center gap-1.5 px-3 py-2.5 text-[11.5px] font-bold text-muted">
        <CalendarDays className="h-3 w-3 shrink-0 text-muted/70" strokeWidth={2.3} aria-hidden="true" />
        <span className="truncate">{dates}</span>
      </span>
      {trip.notes ? (
        <span
          dir="auto"
          className="block truncate px-3 pb-2.5 text-[11.5px] leading-relaxed text-muted/75"
        >
          {timelineExcerpt(trip.notes, 90)}
        </span>
      ) : null}
    </button>
  );
}

function TimelineEntryCard({
  entry,
  selected,
  onSelect,
  onSelectTrip,
}: {
  entry: TimelineEntry;
  selected: boolean;
  onSelect: (place: Place) => void;
  onSelectTrip: (trip: Trip) => void;
}) {
  if (entry.kind === "place") {
    return (
      <PlaceEntryCard
        place={entry.place}
        date={entry.date}
        timestamp={entry.timestamp}
        selected={selected}
        onSelect={onSelect}
      />
    );
  }
  return (
    <TripEntryCard
      trip={entry.trip}
      timestamp={entry.timestamp}
      selected={selected}
      onSelect={onSelectTrip}
    />
  );
}

function TimelineSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="animate-pulse rounded-[18px] border border-line/70 bg-white/50 p-3.5">
          <div className="h-2.5 w-24 rounded-full bg-sand/70" />
          <div className="mt-3 flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-[12px] bg-sand/70" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-1/2 rounded-full bg-sand/80" />
              <div className="h-2.5 w-2/3 rounded-full bg-sand/55" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Scrapbook-style chronological journal of places and chapters, grouped by month and year. */
export function TimelineView({
  places,
  trips,
  selectedId,
  selectedTripId,
  loading,
  error,
  tripsLoading,
  tripsError,
  onSelect,
  onSelectTrip,
  onRetry,
  onRetryTrips,
}: TimelineViewProps) {
  const { t, locale, count, formatNumber } = useI18n();
  const groups = useMemo(() => buildTimeline(places, trips), [places, trips]);
  const pending = loading || tripsLoading;
  const loadError = error ?? tripsError;

  if (pending && groups.length === 0) return <TimelineSkeleton />;

  if (loadError && groups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line-strong bg-paper/50 px-6 py-10 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coral/10 text-coral">
          <WifiOff className="h-5 w-5" strokeWidth={2.1} />
        </span>
        <p className="mt-4 font-display text-[19px] font-semibold text-ink">{t("sidebar.errorTitle")}</p>
        <p className="mt-1.5 max-w-[240px] text-[12.5px] leading-relaxed text-muted">{loadError}</p>
        <button
          type="button"
          onClick={() => {
            if (error) onRetry();
            if (tripsError) onRetryTrips();
          }}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[12px] font-bold text-cream transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.5} />
          {t("sidebar.tryAgain")}
        </button>
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line-strong bg-paper/50 px-6 py-10 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage text-forest">
          <CloudOff className="h-5 w-5" strokeWidth={2.1} />
        </span>
        <p className="mt-4 font-display text-[19px] font-semibold text-ink">{t("timeline.emptyTitle")}</p>
        <p className="mt-1.5 max-w-[250px] text-[12.5px] leading-relaxed text-muted">
          {t("timeline.emptyBody")}
        </p>
      </div>
    );
  }

  return (
    <div role="feed" aria-label={t("timeline.aria")} className="relative ps-6">
      <span
        aria-hidden="true"
        className="absolute bottom-3 start-[9px] top-2 w-px bg-gradient-to-b from-line-strong via-line to-transparent"
      />

      {groups.map((group) => (
        <section key={group.key} aria-label={formatTimelineMonth(group.timestamp, locale)} className="relative mb-6 last:mb-0">
          <div className="relative mb-2.5 flex items-center gap-2">
            <span
              aria-hidden="true"
              className="absolute -start-[21px] flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-ochre/60 bg-cream shadow-[0_0_0_3px_var(--color-cream)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-coral" />
            </span>
            <h3 className="font-display text-[18px] font-semibold tracking-[-0.01em] text-ink">
              {formatTimelineMonth(group.timestamp, locale)}
            </h3>
            <span className="ms-auto rounded-full border border-line/80 bg-paper/70 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-muted/80">
              {count(group.entries.length, "timeline.entriesCount.one", "timeline.entriesCount.other")}
            </span>
          </div>

          <div className="space-y-3">
            {group.entries.map((entry) => (
              <TimelineEntryCard
                key={entry.key}
                entry={entry}
                selected={entry.kind === "place" ? selectedId === entry.place.id : selectedTripId === entry.trip.id}
                onSelect={onSelect}
                onSelectTrip={onSelectTrip}
              />
            ))}
          </div>
        </section>
      ))}

      <p className="sr-only" aria-live="polite">
        {t("timeline.countSummary", {
          count: formatNumber(places.length + trips.length),
        })}
      </p>
    </div>
  );
}

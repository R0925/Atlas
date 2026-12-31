"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  CATEGORY_META,
  type Place,
  type Trip,
} from "@atlas/shared";
import {
  BookOpen,
  CalendarDays,
  Check,
  CloudOff,
  MapPin,
  RotateCcw,
  Sparkles,
  Star,
  WifiOff,
} from "lucide-react";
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
        "pointer-events-none absolute top-0 h-4 w-14 -translate-y-1/2 border border-ochre/25 bg-ochre/25 shadow-[0_1px_2px_rgba(28,42,36,0.12)] lg:h-3.5 lg:w-12",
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
  const StatusIcon = place.status === "dreaming" ? Sparkles : place.status === "planned" ? CalendarDays : Check;
  const excerpt = timelineExcerpt(place.notes);

  return (
    <button
      type="button"
      onClick={() => onSelect(place)}
      aria-pressed={selected}
      className={cx(
        "atlas-timeline-card group relative block w-full rounded-[20px] border p-4 text-start transition-[background-color,border-color,box-shadow,transform] duration-200 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/50 lg:rounded-[18px] lg:p-3.5 lg:active:scale-100",
        selected
          ? "border-forest/35 shadow-[0_14px_30px_-22px_rgba(28,42,36,0.6)] ring-1 ring-forest/15"
          : "border-line/80 hover:-translate-y-px hover:border-line-strong hover:shadow-[0_14px_28px_-24px_rgba(28,42,36,0.5)]",
      )}
    >
      <Tape className="start-6" />

      <span className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-[0.13em] text-muted/75 lg:text-[10px]">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 lg:h-3 lg:w-3" strokeWidth={2.4} aria-hidden="true" />
          {formatTimelineDay(timestamp, locale)}
        </span>
        <span
          className={cx(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.08em] lg:gap-1 lg:px-2 lg:py-[3px] lg:text-[9px]",
            status.pill,
          )}
        >
          <StatusIcon className="h-3.5 w-3.5 lg:hidden" strokeWidth={2.5} aria-hidden="true" />
          <span className={cx("hidden h-1.5 w-1.5 rounded-full lg:inline-block", status.dot)} />
          {t(`status.${place.status}.label`)}
        </span>
      </span>

      <span className="mt-3 flex items-start gap-3 lg:mt-2.5 lg:gap-2.5">
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] lg:h-9 lg:w-9 lg:rounded-[12px]"
          style={{ backgroundColor: meta.softColor, color: meta.color }}
        >
          <CategoryIcon
            category={place.category}
            className="h-5 w-5 lg:h-[18px] lg:w-[18px]"
            strokeWidth={2.1}
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[20px] font-semibold leading-tight tracking-[-0.01em] text-ink lg:text-[19px]">
            {place.name}
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-[12.5px] font-medium text-muted lg:mt-0.5 lg:text-[11.5px]">
            <span className="truncate">{place.country || t("common.somewhere")}</span>
            <span className="text-line-strong" aria-hidden="true">
              ·
            </span>
            <span className="shrink-0">{t(`category.${place.category}.short`)}</span>
            <span className="ms-auto inline-flex shrink-0 items-center gap-1.5">
              {place.rating ? (
                <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#9A6A16]">
                  <Star className="h-3.5 w-3.5 fill-current lg:h-3 lg:w-3" strokeWidth={0} />
                  {formatRating(place.rating)}
                </span>
              ) : null}
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full bg-sage text-forest lg:hidden"
                aria-hidden="true"
              >
                <MapPin className="h-3.5 w-3.5" strokeWidth={2.4} />
              </span>
            </span>
          </span>
        </span>
      </span>

      {excerpt ? (
        <span
          dir="auto"
          className="mt-3 block border-s-2 border-ochre/45 ps-3 text-[13px] italic leading-relaxed text-muted/85 line-clamp-3 lg:mt-2.5 lg:ps-2.5 lg:text-[12px]"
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
        "atlas-timeline-card group relative block w-full overflow-hidden rounded-[20px] border text-start transition-[background-color,border-color,box-shadow,transform] duration-200 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/50 lg:rounded-[18px] lg:active:scale-100",
        selected
          ? "border-forest/35 shadow-[0_16px_34px_-24px_rgba(28,42,36,0.6)] ring-1 ring-forest/15"
          : "border-line/80 hover:-translate-y-px hover:border-line-strong hover:shadow-[0_14px_28px_-24px_rgba(28,42,36,0.5)]",
      )}
    >
      <span className="relative block h-32 w-full overflow-hidden lg:h-24">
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
          <span className="flex min-w-0 items-center gap-2 lg:gap-1.5">
            <BookOpen className="h-4 w-4 shrink-0 text-cream/85 lg:h-3.5 lg:w-3.5" strokeWidth={2.3} aria-hidden="true" />
            <span className="truncate font-display text-[21px] font-semibold leading-tight tracking-[-0.015em] text-cream [text-shadow:0_2px_12px_rgba(0,0,0,0.35)] lg:text-[19px]">
              {trip.name}
            </span>
          </span>
          <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-1 text-[10.5px] font-extrabold tabular-nums text-cream ring-1 ring-white/25 backdrop-blur-sm lg:px-2 lg:py-0.5 lg:text-[9.5px]">
            {count(trip.placeIds.length, "trip.stopsCount.one", "trip.stopsCount.other")}
          </span>
        </span>
      </span>
      <span className="flex items-center gap-2 px-4 py-3 text-[12.5px] font-bold text-muted lg:gap-1.5 lg:px-3 lg:py-2.5 lg:text-[11.5px]">
        <CalendarDays className="h-4 w-4 shrink-0 text-muted/70 lg:h-3 lg:w-3" strokeWidth={2.3} aria-hidden="true" />
        <span className="truncate">{dates}</span>
        <span
          className="ms-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sage text-forest lg:hidden"
          aria-hidden="true"
        >
          <MapPin className="h-3.5 w-3.5" strokeWidth={2.4} />
        </span>
      </span>
      {trip.notes ? (
        <span
          dir="auto"
          className="block px-4 pb-3.5 text-[12.5px] leading-relaxed text-muted/75 line-clamp-2 lg:line-clamp-1 lg:px-3 lg:pb-2.5 lg:text-[11.5px]"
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
        <div
          key={item}
          className="animate-pulse rounded-[20px] border border-line/70 bg-white/50 p-4 lg:rounded-[18px] lg:p-3.5"
        >
          <div className="h-2.5 w-24 rounded-full bg-sand/70" />
          <div className="mt-3 flex items-center gap-3 lg:gap-2.5">
            <div className="h-12 w-12 rounded-[14px] bg-sand/70 lg:h-9 lg:w-9 lg:rounded-[12px]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 rounded-full bg-sand/80 lg:h-3.5" />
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
  const feedRef = useRef<HTMLDivElement>(null);

  /* Toggle a shadow on each month header only while it is stuck to the top of the mobile sheet. */
  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    const scroller = feed.closest(".atlas-scroll");
    if (!scroller) return;

    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    let frame: number | null = null;

    const update = () => {
      frame = null;
      const mobile = !desktopQuery.matches;
      const scrollerTop = scroller.getBoundingClientRect().top;
      feed.querySelectorAll<HTMLElement>("[data-timeline-month]").forEach((header) => {
        const stuck = mobile && Math.abs(header.getBoundingClientRect().top - scrollerTop) <= 2;
        if (stuck) header.setAttribute("data-stuck", "true");
        else header.removeAttribute("data-stuck");
      });
    };

    const schedule = () => {
      if (frame === null) frame = window.requestAnimationFrame(update);
    };

    update();
    scroller.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    desktopQuery.addEventListener("change", schedule);
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      desktopQuery.removeEventListener("change", schedule);
    };
  }, [groups]);

  if (pending && groups.length === 0) return <TimelineSkeleton />;

  if (loadError && groups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line-strong bg-paper/50 px-6 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-coral/10 text-coral lg:h-12 lg:w-12">
          <WifiOff className="h-6 w-6 lg:h-5 lg:w-5" strokeWidth={2.1} />
        </span>
        <p className="mt-4 font-display text-[20px] font-semibold text-ink lg:text-[19px]">{t("sidebar.errorTitle")}</p>
        <p className="mt-1.5 max-w-[240px] text-[13px] leading-relaxed text-muted lg:text-[12.5px]">{loadError}</p>
        <button
          type="button"
          onClick={() => {
            if (error) onRetry();
            if (tripsError) onRetryTrips();
          }}
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-bold text-cream transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 lg:h-auto lg:gap-1.5 lg:px-4 lg:py-2 lg:text-[12px]"
        >
          <RotateCcw className="h-4 w-4 lg:h-3.5 lg:w-3.5" strokeWidth={2.5} />
          {t("sidebar.tryAgain")}
        </button>
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line-strong bg-paper/50 px-6 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sage text-forest lg:h-12 lg:w-12">
          <CloudOff className="h-6 w-6 lg:h-5 lg:w-5" strokeWidth={2.1} />
        </span>
        <p className="mt-4 font-display text-[20px] font-semibold text-ink lg:text-[19px]">
          {t("timeline.emptyTitle")}
        </p>
        <p className="mt-1.5 max-w-[250px] text-[13px] leading-relaxed text-muted lg:text-[12.5px]">
          {t("timeline.emptyBody")}
        </p>
      </div>
    );
  }

  return (
    <div ref={feedRef} role="feed" aria-label={t("timeline.aria")} className="relative ps-6">
      <span
        aria-hidden="true"
        className="absolute bottom-3 start-[9px] top-2 w-px bg-gradient-to-b from-line-strong via-line to-transparent"
      />

      {groups.map((group) => (
        <section
          key={group.key}
          aria-label={formatTimelineMonth(group.timestamp, locale)}
          className="relative mb-7 last:mb-0 lg:mb-6"
        >
          <div
            data-timeline-month
            className="sticky top-0 z-10 mb-3 flex items-center gap-2 bg-cream/95 py-2 backdrop-blur-md transition-shadow duration-200 data-[stuck=true]:bg-cream data-[stuck=true]:shadow-[0_12px_20px_-14px_rgba(28,42,36,0.45)] lg:static lg:mb-2.5 lg:bg-transparent lg:py-0 lg:shadow-none lg:backdrop-blur-none"
          >
            <span
              aria-hidden="true"
              className="absolute -start-[24px] flex h-5 w-5 items-center justify-center rounded-full border-2 border-ochre/60 bg-cream shadow-[0_0_0_3px_var(--color-cream)] lg:-start-[21px] lg:h-[18px] lg:w-[18px]"
            >
              <span className="h-2 w-2 rounded-full bg-coral lg:h-1.5 lg:w-1.5" />
            </span>
            <h3 className="font-display text-[20px] font-semibold tracking-[-0.01em] text-ink lg:text-[18px]">
              {formatTimelineMonth(group.timestamp, locale)}
            </h3>
            <span className="ms-auto rounded-full border border-line/80 bg-paper/80 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-muted/80 lg:px-2 lg:py-0.5 lg:text-[9.5px]">
              {count(group.entries.length, "timeline.entriesCount.one", "timeline.entriesCount.other")}
            </span>
          </div>

          <div className="space-y-4 lg:space-y-3">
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

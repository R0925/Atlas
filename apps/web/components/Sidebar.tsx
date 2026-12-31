"use client";

import { useMemo } from "react";
import {
  calculateStats,
  CATEGORY_KEYS,
  CATEGORY_META,
  STATUS_KEYS,
  type Place,
  type PlaceCategory,
  type PlaceStatus,
  type Trip,
} from "@atlas/shared";
import {
  BookOpen,
  CalendarDays,
  Check,
  CloudOff,
  Compass,
  LayoutGrid,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Timeline as TimelineIcon,
  WifiOff,
  X,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { CategoryIcon } from "./CategoryIcon";
import { TimelineView } from "./TimelineView";
import { TripCover } from "./TripCover";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import type { SheetHandleProps } from "@/lib/useSheetDrawer";
import type { SheetSnap } from "@/lib/sheet";
import { STATUS_STYLES } from "@/lib/ui";

export type SidebarTab = "places" | "trips" | "timeline";

interface SidebarProps {
  places: Place[];
  filteredPlaces: Place[];
  trips: Trip[];
  activeTab: SidebarTab;
  selectedId: string | null;
  selectedTripId: string | null;
  loading: boolean;
  error: string | null;
  tripsLoading: boolean;
  tripsError: string | null;
  search: string;
  category: PlaceCategory | "all";
  status: PlaceStatus | "all";
  hasFilters: boolean;
  sheetSnap: SheetSnap;
  sheetHandleProps: SheetHandleProps;
  onTabChange: (tab: SidebarTab) => void;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: PlaceCategory | "all") => void;
  onStatusChange: (value: PlaceStatus | "all") => void;
  onSelect: (place: Place) => void;
  onSelectTrip: (trip: Trip) => void;
  onCreateTrip: () => void;
  onRetry: () => void;
  onRetryTrips: () => void;
  onClearFilters: () => void;
}

/** Offset for a sliding pill inside a p-1 / gap-1 segmented control. */
function indicatorTransform(index: number, dir: "ltr" | "rtl"): string {
  if (index === 0) return "0px";
  return `calc(${dir === "rtl" ? "-" : ""}${index * 100}% ${dir === "rtl" ? "-" : "+"} ${index * 4}px)`;
}

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-1">
      <span
        className={cx(
          "font-display text-[22px] font-semibold leading-none tracking-[-0.01em]",
          accent ? "text-[#9A6A16]" : "text-ink",
        )}
      >
        {value}
      </span>
      <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted/80">{label}</span>
    </div>
  );
}

function PlaceCard({
  place,
  selected,
  onSelect,
}: {
  place: Place;
  selected: boolean;
  onSelect: (place: Place) => void;
}) {
  const { t, formatRating } = useI18n();
  const meta = CATEGORY_META[place.category];
  const status = STATUS_STYLES[place.status];
  const StatusIcon = place.status === "dreaming" ? Sparkles : place.status === "planned" ? CalendarDays : Check;
  const statusLabel = t(`status.${place.status}.label`);

  return (
    <button
      type="button"
      onClick={() => onSelect(place)}
      aria-pressed={selected}
      className={cx(
        "group flex min-h-[78px] w-full items-center gap-3.5 rounded-[22px] border p-3.5 text-start transition-[background-color,border-color,box-shadow,transform] duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/50 sm:items-start sm:gap-3 sm:p-3",
        selected
          ? "border-forest/35 bg-white shadow-[0_14px_32px_-22px_rgba(28,42,36,0.55)] ring-1 ring-forest/10"
          : "border-line/75 bg-white/55 hover:-translate-y-px hover:border-line hover:bg-white hover:shadow-[0_12px_28px_-24px_rgba(28,42,36,0.45)]",
      )}
    >
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] transition-transform duration-200 group-hover:scale-[1.04] sm:h-11 sm:w-11 sm:rounded-[15px]"
        style={{ backgroundColor: meta.softColor, color: meta.color }}
      >
        <CategoryIcon category={place.category} className="h-6 w-6 sm:h-[21px] sm:w-[21px]" strokeWidth={2.1} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate font-display text-[19px] font-semibold leading-[1.2] tracking-[-0.01em] text-ink sm:text-[18px]">
            {place.name}
          </span>
          <span
            aria-label={statusLabel}
            title={statusLabel}
            className={cx(
              "inline-flex shrink-0 items-center justify-center rounded-full sm:gap-1 sm:px-2 sm:py-[3px]",
              status.pill,
            )}
          >
            <span className="flex h-8 w-8 items-center justify-center sm:hidden">
              <StatusIcon className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            </span>
            <span className={cx("hidden h-1.5 w-1.5 rounded-full sm:block", status.dot)} />
            <span className="hidden text-[9.5px] font-extrabold uppercase tracking-[0.09em] sm:inline">
              {statusLabel}
            </span>
          </span>
        </span>

        <span className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-muted sm:text-[12.5px] sm:font-medium">
          <span className="truncate">{place.country || t("common.somewhere")}</span>
          <span className="hidden text-line-strong sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden shrink-0 sm:inline">{t(`category.${place.category}.short`)}</span>
          {place.rating ? (
            <span className="ms-auto inline-flex shrink-0 items-center gap-0.5 text-[12px] font-bold text-[#9A6A16]">
              <Star className="h-3.5 w-3.5 fill-current sm:h-3 sm:w-3" strokeWidth={0} />
              {formatRating(place.rating)}
            </span>
          ) : null}
        </span>

        {place.notes ? (
          <span className="mt-1.5 hidden truncate text-[12px] leading-relaxed text-muted/75 sm:block">{place.notes}</span>
        ) : null}
      </span>
    </button>
  );
}

function TripCard({
  trip,
  selected,
  onSelect,
}: {
  trip: Trip;
  selected: boolean;
  onSelect: (trip: Trip) => void;
}) {
  const { t, count, formatDate } = useI18n();
  const dates = (() => {
    if (trip.startDate && trip.endDate) {
      if (trip.startDate === trip.endDate) return formatDate(trip.startDate);
      return t("trip.dateRange", { start: formatDate(trip.startDate), end: formatDate(trip.endDate) });
    }
    if (trip.startDate) return formatDate(trip.startDate);
    if (trip.endDate) return formatDate(trip.endDate);
    return t("sidebar.tripDatesUnset");
  })();

  return (
    <button
      type="button"
      onClick={() => onSelect(trip)}
      aria-pressed={selected}
      aria-label={t("sidebar.tripCardAria", { name: trip.name })}
      className={cx(
        "group flex w-full flex-col overflow-hidden rounded-[22px] border text-start transition-[background-color,border-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/50",
        selected
          ? "border-forest/35 bg-white shadow-[0_16px_36px_-24px_rgba(28,42,36,0.6)] ring-1 ring-forest/10"
          : "border-line/75 bg-white/55 hover:-translate-y-px hover:border-line hover:bg-white hover:shadow-[0_12px_28px_-24px_rgba(28,42,36,0.45)]",
      )}
    >
      <span className="relative block h-28 w-full overflow-hidden">
        <TripCover trip={trip} sizes="(max-width: 1023px) 100vw, 436px" className="absolute inset-0 transition-transform duration-300 group-hover:scale-[1.03]" />
        <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(12,28,22,0)_35%,rgba(12,28,22,0.55)_100%)]" aria-hidden="true" />
        <span className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
          <span className="min-w-0 truncate font-display text-[20px] font-semibold leading-tight tracking-[-0.015em] text-cream [text-shadow:0_2px_12px_rgba(0,0,0,0.35)]">
            {trip.name}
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
    </button>
  );
}

function SidebarSkeleton() {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((item) => (
        <div key={item} className="flex animate-pulse items-start gap-3 rounded-[20px] border border-line/70 bg-white/50 p-3">
          <div className="h-11 w-11 rounded-[15px] bg-sand/70" />
          <div className="flex-1 space-y-2 py-1">
            <div className="h-3.5 w-1/2 rounded-full bg-sand/80" />
            <div className="h-2.5 w-2/3 rounded-full bg-sand/55" />
            <div className="h-2.5 w-4/5 rounded-full bg-sand/40" />
          </div>
        </div>
      ))}
    </div>
  );
}

function TripSkeleton() {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div key={item} className="animate-pulse overflow-hidden rounded-[22px] border border-line/70 bg-white/50">
          <div className="h-28 w-full bg-sand/60" />
          <div className="space-y-2 px-3 py-3">
            <div className="h-3 w-1/2 rounded-full bg-sand/80" />
            <div className="h-2.5 w-1/3 rounded-full bg-sand/55" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Sidebar({
  places,
  filteredPlaces,
  trips,
  activeTab,
  selectedId,
  selectedTripId,
  loading,
  error,
  tripsLoading,
  tripsError,
  search,
  category,
  status,
  hasFilters,
  sheetSnap,
  sheetHandleProps,
  onTabChange,
  onSearchChange,
  onCategoryChange,
  onStatusChange,
  onSelect,
  onSelectTrip,
  onCreateTrip,
  onRetry,
  onRetryTrips,
  onClearFilters,
}: SidebarProps) {
  const { t, dir, formatNumber, formatRating } = useI18n();
  const stats = useMemo(() => calculateStats(places), [places]);

  const peeked = sheetSnap === "peek";
  const handleLabel = t(sheetSnap === "expanded" ? "sidebar.sheetShowMap" : "sidebar.sheetShowMore");
  const tabs = ["places", "trips", "timeline"] as const;
  const activeTabIndex = Math.max(0, tabs.indexOf(activeTab));

  return (
    <aside
      aria-label={t("sidebar.aria")}
      data-sheet-snap={sheetSnap}
      className="atlas-sidebar absolute inset-x-0 bottom-0 z-[1050] flex flex-col overflow-hidden rounded-t-[28px] border-e border-line/80 bg-cream shadow-[0_-18px_45px_-25px_rgba(28,42,36,0.4)] lg:relative lg:inset-x-auto lg:bottom-auto lg:z-20 lg:order-1 lg:h-full lg:w-[436px] lg:flex-none lg:rounded-none lg:shadow-none"
    >
      {/* Mobile drag handle: press and drag to move the drawer over the map, tap to step between snaps */}
      <div className="flex h-[26px] shrink-0 items-center justify-center lg:hidden">
        <button
          type="button"
          {...sheetHandleProps}
          aria-label={handleLabel}
          title={handleLabel}
          className="group flex h-full w-full cursor-grab touch-none items-center justify-center focus-visible:outline-none active:cursor-grabbing"
        >
          <span
            aria-hidden="true"
            className="h-[5px] w-11 rounded-full bg-ink/20 transition-[background-color,box-shadow] duration-150 group-hover:bg-ink/35 group-focus-visible:bg-forest/60 group-focus-visible:ring-4 group-focus-visible:ring-forest/15"
          />
        </button>
      </div>

      <div className="shrink-0 px-5 pb-1 pt-1 sm:px-6 lg:px-7 lg:pt-7">
        {/* Brand */}
        <div className="hidden items-center gap-3 lg:flex">
          <BrandMark className="h-11 w-11" />
          <div>
            <p className="font-display text-[32px] font-semibold leading-none tracking-[-0.025em] text-ink">
              Atlas<span className="text-coral">.</span>
            </p>
            <p className="mt-1.5 text-[12.5px] font-medium text-muted">{t("sidebar.tagline")}</p>
          </div>
        </div>

        {/* Stats — desktop summary; phones keep the sheet focused and show these in Profile instead. */}
        <div className="hidden grid-cols-4 divide-x divide-line rounded-2xl border border-line/80 bg-paper/70 py-2.5 lg:mt-4 lg:grid lg:py-3">
          <Stat value={formatNumber(stats.total)} label={t("sidebar.stat.places")} />
          <Stat value={formatNumber(stats.countries)} label={t("sidebar.stat.countries")} />
          <Stat value={formatNumber(stats.visited)} label={t("sidebar.stat.visited")} />
          <Stat
            value={stats.averageRating !== null ? formatRating(stats.averageRating) : "—"}
            label={t("sidebar.stat.avgRating")}
            accent
          />
        </div>

        {/* Places / Chapters / Timeline tabs */}
        <div
          data-tour="tabs"
          className="relative mt-3 flex items-center gap-1 rounded-2xl border border-line/70 bg-paper/70 p-1 lg:mt-4"
          role="tablist"
          aria-label={t("sidebar.aria")}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 start-1 w-[calc((100%_-_1rem)/3)] rounded-xl bg-ink shadow-[0_6px_14px_-8px_rgba(28,42,36,0.8)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(${indicatorTransform(activeTabIndex, dir)})` }}
          />
          {tabs.map((tab) => {
            const active = activeTab === tab;
            const tabCount = tab === "places" ? places.length : tab === "trips" ? trips.length : places.length + trips.length;
            const Icon = tab === "places" ? MapPin : tab === "trips" ? BookOpen : TimelineIcon;
            const label =
              tab === "places"
                ? t("sidebar.tab.places")
                : tab === "trips"
                  ? t("sidebar.tab.trips")
                  : t("sidebar.tab.timeline");
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(tab)}
                className={cx(
                  "relative z-10 flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-2 text-[11px] font-bold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 sm:flex-row sm:gap-1.5 sm:py-2.5 sm:text-[11.5px]",
                  active ? "text-cream" : "text-muted hover:bg-white/70 hover:text-ink",
                )}
              >
                <Icon className="h-[18px] w-[18px] shrink-0 sm:h-3.5 sm:w-3.5" strokeWidth={2.3} aria-hidden="true" />
                <span className="truncate">{label}</span>
                <span className={cx("hidden text-[10px] font-extrabold tabular-nums transition-colors duration-200 sm:inline", active ? "text-cream/60" : "text-muted/55")}>
                  {formatNumber(tabCount)}
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === "places" ? (
          <>
            {/* Search */}
            <div className="relative mt-3">
              <Search
                className="pointer-events-none absolute start-4 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-muted/70"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder={t("sidebar.searchPlaceholder")}
                aria-label={t("sidebar.searchLabel")}
                className="h-12 w-full rounded-2xl border border-line bg-white/70 ps-11 pe-11 text-[14px] font-medium text-ink placeholder:text-muted/65 focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label={t("sidebar.clearSearch")}
                  className="absolute end-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                </button>
              ) : null}
            </div>

            {/* Status pills */}
            <div
              data-tour="status"
              className="mt-2.5 grid grid-cols-4 gap-1.5"
              role="group"
              aria-label={t("sidebar.statusGroup")}
            >
              {(["all", ...STATUS_KEYS] as const).map((key) => {
                const active = status === key;
                const label = key === "all" ? t("sidebar.all") : t(`status.${key}.label`);
                const Icon =
                  key === "all" ? Compass : key === "dreaming" ? Sparkles : key === "planned" ? CalendarDays : Check;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onStatusChange(key)}
                    aria-pressed={active}
                    className={cx(
                      "flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border px-1 py-1.5 text-[10.5px] font-extrabold leading-tight transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
                      active
                        ? "border-transparent bg-ink text-cream shadow-[0_8px_16px_-10px_rgba(28,42,36,0.8)]"
                        : "border-line/80 bg-white/60 text-muted hover:border-line-strong hover:bg-white hover:text-ink",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2.3} aria-hidden="true" />
                    <span className="max-w-full truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Category chips */}
            <div
              data-tour="categories"
              inert={peeked}
              className="scrollbar-none -mx-5 mt-2 flex gap-1.5 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
            >
              <button
                type="button"
                onClick={() => onCategoryChange("all")}
                aria-pressed={category === "all"}
                className={cx(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-extrabold transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
                  category === "all"
                    ? "border-transparent bg-ink text-cream shadow-[0_8px_16px_-10px_rgba(28,42,36,0.8)]"
                    : "border-line/80 bg-white/60 text-muted hover:border-line-strong hover:bg-white hover:text-ink",
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" strokeWidth={2.3} aria-hidden="true" />
                {t("sidebar.allTypes")}
              </button>
              {CATEGORY_KEYS.map((key) => {
                const meta = CATEGORY_META[key];
                const active = category === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onCategoryChange(active ? "all" : key)}
                    aria-pressed={active}
                    className={cx(
                      "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-extrabold transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
                      active
                        ? "border-transparent text-white shadow-[0_8px_16px_-10px_rgba(28,42,36,0.8)]"
                        : "border-line/80 bg-white/60 text-muted hover:border-line-strong hover:bg-white hover:text-ink",
                    )}
                    style={active ? { backgroundColor: meta.color } : undefined}
                  >
                    <CategoryIcon category={key} className="h-3.5 w-3.5" strokeWidth={2.3} />
                    {t(`category.${key}.short`)}
                  </button>
                );
              })}
            </div>

            {/* List heading */}
            <div inert={peeked} className="mt-3 flex items-center justify-between gap-3 pb-2.5 pt-1">
              <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em] text-ink">
                {t("sidebar.placesHeading")}
                <span className="ms-2 font-sans text-[11.5px] font-bold tabular-nums text-muted/75">
                  {formatNumber(filteredPlaces.length)}
                </span>
              </h2>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-bold text-coral transition-colors hover:bg-coral/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
                  {t("sidebar.clearFilters")}
                </button>
              ) : (
                <span className="hidden text-[9.5px] font-bold uppercase tracking-[0.15em] text-muted/60 sm:inline">
                  {t("sidebar.latestFirst")}
                </span>
              )}
            </div>
          </>
        ) : activeTab === "trips" ? (
          <div inert={peeked} className="mt-3 flex items-center justify-between gap-3 pb-2.5 pt-1">
            <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em] text-ink">
              {t("sidebar.tripsHeading")}
              <span className="ms-2 font-sans text-[11.5px] font-bold tabular-nums text-muted/75">
                {formatNumber(trips.length)}
              </span>
            </h2>
            <button
              type="button"
              onClick={onCreateTrip}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-coral px-3.5 text-[12px] font-bold text-white shadow-[0_10px_20px_-12px_rgba(226,99,74,0.9)] transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:bg-coral-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 lg:h-auto lg:gap-1 lg:px-3 lg:py-1.5 lg:text-[11.5px]"
            >
              <Plus className="h-4 w-4 lg:h-3.5 lg:w-3.5" strokeWidth={2.6} />
              {t("sidebar.newTrip")}
            </button>
          </div>
        ) : (
          <div inert={peeked} className="mt-3 flex items-center justify-between gap-3 pb-2.5 pt-1">
            <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em] text-ink">
              {t("sidebar.timelineHeading")}
              <span className="ms-2 font-sans text-[11.5px] font-bold tabular-nums text-muted/75">
                {formatNumber(places.length + trips.length)}
              </span>
            </h2>
            <span className="hidden text-[9.5px] font-bold uppercase tracking-[0.15em] text-muted/60 sm:inline">
              {t("sidebar.latestFirst")}
            </span>
          </div>
        )}
      </div>

      {/* Scrollable list */}
      <div
        key={activeTab}
        inert={peeked}
        className="atlas-scroll atlas-tab-panel min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-0.5 sm:px-6 lg:px-7"
      >
        {activeTab === "places" ? (
          loading && places.length === 0 ? (
            <SidebarSkeleton />
          ) : error && places.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line-strong bg-paper/50 px-6 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coral/10 text-coral">
                <WifiOff className="h-5 w-5" strokeWidth={2.1} />
              </span>
              <p className="mt-4 font-display text-[19px] font-semibold text-ink">{t("sidebar.errorTitle")}</p>
              <p className="mt-1.5 max-w-[240px] text-[12.5px] leading-relaxed text-muted">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[12px] font-bold text-cream transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.5} />
                {t("sidebar.tryAgain")}
              </button>
            </div>
          ) : filteredPlaces.length === 0 && places.length > 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line-strong bg-paper/50 px-6 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage text-forest">
                <CloudOff className="h-5 w-5" strokeWidth={2.1} />
              </span>
              <p className="mt-4 font-display text-[19px] font-semibold text-ink">{t("sidebar.noMatchTitle")}</p>
              <p className="mt-1.5 max-w-[240px] text-[12.5px] leading-relaxed text-muted">
                {t("sidebar.noMatchBody")}
              </p>
              <button
                type="button"
                onClick={onClearFilters}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white px-4 py-2 text-[12px] font-bold text-ink transition-colors hover:border-forest/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
              >
                {t("sidebar.clearFilters")}
              </button>
            </div>
          ) : places.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line-strong bg-paper/50 px-6 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage font-display text-[22px] font-semibold text-forest">
                +
              </span>
              <p className="mt-4 font-display text-[19px] font-semibold text-ink">{t("sidebar.emptyTitle")}</p>
              <p className="mt-1.5 max-w-[250px] text-[12.5px] leading-relaxed text-muted">
                {t("sidebar.emptyBody")}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredPlaces.map((place) => (
                <PlaceCard key={place.id} place={place} selected={selectedId === place.id} onSelect={onSelect} />
              ))}
              {error ? (
                <p className="rounded-xl bg-coral/10 px-3 py-2 text-[12px] font-medium text-danger">{error}</p>
              ) : null}
            </div>
          )
        ) : activeTab === "trips" ? (
          tripsLoading && trips.length === 0 ? (
          <TripSkeleton />
        ) : tripsError && trips.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line-strong bg-paper/50 px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coral/10 text-coral">
              <WifiOff className="h-5 w-5" strokeWidth={2.1} />
            </span>
            <p className="mt-4 font-display text-[19px] font-semibold text-ink">{t("sidebar.tripsErrorTitle")}</p>
            <p className="mt-1.5 max-w-[240px] text-[12.5px] leading-relaxed text-muted">{tripsError}</p>
            <button
              type="button"
              onClick={onRetryTrips}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[12px] font-bold text-cream transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.5} />
              {t("sidebar.tryAgain")}
            </button>
          </div>
        ) : trips.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line-strong bg-paper/50 px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage text-forest">
              <BookOpen className="h-5 w-5" strokeWidth={2.1} />
            </span>
            <p className="mt-4 font-display text-[19px] font-semibold text-ink">{t("sidebar.tripsEmptyTitle")}</p>
            <p className="mt-1.5 max-w-[250px] text-[12.5px] leading-relaxed text-muted">{t("sidebar.tripsEmptyBody")}</p>
            <button
              type="button"
              onClick={onCreateTrip}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-bold text-cream transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 lg:h-auto lg:gap-1.5 lg:px-4 lg:py-2 lg:text-[12px]"
            >
              <Plus className="h-4 w-4 lg:h-3.5 lg:w-3.5" strokeWidth={2.5} />
              {t("sidebar.newTrip")}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {trips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                selected={selectedTripId === trip.id}
                onSelect={onSelectTrip}
              />
            ))}
            {tripsError ? (
              <p className="rounded-xl bg-coral/10 px-3 py-2 text-[12px] font-medium text-danger">{tripsError}</p>
            ) : null}
          </div>
        )
        ) : (
          <TimelineView
            places={places}
            trips={trips}
            selectedId={selectedId}
            selectedTripId={selectedTripId}
            loading={loading}
            error={error}
            tripsLoading={tripsLoading}
            tripsError={tripsError}
            onSelect={onSelect}
            onSelectTrip={onSelectTrip}
            onRetry={onRetry}
            onRetryTrips={onRetryTrips}
          />
        )}
      </div>
    </aside>
  );
}

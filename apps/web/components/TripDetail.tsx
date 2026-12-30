"use client";

import { useEffect, useState } from "react";
import {
  CATEGORY_META,
  routeDistanceKm,
  tripDurationDays,
  type Place,
  type Trip,
} from "@atlas/shared";
import { CalendarDays, MapPin, Pencil, Route, Trash2, X } from "lucide-react";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { TripCover } from "./TripCover";
import { CategoryIcon } from "./CategoryIcon";

interface TripDetailProps {
  trip: Trip;
  stops: Place[];
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onSelectPlace: (place: Place) => void;
}

export function TripDetail({ trip, stops, onClose, onEdit, onDelete, onSelectPlace }: TripDetailProps) {
  const { t, count, formatDate, formatNumber } = useI18n();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (confirmingDelete) {
        setConfirmingDelete(false);
        return;
      }
      onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [confirmingDelete, onClose]);

  const days = tripDurationDays(trip.startDate, trip.endDate);
  const visited = stops.filter((place) => place.status === "visited").length;
  const distance = routeDistanceKm(stops);

  const dateLabel = (() => {
    if (trip.startDate && trip.endDate) {
      if (trip.startDate === trip.endDate) return formatDate(trip.startDate);
      return t("trip.dateRange", { start: formatDate(trip.startDate), end: formatDate(trip.endDate) });
    }
    if (trip.startDate) return formatDate(trip.startDate);
    if (trip.endDate) return formatDate(trip.endDate);
    return t("trip.noDates");
  })();

  async function removeTrip() {
    if (deleting) return;
    setDeleting(true);
    try {
      await onDelete();
    } catch {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  }

  return (
    <aside
      aria-label={t("trip.aria", { name: trip.name })}
      className="atlas-detail fixed inset-x-0 bottom-0 z-[1200] flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[28px] border border-line bg-cream shadow-[0_-24px_70px_-25px_rgba(28,42,36,0.55)] lg:absolute lg:inset-x-auto lg:bottom-4 lg:end-4 lg:top-[76px] lg:max-h-none lg:w-[356px] lg:rounded-[26px] lg:shadow-[0_28px_70px_-30px_rgba(28,42,36,0.55)]"
    >
      <div className="absolute left-1/2 top-2.5 z-20 h-1 w-10 -translate-x-1/2 rounded-full bg-white/50 lg:hidden" aria-hidden="true" />

      <div className="relative h-44 shrink-0 overflow-hidden">
        <TripCover trip={trip} sizes="(max-width: 1023px) 100vw, 360px" className="absolute inset-0" />
        <div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(12,28,22,0.28)_0%,rgba(12,28,22,0.08)_34%,rgba(12,28,22,0.82)_100%)]"
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label={t("trip.close")}
          className="absolute end-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white ring-1 ring-white/30 backdrop-blur-sm transition-colors hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <X className="h-4 w-4" strokeWidth={2.4} />
        </button>
        <div className="absolute inset-x-0 bottom-0 px-5 pb-4">
          <p className="flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.17em] text-[#F2D9A6]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E98770]" aria-hidden="true" />
            {t("trip.eyebrow")}
          </p>
          <h2 className="mt-1.5 font-display text-[28px] font-semibold leading-[1.05] tracking-[-0.025em] text-cream [text-shadow:0_2px_18px_rgba(0,0,0,0.3)]">
            {trip.name}
          </h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] font-bold text-cream/85">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3 w-3" strokeWidth={2.3} aria-hidden="true" />
              {dateLabel}
            </span>
            {days !== null ? (
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-cream/90 backdrop-blur-sm">
                {count(days, "trip.days.one", "trip.days.other")}
              </span>
            ) : null}
          </p>
        </div>
      </div>

      <div className="atlas-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-4">
        {/* Metrics */}
        <div className="grid grid-cols-3 divide-x divide-line rounded-2xl border border-line/80 bg-paper/70 py-3">
          <div className="flex flex-col items-center gap-1 px-2 text-center">
            <span className="font-display text-[21px] font-semibold leading-none text-ink">{formatNumber(stops.length)}</span>
            <span className="text-[9px] font-bold uppercase tracking-[0.13em] text-muted/80">{t("trip.stat.stops")}</span>
          </div>
          <div className="flex flex-col items-center gap-1 px-2 text-center">
            <span className="font-display text-[21px] font-semibold leading-none text-ink">{formatNumber(visited)}</span>
            <span className="text-[9px] font-bold uppercase tracking-[0.13em] text-muted/80">{t("trip.stat.visited")}</span>
          </div>
          <div className="flex flex-col items-center gap-1 px-2 text-center">
            <span className="font-display text-[21px] font-semibold leading-none text-ink">
              {stops.length > 1
                ? t("trip.distanceValue", {
                    distance: formatNumber(distance, { maximumFractionDigits: distance < 10 ? 1 : 0 }),
                  })
                : t("trip.stat.empty")}
            </span>
            <span className="text-[9px] font-bold uppercase tracking-[0.13em] text-muted/80">{t("trip.stat.distance")}</span>
          </div>
        </div>

        {/* Notes */}
        <div className="mt-4">
          <span className="atlas-label">{t("trip.notes")}</span>
          {trip.notes ? (
            <p className="mt-2 whitespace-pre-line text-[13px] leading-[1.72] text-ink/85">{trip.notes}</p>
          ) : (
            <p className="mt-2 text-[13px] italic leading-relaxed text-muted/70">{t("trip.noNotes")}</p>
          )}
        </div>

        {/* Route */}
        <section className="mt-4" aria-label={t("trip.route")}>
          <div className="flex items-center justify-between gap-2">
            <span className="atlas-label">{t("trip.route")}</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold tabular-nums text-muted/65">
              <Route className="h-3 w-3" strokeWidth={2.3} aria-hidden="true" />
              {count(stops.length, "trip.stopsCount.one", "trip.stopsCount.other")}
            </span>
          </div>
          {stops.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-line-strong/70 px-3 py-2.5 text-[11px] leading-relaxed text-muted/70">
              {t("trip.noStops")}
            </p>
          ) : (
            <ol className="mt-2 space-y-2">
              {stops.map((place, index) => {
                const meta = CATEGORY_META[place.category];
                return (
                  <li key={place.id}>
                    <button
                      type="button"
                      onClick={() => onSelectPlace(place)}
                      aria-label={t("trip.openPlace", { name: place.name })}
                      className="group flex w-full items-center gap-2.5 rounded-2xl border border-line/75 bg-white/65 p-2.5 text-start transition-[background-color,border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:border-line hover:bg-white hover:shadow-[0_12px_28px_-24px_rgba(28,42,36,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/45"
                    >
                      <span className="relative flex shrink-0 items-center">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-xl"
                          style={{ backgroundColor: meta.softColor, color: meta.color }}
                        >
                          <CategoryIcon category={place.category} className="h-[17px] w-[17px]" strokeWidth={2.2} />
                        </span>
                        <span className="absolute -bottom-1 -start-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[9.5px] font-extrabold tabular-nums text-cream ring-2 ring-cream">
                          {formatNumber(index + 1)}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-display text-[16px] font-semibold leading-tight text-ink">
                          {place.name}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-muted">
                          <MapPin className="h-2.5 w-2.5" strokeWidth={2.4} aria-hidden="true" />
                          <span className="truncate">{place.country || t("common.somewhere")}</span>
                        </span>
                      </span>
                      <span
                        className={cx(
                          "shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.08em]",
                          place.status === "visited"
                            ? "bg-[#E2EFE8] text-[#245F49]"
                            : place.status === "planned"
                              ? "bg-[#FAEFD8] text-[#8E5C16]"
                              : "bg-[#E8EEF6] text-[#46618A]",
                        )}
                      >
                        {t(`status.${place.status}.label`)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      <div className="shrink-0 border-t border-line/80 bg-cream/95 px-5 py-3.5 backdrop-blur">
        {confirmingDelete ? (
          <div className="rounded-2xl border border-coral/25 bg-coral/[0.07] p-3">
            <p className="text-[12.5px] font-bold text-ink">{t("trip.confirmTitle", { name: trip.name })}</p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{t("trip.confirmBody")}</p>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
                className="flex-1 rounded-xl border border-line-strong bg-white px-3 py-2 text-[12px] font-bold text-ink transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-60"
              >
                {t("trip.keepIt")}
              </button>
              <button
                type="button"
                onClick={() => void removeTrip()}
                disabled={deleting}
                className="flex-1 rounded-xl bg-coral px-3 py-2 text-[12px] font-bold text-white transition-colors hover:bg-coral-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 disabled:cursor-wait disabled:opacity-70"
              >
                {deleting ? t("trip.removing") : t("trip.remove")}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEdit}
              disabled={deleting}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-[12.5px] font-bold text-cream transition-[background-color,border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:bg-forest-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-60"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={2.3} />
              {t("trip.edit")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={deleting}
              aria-label={t("trip.remove")}
              className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-line-strong bg-white/70 text-muted transition-colors hover:border-coral/30 hover:bg-coral/10 hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" strokeWidth={2.1} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

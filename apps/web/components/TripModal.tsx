"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  CATEGORY_META,
  tripInputSchema,
  type Place,
  type Trip,
  type TripCover,
  type TripInput,
} from "@atlas/shared";
import { Check, ChevronDown, ChevronUp, ImageOff, LoaderCircle, Plus, Search, X } from "lucide-react";
import { ApiClientError, fetchPlaceImages, placeImageUrl, type PlaceImage } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { AtlasDatePicker } from "./AtlasDatePicker";
import { CategoryIcon } from "./CategoryIcon";
import { RichNotesEditor } from "./RichNotesEditor";

export type TripModalState =
  | { key: string; mode: "create" }
  | { key: string; mode: "edit"; trip: Trip };

interface TripModalProps {
  state: TripModalState;
  places: Place[];
  onClose: () => void;
  onSubmit: (input: TripInput, editingId?: string) => Promise<void>;
}

interface CoverOption {
  placeId: string;
  placeName: string;
  image: PlaceImage;
}

const inputClass =
  "h-12 w-full rounded-xl border border-line bg-white/75 px-3.5 text-[14px] font-medium text-ink placeholder:text-muted/50 transition-colors focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-11 sm:text-[13.5px]";

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="atlas-label">
          {label}
        </label>
        {hint ? <span className="text-[10.5px] font-medium text-muted/65">{hint}</span> : null}
      </div>
      {children}
      {error ? (
        <p role="alert" className="mt-1 text-[11.5px] font-semibold text-coral">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TripModal({ state, places, onClose, onSubmit }: TripModalProps) {
  const { t, formatNumber } = useI18n();
  const editing = state.mode === "edit" ? state.trip : null;

  const placeIds = useMemo(() => new Set(places.map((place) => place.id)), [places]);
  const [name, setName] = useState(editing?.name ?? "");
  const [startDate, setStartDate] = useState(editing?.startDate ?? "");
  const [endDate, setEndDate] = useState(editing?.endDate ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    (editing?.placeIds ?? []).filter((id) => placeIds.has(id)),
  );
  const [cover, setCover] = useState<TripCover | null>(editing?.cover ?? null);
  const [query, setQuery] = useState("");
  const [coverOptions, setCoverOptions] = useState<CoverOption[]>([]);
  const [coverLoading, setCoverLoading] = useState(() => (editing?.placeIds.length ?? 0) > 0);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const placesById = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);
  const selectedKey = [...selectedIds].sort().join("|");

  useEffect(() => {
    let cancelled = false;
    const loadCoverOptions = async () => {
      await Promise.resolve();
      const ids = selectedKey ? selectedKey.split("|") : [];
      if (ids.length === 0) {
        if (!cancelled) {
          setCoverOptions([]);
          setCoverLoading(false);
        }
        return;
      }
      const groups = await Promise.all(
        ids.map(async (placeId) => {
          const place = placesById.get(placeId);
          if (!place) return [] as CoverOption[];
          try {
            const images = await fetchPlaceImages(placeId);
            return images.map((image) => ({ placeId, placeName: place.name, image }));
          } catch {
            return [] as CoverOption[];
          }
        }),
      );
      if (cancelled) return;
      setCoverOptions(groups.flat());
      setCoverLoading(false);
    };
    void loadCoverOptions();
    return () => {
      cancelled = true;
    };
  }, [selectedKey, placesById]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || submitting) return;
      onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  function clearError(key: string) {
    setFieldErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  function addStop(placeId: string) {
    clearError("placeIds");
    setCoverLoading(true);
    setSelectedIds((current) => (current.includes(placeId) ? current : [...current, placeId]));
  }

  function removeStop(placeId: string) {
    setCoverLoading(true);
    setSelectedIds((current) => current.filter((id) => id !== placeId));
    setCover((current) => (current?.placeId === placeId ? null : current));
  }

  function moveStop(placeId: string, direction: -1 | 1) {
    setSelectedIds((current) => {
      const index = current.indexOf(placeId);
      const target = index + direction;
      if (index === -1 || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  }

  function fieldMessage(key: string, code: string): string {
    switch (key) {
      case "name":
        return code === "too_big" ? t("trip.modal.nameTooLong") : t("trip.modal.nameRequired");
      case "notes":
        return t("trip.modal.notesTooLong");
      case "startDate":
        return t("trip.modal.dateInvalid");
      case "endDate":
        return code === "custom" ? t("trip.modal.dateOrder") : t("trip.modal.dateInvalid");
      case "placeIds":
        return t("errors.tripPlaceInvalid");
      case "cover":
        return t("errors.tripCoverInvalid");
      default:
        return t("validation.generic");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    setFieldErrors({});
    const errors: Record<string, string> = {};

    if (
      cover &&
      !coverLoading &&
      !coverOptions.some((option) => option.placeId === cover.placeId && option.image.id === cover.imageId)
    ) {
      errors.cover = t("errors.tripCoverInvalid");
    }

    const candidate = {
      name,
      notes,
      startDate: startDate || null,
      endDate: endDate || null,
      placeIds: selectedIds,
      cover,
    };
    const parsed = tripInputSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] !== undefined ? String(issue.path[0]) : "_root";
        if (errors[key]) continue;
        errors[key] = fieldMessage(key, issue.code);
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    if (!parsed.success) return;

    setSubmitting(true);
    try {
      await onSubmit(parsed.data, editing?.id);
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.details) {
          const mapped: Record<string, string> = {};
          for (const key of Object.keys(error.details)) {
            mapped[key] = fieldMessage(key, "custom");
          }
          setFieldErrors(mapped);
        } else {
          setFormError(errorMessage(error, t));
        }
      } else {
        setFormError(t("errors.saveGeneric"));
      }
      setSubmitting(false);
    }
  }

  const selectedPlaces = selectedIds
    .map((id) => placesById.get(id))
    .filter((place): place is Place => Boolean(place));
  const normalizedQuery = query.trim().toLowerCase();
  const availablePlaces = places.filter((place) => {
    if (selectedIds.includes(place.id)) return false;
    if (!normalizedQuery) return true;
    return `${place.name} ${place.country}`.toLowerCase().includes(normalizedQuery);
  });

  return (
    <div
      className="atlas-backdrop fixed inset-0 z-[2000] flex items-end justify-center bg-[#13241e]/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trip-modal-title"
        className="atlas-modal flex max-h-[94dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-t-[28px] border border-white/50 bg-cream shadow-[0_35px_90px_-25px_rgba(15,30,24,0.65)] sm:max-h-[90dvh] sm:rounded-[28px]"
      >
        <div className="flex h-6 shrink-0 items-center justify-center sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-11 rounded-full bg-ink/20" />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line/70 px-5 pb-3 pt-1 sm:items-start sm:px-7 sm:pb-4 sm:pt-6">
          <div>
            <p className="hidden items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.17em] text-coral sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-hidden="true" />
              {t(editing ? "trip.modal.eyebrow.edit" : "trip.modal.eyebrow.new")}
            </p>
            <h2
              id="trip-modal-title"
              className="font-display text-[22px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:mt-1.5 sm:text-[28px]"
            >
              {t(editing ? "trip.modal.title.edit" : "trip.modal.title.new")}
            </h2>
            <p className="mt-1 hidden text-[12.5px] leading-relaxed text-muted sm:block">
              {t(editing ? "trip.modal.subtitle.edit" : "trip.modal.subtitle.new")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={t("modal.close")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white/70 text-muted transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-50 sm:mt-0.5 sm:h-9 sm:w-9"
          >
            <X className="h-[18px] w-[18px] sm:h-4 sm:w-4" strokeWidth={2.3} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="atlas-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
            <Field label={t("trip.modal.name")} htmlFor="trip-name" error={fieldErrors.name}>
              <input
                id="trip-name"
                type="text"
                autoFocus
                value={name}
                maxLength={80}
                onChange={(event) => {
                  setName(event.target.value);
                  clearError("name");
                }}
                aria-invalid={Boolean(fieldErrors.name)}
                placeholder={t("trip.modal.namePlaceholder")}
                className={cx(inputClass, fieldErrors.name && "border-coral/60")}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t("trip.modal.startDate")} htmlFor="trip-start" error={fieldErrors.startDate}>
                <AtlasDatePicker
                  id="trip-start"
                  value={startDate}
                  max={endDate || undefined}
                  placeholder={t("trip.modal.pickDate")}
                  invalid={Boolean(fieldErrors.startDate)}
                  onChange={(value) => {
                    setStartDate(value);
                    clearError("startDate");
                    clearError("endDate");
                  }}
                />
              </Field>
              <Field label={t("trip.modal.endDate")} htmlFor="trip-end" error={fieldErrors.endDate}>
                <AtlasDatePicker
                  id="trip-end"
                  value={endDate}
                  min={startDate || undefined}
                  placeholder={t("trip.modal.pickDate")}
                  invalid={Boolean(fieldErrors.endDate)}
                  onChange={(value) => {
                    setEndDate(value);
                    clearError("endDate");
                  }}
                />
              </Field>
            </div>

            <Field
              label={t("trip.modal.notes")}
              htmlFor="trip-notes"
              error={fieldErrors.notes}
              hint={t("trip.modal.notesCounter", { count: formatNumber(notes.length), max: formatNumber(1000) })}
            >
              <RichNotesEditor
                id="trip-notes"
                value={notes}
                onChange={(value) => {
                  setNotes(value);
                  clearError("notes");
                }}
                invalid={Boolean(fieldErrors.notes)}
              />
            </Field>

            {/* Stops */}
            <div>
              <p className="atlas-label">{t("trip.modal.places")}</p>
              <p className="mt-1 hidden text-[11px] leading-relaxed text-muted/70 lg:block">{t("trip.modal.placesHelp")}</p>

              <div className="mt-3 rounded-2xl border border-line/80 bg-paper/55 p-2.5">
                <p className="px-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted/75 sm:text-[10px]">
                  {t("trip.modal.selectedStops")}
                </p>
                {selectedPlaces.length > 0 ? (
                  <ol className="mt-2 space-y-2 sm:space-y-1.5">
                    {selectedPlaces.map((place, index) => (
                      <li
                        key={place.id}
                        className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-line/70 bg-white/85 px-3 py-2.5 sm:min-h-12 sm:gap-2 sm:rounded-xl sm:px-2.5 sm:py-2"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-[12.5px] font-extrabold tabular-nums text-cream sm:h-6 sm:w-6 sm:text-[10.5px]">
                          {formatNumber(index + 1)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14.5px] font-bold text-ink sm:text-[12.5px]">
                            {place.name}
                          </span>
                          <span className="block truncate text-[12px] font-medium text-muted sm:text-[10.5px]">
                            {place.country || t("common.somewhere")}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => moveStop(place.id, -1)}
                            disabled={index === 0}
                            aria-label={t("trip.modal.moveUp", { name: place.name })}
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-30 sm:h-7 sm:w-7"
                          >
                            <ChevronUp className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={2.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveStop(place.id, 1)}
                            disabled={index === selectedPlaces.length - 1}
                            aria-label={t("trip.modal.moveDown", { name: place.name })}
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-30 sm:h-7 sm:w-7"
                          >
                            <ChevronDown className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={2.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeStop(place.id)}
                            aria-label={t("trip.modal.removeStop", { name: place.name })}
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-coral/10 hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 sm:h-7 sm:w-7"
                          >
                            <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={2.5} />
                          </button>
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 rounded-xl border border-dashed border-line-strong/70 px-3 py-2.5 text-[11px] leading-relaxed text-muted/70">
                    {t("trip.modal.noStops")}
                  </p>
                )}
                {fieldErrors.placeIds ? (
                  <p role="alert" className="mt-2 px-1 text-[11.5px] font-semibold text-coral">
                    {fieldErrors.placeIds}
                  </p>
                ) : null}
              </div>

              {places.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-line-strong/70 px-3 py-2.5 text-[11.5px] leading-relaxed text-muted/75">
                  {t("trip.modal.noPlaces")}
                </p>
              ) : (
                <div className="mt-3 rounded-2xl border border-line/80 bg-white/55 p-2.5">
                  <p className="px-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted/75 sm:text-[10px]">
                    {t("trip.modal.addPlaces")}
                  </p>
                  <div className="relative mt-2">
                    <Search
                      className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted/65"
                      strokeWidth={2.3}
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      aria-label={t("trip.modal.searchLabel")}
                      placeholder={t("trip.modal.searchPlaceholder")}
                      className="h-11 w-full rounded-xl border border-line bg-white/80 ps-9 pe-3 text-[13.5px] font-medium text-ink placeholder:text-muted/55 focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-9 sm:text-[12px]"
                    />
                  </div>
                  <div className="atlas-scroll mt-2 max-h-[260px] space-y-1.5 overflow-y-auto pe-1 sm:max-h-[190px] sm:space-y-1">
                    {availablePlaces.length > 0 ? (
                      availablePlaces.map((place) => {
                        const meta = CATEGORY_META[place.category];
                        return (
                          <button
                            key={place.id}
                            type="button"
                            onClick={() => addStop(place.id)}
                            aria-label={t("trip.modal.addStop", { name: place.name })}
                            className="flex min-h-[60px] w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-start transition-colors hover:bg-paper focus-visible:bg-paper focus-visible:outline-none sm:min-h-0 sm:gap-2.5 sm:rounded-xl sm:px-2 sm:py-1.5"
                          >
                            <span
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-7 sm:w-7 sm:rounded-lg"
                              style={{ backgroundColor: meta.softColor, color: meta.color }}
                            >
                              <CategoryIcon
                                category={place.category}
                                className="h-5 w-5 sm:h-3.5 sm:w-3.5"
                                strokeWidth={2.2}
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14.5px] font-bold text-ink sm:text-[12.5px]">
                                {place.name}
                              </span>
                              <span className="block truncate text-[12px] font-medium text-muted sm:text-[10.5px]">
                                {place.country || t("common.somewhere")}
                              </span>
                            </span>
                            <Plus className="h-5 w-5 shrink-0 text-forest sm:h-3.5 sm:w-3.5" strokeWidth={2.6} />
                          </button>
                        );
                      })
                    ) : (
                      <p className="px-2 py-2 text-[11.5px] leading-relaxed text-muted/70">
                        {normalizedQuery ? t("trip.modal.noMatchingPlaces") : t("trip.modal.noAvailablePlaces")}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Cover photo */}
            <div>
              <p className="atlas-label">{t("trip.modal.cover")}</p>
              <p className="mt-1 hidden text-[11px] leading-relaxed text-muted/70 lg:block">{t("trip.modal.coverHelp")}</p>
              {coverLoading && coverOptions.length === 0 ? (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-muted/70" role="status">
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  {t("trip.modal.coverLoading")}
                </p>
              ) : selectedIds.length === 0 ? null : coverOptions.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-line-strong/70 px-3 py-2.5 text-[11px] leading-relaxed text-muted/70">
                  {t("trip.modal.noPhotos")}
                </p>
              ) : (
                <div className="mt-2 grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCover(null);
                      clearError("cover");
                    }}
                    aria-pressed={cover === null}
                    className={cx(
                      "flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border text-[9.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
                      cover === null
                        ? "border-forest bg-sage text-forest ring-1 ring-forest/25"
                        : "border-line bg-paper/60 text-muted hover:border-line-strong hover:bg-white",
                    )}
                  >
                    <ImageOff className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    {t("trip.modal.coverNone")}
                  </button>
                  {coverOptions.map((option) => {
                    const selected =
                      cover?.placeId === option.placeId && cover.imageId === option.image.id;
                    return (
                      <button
                        key={`${option.placeId}:${option.image.id}`}
                        type="button"
                        onClick={() => {
                          setCover({ placeId: option.placeId, imageId: option.image.id });
                          clearError("cover");
                        }}
                        aria-pressed={selected}
                        aria-label={t("trip.modal.coverPhotoAria", { place: option.placeName })}
                        className={cx(
                          "relative aspect-square overflow-hidden rounded-xl border bg-paper/60 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/50",
                          selected
                            ? "border-forest ring-2 ring-forest/35"
                            : "border-line hover:border-line-strong",
                        )}
                      >
                        <Image
                          src={placeImageUrl(option.placeId, option.image.id)}
                          alt=""
                          fill
                          unoptimized
                          sizes="96px"
                          className="object-cover"
                        />
                        {selected ? (
                          <span className="absolute end-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-forest text-white shadow-sm">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
              {fieldErrors.cover ? (
                <p role="alert" className="mt-1.5 text-[11.5px] font-semibold text-coral">
                  {fieldErrors.cover}
                </p>
              ) : null}
            </div>

            {formError ? (
              <p role="alert" className="rounded-xl border border-coral/25 bg-coral/[0.07] px-3.5 py-2.5 text-[12.5px] font-semibold leading-relaxed text-danger">
                {formError}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-line/70 bg-cream/95 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:px-7 sm:pb-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              aria-label={t("trip.modal.cancel")}
              title={t("trip.modal.cancel")}
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-white/70 text-ink transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-50 sm:h-auto sm:w-auto sm:px-4 sm:py-2.5 sm:text-[12.5px] sm:font-bold"
            >
              <X className="h-5 w-5 sm:hidden" strokeWidth={2.4} aria-hidden="true" />
              <span className="hidden sm:inline">{t("trip.modal.cancel")}</span>
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-coral px-5 text-[13.5px] font-bold text-white shadow-[0_12px_24px_-14px_rgba(226,99,74,0.9)] transition-all duration-200 hover:-translate-y-px hover:bg-coral-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0 sm:h-auto sm:min-w-[132px] sm:flex-none sm:py-2.5 sm:text-[12.5px]"
            >
              {submitting ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" strokeWidth={2.4} />
                  {t("trip.modal.saving")}
                </>
              ) : editing ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.6} />
                  {t("trip.modal.save")}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  {t("trip.modal.create")}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

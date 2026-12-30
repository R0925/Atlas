"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  CATEGORY_KEYS,
  CATEGORY_META,
  PLACE_NOTES_MAX,
  STATUS_KEYS,
  placeInputSchema,
  type GeocodeResult,
  type Place,
  type PlaceCategory,
  type PlaceInput,
  type PlaceStatus,
} from "@atlas/shared";
import { Check, LoaderCircle, MapPin, Search, Star, X } from "lucide-react";
import { ApiClientError, geocodePlaces } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { STATUS_STYLES } from "@/lib/ui";
import { serverFieldMessage, validationMessage } from "@/lib/validation";
import { CategoryIcon } from "./CategoryIcon";
import { RichNotesEditor } from "./RichNotesEditor";

export type PlaceModalState =
  | { key: string; mode: "create"; initialCoords?: { lat: number; lng: number } }
  | { key: string; mode: "edit"; place: Place };

interface PlaceModalProps {
  state: PlaceModalState;
  onClose: () => void;
  onSubmit: (input: PlaceInput, editingId?: string) => Promise<void>;
}

type GeoStatus = "idle" | "loading" | "done" | "error";

const inputClass =
  "h-11 w-full rounded-xl border border-line bg-white/75 px-3.5 text-[13.5px] font-medium text-ink placeholder:text-muted/50 transition-colors focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10";

/** Slide the category highlight across the 3x2 grid, mirrored for RTL. */
function categoryPillTransform(index: number, dir: "ltr" | "rtl"): string {
  const column = index % 3;
  const row = Math.floor(index / 3);
  const x =
    column === 0
      ? "0px"
      : `calc(${dir === "rtl" ? "-" : ""}${column * 100}% ${dir === "rtl" ? "-" : "+"} ${column * 0.5}rem)`;
  const y = row === 0 ? "0px" : `calc(${row * 100}% + ${row * 0.5}rem)`;
  return `translate(${x}, ${y})`;
}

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

export function PlaceModal({ state, onClose, onSubmit }: PlaceModalProps) {
  const { t, dir, locale, formatNumber, formatCoordinates } = useI18n();
  const editing = state.mode === "edit" ? state.place : null;
  const pinCoords = state.mode === "create" ? state.initialCoords ?? null : null;

  const [name, setName] = useState(editing?.name ?? "");
  const [country, setCountry] = useState(editing?.country ?? "");
  const [category, setCategory] = useState<PlaceCategory>(editing?.category ?? "city");
  const [status, setStatus] = useState<PlaceStatus>(editing?.status ?? "dreaming");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [rating, setRating] = useState<number | null>(editing?.rating ?? null);

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    editing ? { lat: editing.lat, lng: editing.lng } : pinCoords,
  );
  const [latText, setLatText] = useState(coords ? String(coords.lat) : "");
  const [lngText, setLngText] = useState(coords ? String(coords.lng) : "");
  const [showCoords, setShowCoords] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [geoStatus, setGeoStatus] = useState<GeoStatus>("idle");
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoOpen, setGeoOpen] = useState(false);
  const skipSearchRef = useRef<string | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);

  function clearError(key: string) {
    setFieldErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  /* Debounced place search (create mode only). Input handlers set the loading state. */
  useEffect(() => {
    if (editing) return;
    const trimmed = query.trim();
    if (trimmed.length < 2 || trimmed === skipSearchRef.current) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const found = await geocodePlaces(trimmed, controller.signal, locale);
        if (controller.signal.aborted) return;
        setResults(found);
        setGeoStatus("done");
        setGeoOpen(true);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (controller.signal.aborted) return;
        setResults([]);
        setGeoStatus("error");
        setGeoError(error instanceof ApiClientError ? errorMessage(error, t) : t("errors.geocodeUnavailable"));
        setGeoOpen(true);
      }
    }, 450);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, editing, locale, t]);

  function handleQueryChange(value: string) {
    skipSearchRef.current = null;
    setQuery(value);
    setGeoOpen(false);
    setGeoError(null);
    if (value.trim().length < 2) {
      setResults([]);
      setGeoStatus("idle");
    } else {
      setGeoStatus("loading");
    }
  }

  /* Close the suggestions when clicking elsewhere */
  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setGeoOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  /* Escape closes the dialog (or the suggestions first) */
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (geoOpen) {
        setGeoOpen(false);
        return;
      }
      if (!submitting) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [geoOpen, onClose, submitting]);

  function chooseResult(result: GeocodeResult) {
    const label = `${result.name}${result.country ? `, ${result.country}` : ""}`;
    skipSearchRef.current = label;
    setQuery(label);
    setResults([]);
    setGeoStatus("idle");
    setGeoOpen(false);

    setName(result.name.slice(0, 80));
    if (result.country) setCountry(result.country.slice(0, 80));
    setCoords({ lat: result.lat, lng: result.lng });
    setLatText(String(result.lat));
    setLngText(String(result.lng));
    setShowCoords(false);
    clearError("name");
    clearError("country");
    clearError("coords");
    clearError("lat");
    clearError("lng");
  }

  function changeStatus(next: PlaceStatus) {
    setStatus(next);
    if (next !== "visited") setRating(null);
    clearError("status");
  }

  function toggleManualCoords() {
    if (!showCoords) {
      if (coords) {
        setLatText(String(coords.lat));
        setLngText(String(coords.lng));
      }
    }
    setShowCoords((value) => !value);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    const errors: Record<string, string> = {};

    let lat = coords?.lat ?? Number.NaN;
    let lng = coords?.lng ?? Number.NaN;
    if (showCoords) {
      lat = latText.trim() === "" ? Number.NaN : Number(latText);
      lng = lngText.trim() === "" ? Number.NaN : Number(lngText);
    }

    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    if (!hasCoords) {
      errors.coords = t("modal.coordsRequired");
    }

    const candidate = {
      name,
      country,
      category,
      status,
      notes,
      lat: Number.isFinite(lat) ? lat : 0,
      lng: Number.isFinite(lng) ? lng : 0,
      rating: status === "visited" ? rating : null,
    };

    const parsed = placeInputSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] !== undefined ? String(issue.path[0]) : "_root";
        if (errors[key]) continue;
        if (!hasCoords && (key === "lat" || key === "lng")) continue;
        errors[key] = validationMessage(issue, t);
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
            mapped[key] = serverFieldMessage(key, t);
          }
          setFieldErrors((previous) => ({ ...previous, ...mapped }));
        } else {
          setFormError(errorMessage(error, t));
        }
      } else {
        setFormError(t("errors.saveGeneric"));
      }
      setSubmitting(false);
    }
  }

  const isCreate = !editing;
  const closeDisabled = submitting;

  return (
    <div
      className="atlas-backdrop fixed inset-0 z-[2000] flex items-end justify-center bg-[#13241e]/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="place-modal-title"
        className="atlas-modal flex max-h-[94dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-t-[28px] border border-white/50 bg-cream shadow-[0_35px_90px_-25px_rgba(15,30,24,0.65)] sm:max-h-[90dvh] sm:rounded-[28px]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line/70 px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.17em] text-coral">
              <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-hidden="true" />
              {editing ? t("modal.eyebrow.edit") : pinCoords ? t("modal.eyebrow.newPin") : t("modal.eyebrow.newPlace")}
            </p>
            <h2
              id="place-modal-title"
              className="mt-1.5 font-display text-[26px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[28px]"
            >
              {editing ? t("modal.title.edit") : t("modal.title.create")}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              {editing ? t("modal.subtitle.edit") : t("modal.subtitle.create")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            aria-label={t("modal.close")}
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-white/60 text-muted transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={2.3} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="atlas-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
            {/* Destination search */}
            {isCreate ? (
              <div ref={searchRef} className="relative">
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <label htmlFor="destination-search" className="atlas-label">
                    {t("modal.findDestination")}
                  </label>
                </div>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/65"
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                  <input
                    id="destination-search"
                    type="text"
                    value={query}
                    autoFocus={!pinCoords}
                    autoComplete="off"
                    spellCheck={false}
                    role="combobox"
                    aria-expanded={geoOpen}
                    aria-controls="destination-results"
                    aria-autocomplete="list"
                    onChange={(event) => handleQueryChange(event.target.value)}
                    onFocus={() => {
                      if (results.length > 0 && query.trim() !== skipSearchRef.current) setGeoOpen(true);
                    }}
                    placeholder={t("modal.searchPlaceholder")}
                    className={cx(inputClass, "ps-10 pe-10")}
                  />
                  {geoStatus === "loading" ? (
                    <LoaderCircle
                      className="absolute end-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-forest"
                      strokeWidth={2.3}
                      aria-label={t("modal.searching")}
                    />
                  ) : null}
                </div>

                {geoOpen ? (
                  <div
                    id="destination-results"
                    role="listbox"
                    aria-label={t("modal.suggestions")}
                    className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-[250px] overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-[0_24px_50px_-18px_rgba(28,42,36,0.45)]"
                  >
                    {geoStatus === "done" && results.length > 0
                      ? results.map((result, index) => (
                          <button
                            key={`${result.lat}-${result.lng}-${index}`}
                            type="button"
                            role="option"
                            aria-selected="false"
                            onClick={() => chooseResult(result)}
                            className="flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-start transition-colors hover:bg-paper focus-visible:bg-paper focus-visible:outline-none"
                          >
                            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sage text-forest">
                              <MapPin className="h-3.5 w-3.5" strokeWidth={2.3} />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-bold text-ink">{result.name}</span>
                              <span className="mt-0.5 line-clamp-2 block text-[11.5px] leading-snug text-muted">
                                {result.displayName}
                              </span>
                            </span>
                          </button>
                        ))
                      : null}

                    {geoStatus === "done" && results.length === 0 ? (
                      <p className="px-3 py-3 text-[12.5px] leading-relaxed text-muted">
                        {t("modal.noResults", { query: query.trim() })}
                      </p>
                    ) : null}

                    {geoStatus === "error" ? (
                      <p className="px-3 py-3 text-[12.5px] leading-relaxed text-danger">
                        {geoError ?? t("errors.geocodeUnavailable")}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <p className="mt-1.5 text-[11px] leading-relaxed text-muted/70">{t("modal.pickHint")}</p>
              </div>
            ) : null}

            {/* Name + country */}
            <div className="grid gap-3 sm:grid-cols-[1.3fr_1fr]">
              <Field label={t("modal.name")} htmlFor="place-name" error={fieldErrors.name}>
                <input
                  id="place-name"
                  type="text"
                  value={name}
                  autoFocus={Boolean(pinCoords) || Boolean(editing)}
                  maxLength={80}
                  onChange={(event) => {
                    setName(event.target.value);
                    clearError("name");
                  }}
                  aria-invalid={Boolean(fieldErrors.name)}
                  placeholder={t("modal.namePlaceholder")}
                  className={cx(inputClass, fieldErrors.name && "border-coral/60")}
                />
              </Field>
              <Field label={t("modal.country")} htmlFor="place-country" error={fieldErrors.country}>
                <input
                  id="place-country"
                  type="text"
                  value={country}
                  maxLength={80}
                  onChange={(event) => {
                    setCountry(event.target.value);
                    clearError("country");
                  }}
                  aria-invalid={Boolean(fieldErrors.country)}
                  placeholder={t("modal.countryPlaceholder")}
                  className={cx(inputClass, fieldErrors.country && "border-coral/60")}
                />
              </Field>
            </div>

            {/* Category */}
            <div>
              <p className="atlas-label mb-1.5">{t("modal.categoryQuestion")}</p>
              <div className="relative grid grid-cols-3 gap-2" role="group" aria-label={t("modal.categoryGroup")}>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute start-0 top-0 h-[calc((100%_-_0.5rem)/2)] w-[calc((100%_-_1rem)/3)] rounded-xl shadow-[0_10px_18px_-12px_rgba(28,42,36,0.75)] transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                  style={{
                    backgroundColor: CATEGORY_META[category].color,
                    transform: categoryPillTransform(CATEGORY_KEYS.indexOf(category), dir),
                  }}
                />
                {CATEGORY_KEYS.map((key) => {
                  const active = category === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setCategory(key);
                        clearError("category");
                      }}
                      aria-pressed={active}
                      className={cx(
                        "relative z-10 flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-[12px] font-bold transition-[color,border-color,background-color,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
                        active
                          ? "border-transparent text-white"
                          : "border-line/80 bg-white/60 text-muted hover:border-line-strong hover:bg-white hover:text-ink",
                      )}
                    >
                      <CategoryIcon category={key} className="h-4 w-4 shrink-0" strokeWidth={2.2} />
                      <span>{t(`category.${key}.short`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Status */}
            <div>
              <p className="atlas-label mb-1.5">{t("modal.statusQuestion")}</p>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("modal.statusGroup")}>
                {STATUS_KEYS.map((key) => {
                  const active = status === key;
                  const style = STATUS_STYLES[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => changeStatus(key)}
                      aria-pressed={active}
                      className={cx(
                        "flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-[12px] font-bold transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
                        active
                          ? cx("border-transparent shadow-[0_10px_18px_-12px_rgba(28,42,36,0.6)]", style.pill)
                          : "border-line/80 bg-white/60 text-muted hover:border-line-strong hover:bg-white hover:text-ink",
                      )}
                    >
                      <span className={cx("h-1.5 w-1.5 rounded-full", style.dot)} aria-hidden="true" />
                      {t(`status.${key}.label`)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rating when visited */}
            {status === "visited" ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-line/80 bg-paper/60 px-4 py-3">
                <div>
                  <p className="atlas-label">{t("modal.yourRating")}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted/80">
                    {rating
                      ? t("modal.ratingSet", { rating: formatNumber(rating) })
                      : t("modal.ratingEmpty")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label={t("modal.ratingGroup")}>
                  {[1, 2, 3, 4, 5].map((star) => {
                    const filled = rating !== null && star <= rating;
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() => {
                          setRating(star === rating ? null : star);
                          clearError("rating");
                        }}
                        aria-label={t(star === 1 ? "detail.starAria.one" : "detail.starAria.other", {
                          star: formatNumber(star),
                        })}
                        aria-pressed={rating === star}
                        className="rounded-md p-0.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                      >
                        <Star
                          className={cx(
                            "h-[21px] w-[21px]",
                            filled ? "fill-[#E3A53F] text-[#E3A53F]" : "fill-transparent text-line-strong hover:text-[#D9B36B]",
                          )}
                          strokeWidth={1.9}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Notes */}
            <Field
              label={t("modal.notes")}
              htmlFor="place-notes"
              error={fieldErrors.notes}
              hint={t("modal.notesCounter", { count: formatNumber(notes.length), max: formatNumber(PLACE_NOTES_MAX) })}
            >
              <RichNotesEditor
                id="place-notes"
                value={notes}
                onChange={(value) => {
                  setNotes(value);
                  clearError("notes");
                }}
                invalid={Boolean(fieldErrors.notes)}
              />
            </Field>

            {/* Coordinates */}
            <div className="rounded-2xl border border-line/80 bg-paper/60 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sage text-forest">
                    <MapPin className="h-3.5 w-3.5" strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0">
                    <p className="atlas-label">{t("modal.location")}</p>
                    {coords && !showCoords ? (
                      <p className="mt-0.5 truncate font-mono text-[11.5px] font-medium text-ink/80">
                        {formatCoordinates(coords.lat, coords.lng, 4)}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
                        {showCoords ? t("modal.locationHelp") : t("modal.noPinYet")}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleManualCoords}
                  className="shrink-0 rounded-full px-2 py-1 text-[11px] font-bold text-forest underline decoration-forest/30 underline-offset-2 transition-colors hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                >
                  {showCoords ? t("modal.done") : coords ? t("modal.adjust") : t("modal.enterManually")}
                </button>
              </div>

              {showCoords ? (
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="place-lat" className="mb-1 block text-[10.5px] font-bold text-muted">
                      {t("modal.latitude")}
                    </label>
                    <input
                      id="place-lat"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={latText}
                      onChange={(event) => {
                        setLatText(event.target.value);
                        clearError("lat");
                        clearError("coords");
                      }}
                      placeholder="35.0116"
                      className={cx(inputClass, "h-10 font-mono text-[12.5px]", fieldErrors.lat && "border-coral/60")}
                    />
                  </div>
                  <div>
                    <label htmlFor="place-lng" className="mb-1 block text-[10.5px] font-bold text-muted">
                      {t("modal.longitude")}
                    </label>
                    <input
                      id="place-lng"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={lngText}
                      onChange={(event) => {
                        setLngText(event.target.value);
                        clearError("lng");
                        clearError("coords");
                      }}
                      placeholder="135.7681"
                      className={cx(inputClass, "h-10 font-mono text-[12.5px]", fieldErrors.lng && "border-coral/60")}
                    />
                  </div>
                </div>
              ) : null}

              {fieldErrors.coords ? (
                <p role="alert" className="mt-2 text-[11.5px] font-semibold leading-snug text-coral">
                  {fieldErrors.coords}
                </p>
              ) : null}
              {fieldErrors.lat ? (
                <p role="alert" className="mt-2 text-[11.5px] font-semibold leading-snug text-coral">
                  {fieldErrors.lat}
                </p>
              ) : null}
              {fieldErrors.lng ? (
                <p role="alert" className="mt-2 text-[11.5px] font-semibold leading-snug text-coral">
                  {fieldErrors.lng}
                </p>
              ) : null}
            </div>

            {formError ? (
              <p role="alert" className="rounded-xl border border-coral/25 bg-coral/[0.07] px-3.5 py-2.5 text-[12.5px] font-semibold leading-relaxed text-danger">
                {formError}
              </p>
            ) : null}
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-line/70 bg-cream/95 px-5 py-4 sm:px-7">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-line-strong bg-white/70 px-4 py-2.5 text-[12.5px] font-bold text-ink transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-50"
            >
              {t("modal.cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-w-[132px] items-center justify-center gap-2 rounded-xl bg-coral px-5 py-2.5 text-[12.5px] font-bold text-white shadow-[0_12px_24px_-14px_rgba(226,99,74,0.9)] transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:bg-coral-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0"
            >
              {submitting ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" strokeWidth={2.4} />
                  {t("modal.saving")}
                </>
              ) : editing ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.6} />
                  {t("modal.saveChanges")}
                </>
              ) : (
                <>
                  <MapPin className="h-4 w-4" strokeWidth={2.4} />
                  {t("modal.addToAtlas")}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

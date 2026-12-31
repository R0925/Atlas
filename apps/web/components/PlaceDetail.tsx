"use client";

import { useEffect, useRef, useState } from "react";
import {
  CATEGORY_META,
  STATUS_KEYS,
  type Place,
  type PlaceStatus,
} from "@atlas/shared";
import Image from "next/image";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ImagePlus,
  LoaderCircle,
  MapPin,
  Pencil,
  Sparkles,
  Star,
  Trash2,
  Video,
  X,
} from "lucide-react";
import {
  deletePlaceImage,
  deletePlaceVideo,
  fetchPlaceImages,
  fetchPlaceVideos,
  MAX_PLACE_IMAGES,
  MAX_PLACE_VIDEOS,
  placeImageUrl,
  placeVideoUrl,
  uploadPlaceImage,
  uploadPlaceVideo,
  type PlaceImage,
  type PlaceVideo,
} from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { CategoryIcon } from "./CategoryIcon";
import { NotesView } from "./NotesView";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { STATUS_STYLES } from "@/lib/ui";

interface PlaceDetailProps {
  place: Place;
  onClose: () => void;
  onEdit: () => void;
  onStatusChange: (status: PlaceStatus) => Promise<void>;
  onRatingChange: (rating: number | null) => Promise<void>;
  onNotesChange: (notes: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

type Pending = "status" | "rating" | "delete" | null;

export function PlaceDetail({
  place,
  onClose,
  onEdit,
  onStatusChange,
  onRatingChange,
  onNotesChange,
  onDelete,
}: PlaceDetailProps) {
  const { t, count, formatCoordinates, formatDate, formatNumber, formatRating } = useI18n();
  const meta = CATEGORY_META[place.category];
  const [pending, setPending] = useState<Pending>(null);
  const [notesPending, setNotesPending] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [images, setImages] = useState<PlaceImage[]>([]);
  const [imagesLoading, setImagesLoading] = useState(true);
  const [imagesUploading, setImagesUploading] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [videos, setVideos] = useState<PlaceVideo[]>([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [videosUploading, setVideosUploading] = useState(false);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    let cancelled = false;
    fetchPlaceImages(place.id)
      .then((items) => {
        if (!cancelled) {
          setImages(items);
          setImageError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setImageError(errorMessage(error, t));
      })
      .finally(() => {
        if (!cancelled) setImagesLoading(false);
      });
    fetchPlaceVideos(place.id)
      .then((items) => {
        if (!cancelled) {
          setVideos(items);
          setVideoError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setVideoError(errorMessage(error, t));
      })
      .finally(() => {
        if (!cancelled) setVideosLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [place.id, t]);

  async function addImages(files: FileList | null) {
    if (!files || files.length === 0 || imagesUploading) return;
    setImageError(null);
    const availableSlots = Math.max(0, MAX_PLACE_IMAGES - images.length);
    if (availableSlots === 0) {
      setImageError(t("detail.imageLimit"));
      return;
    }
    const selected = Array.from(files);
    if (selected.length > availableSlots) setImageError(t("detail.imageLimit"));
    setImagesUploading(true);
    try {
      for (const file of selected.slice(0, availableSlots)) {
        const uploaded = await uploadPlaceImage(place.id, file);
        setImages((current) => [...current, uploaded]);
      }
    } catch (error) {
      setImageError(errorMessage(error, t));
    } finally {
      setImagesUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  }

  async function removeImage(image: PlaceImage) {
    if (deletingImageId || imagesUploading) return;
    setImageError(null);
    setDeletingImageId(image.id);
    try {
      await deletePlaceImage(place.id, image.id);
      setImages((current) => current.filter((item) => item.id !== image.id));
    } catch (error) {
      setImageError(errorMessage(error, t));
    } finally {
      setDeletingImageId(null);
    }
  }

  async function addVideos(files: FileList | null) {
    if (!files || files.length === 0 || videosUploading) return;
    setVideoError(null);
    const availableSlots = Math.max(0, MAX_PLACE_VIDEOS - videos.length);
    if (availableSlots === 0) {
      setVideoError(t("detail.videoLimit"));
      return;
    }
    const selected = Array.from(files);
    if (selected.length > availableSlots) setVideoError(t("detail.videoLimit"));
    setVideosUploading(true);
    try {
      for (const file of selected.slice(0, availableSlots)) {
        const uploaded = await uploadPlaceVideo(place.id, file);
        setVideos((current) => [...current, uploaded]);
      }
    } catch (error) {
      setVideoError(errorMessage(error, t));
    } finally {
      setVideosUploading(false);
      if (videoInputRef.current) videoInputRef.current.value = "";
    }
  }

  async function removeVideo(video: PlaceVideo) {
    if (deletingVideoId || videosUploading) return;
    setVideoError(null);
    setDeletingVideoId(video.id);
    try {
      await deletePlaceVideo(place.id, video.id);
      setVideos((current) => current.filter((item) => item.id !== video.id));
    } catch (error) {
      setVideoError(errorMessage(error, t));
    } finally {
      setDeletingVideoId(null);
    }
  }

  async function changeStatus(next: PlaceStatus) {
    if (next === place.status || pending) return;
    setPending("status");
    try {
      await onStatusChange(next);
    } finally {
      setPending(null);
    }
  }

  async function changeRating(next: number | null) {
    if (pending) return;
    setPending("rating");
    try {
      await onRatingChange(next);
    } finally {
      setPending(null);
    }
  }

  async function removePlace() {
    if (pending) return;
    setPending("delete");
    try {
      await onDelete();
    } catch {
      setPending(null);
      setConfirmingDelete(false);
    }
  }

  const busy = pending !== null;

  return (
    <aside
      aria-label={t("detail.aria", { name: place.name })}
      className="atlas-detail fixed inset-x-0 bottom-0 z-[1200] flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[28px] border border-line bg-cream shadow-[0_-24px_70px_-25px_rgba(28,42,36,0.55)] lg:absolute lg:inset-x-auto lg:bottom-4 lg:end-4 lg:top-[76px] lg:max-h-none lg:w-[356px] lg:rounded-[26px] lg:shadow-[0_28px_70px_-30px_rgba(28,42,36,0.55)]"
    >
      <div className="absolute left-1/2 top-2.5 z-10 h-1 w-10 -translate-x-1/2 rounded-full bg-ink/15 lg:hidden" aria-hidden="true" />

      <div
        className="relative shrink-0 overflow-hidden px-5 pb-5 pt-7 lg:pt-5"
        style={{ background: `linear-gradient(140deg, ${meta.softColor} 0%, #FCFAF5 82%)` }}
      >
        <CategoryIcon
          category={place.category}
          className="pointer-events-none absolute -end-5 -top-3 h-32 w-32 rotate-12 text-ink opacity-[0.055]"
          strokeWidth={1.3}
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-white/80 shadow-[0_8px_18px_-14px_rgba(28,42,36,0.6)] ring-1 ring-ink/5"
              style={{ color: meta.color }}
            >
              <CategoryIcon category={place.category} className="h-5 w-5" strokeWidth={2.1} />
            </span>
            <div>
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-muted/80">
                {t(`category.${place.category}.label`)}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[12px] font-bold text-ink/75">
                <MapPin className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
                {place.country || t("common.somewhere")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("detail.close")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/75 text-muted ring-1 ring-ink/5 transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 lg:h-8 lg:w-8"
          >
            <X className="h-[18px] w-[18px] lg:h-4 lg:w-4" strokeWidth={2.4} />
          </button>
        </div>

        <h2 className="relative mt-3 font-display text-[28px] font-semibold leading-[1.06] tracking-[-0.025em] text-ink lg:mt-4 lg:text-[31px]">
          {place.name}
        </h2>
      </div>

      <div className="atlas-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-4">
        {/* Status */}
        <div>
          <div className="flex items-center justify-between">
            <span className="atlas-label">{t("detail.status")}</span>
            {pending === "status" ? <span className="text-[10.5px] font-semibold text-muted">{t("detail.saving")}</span> : null}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label={t("detail.changeStatus")}>
            {STATUS_KEYS.map((key) => {
              const active = place.status === key;
              const style = STATUS_STYLES[key];
              const StatusIcon = key === "dreaming" ? Sparkles : key === "planned" ? CalendarDays : Check;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => void changeStatus(key)}
                  aria-pressed={active}
                  className={cx(
                    "flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11.5px] font-bold transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:cursor-wait disabled:opacity-60 lg:min-h-0 lg:flex-row lg:gap-1.5 lg:py-2",
                    active
                      ? cx("border-transparent shadow-[0_8px_16px_-12px_rgba(28,42,36,0.7)]", style.pill)
                      : "border-line/80 bg-white/50 text-muted hover:border-line-strong hover:bg-white hover:text-ink",
                  )}
                >
                  <StatusIcon className="h-[22px] w-[22px] shrink-0 lg:hidden" strokeWidth={2.3} aria-hidden="true" />
                  <span
                    className={cx("hidden h-1.5 w-1.5 shrink-0 rounded-full lg:block", style.dot)}
                    aria-hidden="true"
                  />
                  <span className="max-w-full truncate">{t(`status.${key}.label`)}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 hidden text-[11.5px] leading-relaxed text-muted/80 lg:block">
            {t(`status.${place.status}.description`)}
          </p>
        </div>

        {/* Rating */}
        {place.status === "visited" ? (
          <div className="mt-4 rounded-2xl border border-line/80 bg-paper/55 px-3.5 py-3">
            <div className="flex items-center justify-between">
              <span className="atlas-label">{t("detail.yourRating")}</span>
              {place.rating ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void changeRating(null)}
                  className="text-[10.5px] font-bold text-muted underline decoration-line-strong underline-offset-2 transition-colors hover:text-ink disabled:opacity-50"
                >
                  {t("detail.clearRating")}
                </button>
              ) : (
                <span className="hidden text-[10.5px] font-semibold text-muted/75 lg:inline">
                  {t("detail.tapToRate")}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-center gap-1" role="group" aria-label={t("detail.rateGroup")}>
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = place.rating !== null && star <= place.rating;
                return (
                  <button
                    key={star}
                    type="button"
                    disabled={busy}
                    onClick={() => void changeRating(star === place.rating ? null : star)}
                    aria-label={t(star === 1 ? "detail.starAria.one" : "detail.starAria.other", {
                      star: formatNumber(star),
                    })}
                    aria-pressed={place.rating === star}
                    className="rounded-lg p-1 transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:cursor-wait disabled:opacity-60 lg:p-0.5"
                  >
                    <Star
                      className={cx(
                        "h-7 w-7 transition-colors lg:h-[22px] lg:w-[22px]",
                        filled ? "fill-[#E3A53F] text-[#E3A53F]" : "fill-transparent text-line-strong hover:text-[#D9B36B]",
                      )}
                      strokeWidth={1.9}
                    />
                  </button>
                );
              })}
              {place.rating ? (
                <span className="ms-1.5 font-display text-[17px] font-semibold text-ink">{formatRating(place.rating)}</span>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Notes */}
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <span className="atlas-label">{t("detail.fieldNotes")}</span>
            {/* <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              <Pencil className="h-2.5 w-2.5" strokeWidth={2.5} />
              {t("detail.edit")}
            </button> */}
          </div>
          <NotesView
            notes={place.notes}
            pending={notesPending}
            onToggleChecklist={async (next) => {
              if (notesPending) return;
              setNotesPending(true);
              try {
                await onNotesChange(next);
              } finally {
                setNotesPending(false);
              }
            }}
          />
        </div>

        {/* Photo & video gallery */}
        <section className="mt-4" aria-label={t("detail.gallery")}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="atlas-label">{t("detail.gallery")}</span>
              <span className="text-[10px] font-bold tabular-nums text-muted/65">
                {count(images.length, "detail.galleryCount.one", "detail.galleryCount.other")}
                <span aria-hidden="true"> · </span>
                {count(videos.length, "detail.videoCount.one", "detail.videoCount.other")}
              </span>
            </div>
            <p className="mt-1 hidden text-[10px] leading-relaxed text-muted/70 lg:block">{t("detail.galleryHelp")}</p>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:gap-1.5">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={imagesUploading || images.length >= MAX_PLACE_IMAGES}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-white/70 px-3 text-[12px] font-bold text-forest transition-colors hover:border-forest/40 hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:cursor-wait disabled:opacity-50 lg:h-auto lg:gap-1 lg:rounded-full lg:px-2.5 lg:py-1.5 lg:text-[10.5px]"
            >
              {imagesUploading ? (
                <LoaderCircle className="h-4 w-4 animate-spin lg:h-3 lg:w-3" />
              ) : (
                <ImagePlus className="h-4 w-4 lg:h-3 lg:w-3" />
              )}
              {t(imagesUploading ? "detail.uploadingPhotos" : "detail.addPhotos")}
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              disabled={videosUploading || videos.length >= MAX_PLACE_VIDEOS}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-white/70 px-3 text-[12px] font-bold text-forest transition-colors hover:border-forest/40 hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:cursor-wait disabled:opacity-50 lg:h-auto lg:gap-1 lg:rounded-full lg:px-2.5 lg:py-1.5 lg:text-[10.5px]"
            >
              {videosUploading ? (
                <LoaderCircle className="h-4 w-4 animate-spin lg:h-3 lg:w-3" />
              ) : (
                <Video className="h-4 w-4 lg:h-3 lg:w-3" />
              )}
              {t(videosUploading ? "detail.uploadingVideos" : "detail.addVideos")}
            </button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
              multiple
              disabled={imagesUploading || images.length >= MAX_PLACE_IMAGES}
              className="sr-only"
              aria-label={t("detail.addPhotos")}
              onChange={(event) => void addImages(event.currentTarget.files)}
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/ogg"
              multiple
              disabled={videosUploading || videos.length >= MAX_PLACE_VIDEOS}
              className="sr-only"
              aria-label={t("detail.addVideos")}
              onChange={(event) => void addVideos(event.currentTarget.files)}
            />
          </div>

          {imageError ? (
            <p className="mt-2 rounded-xl border border-coral/25 bg-coral/[0.07] px-3 py-2 text-[10.5px] font-semibold leading-relaxed text-danger" role="alert">
              {imageError}
            </p>
          ) : null}
          {videoError ? (
            <p className="mt-2 rounded-xl border border-coral/25 bg-coral/[0.07] px-3 py-2 text-[10.5px] font-semibold leading-relaxed text-danger" role="alert">
              {videoError}
            </p>
          ) : null}

          {imagesLoading || videosLoading ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted/70" role="status">
              {imagesLoading ? (
                <span className="flex items-center gap-1.5">
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  {t("detail.loadingPhotos")}
                </span>
              ) : null}
              {videosLoading ? (
                <span className="flex items-center gap-1.5">
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  {t("detail.loadingVideos")}
                </span>
              ) : null}
            </div>
          ) : images.length === 0 && videos.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-line-strong/70 px-3 py-2.5 text-[11px] leading-relaxed text-muted/70">
              {t("detail.galleryEmpty")}
            </p>
          ) : (
            <>
              {images.length > 0 ? (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {images.map((image) => (
                    <div key={image.id} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-paper/60">
                      <a
                        href={placeImageUrl(place.id, image.id)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={t("detail.openPhoto", { name: image.name })}
                        className="absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/50"
                      >
                        <Image
                          src={placeImageUrl(place.id, image.id)}
                          alt={image.name}
                          fill
                          unoptimized
                          sizes="(max-width: 1023px) 28vw, 100px"
                          className="object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      </a>
                      <button
                        type="button"
                        onClick={() => void removeImage(image)}
                        disabled={busy || imagesUploading || deletingImageId !== null}
                        aria-label={t("detail.removePhoto", { name: image.name })}
                        className="absolute end-1 top-1 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-white/60 bg-ink/75 text-white opacity-100 shadow-sm transition-colors hover:bg-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait disabled:opacity-50 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                      >
                        {deletingImageId === image.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              {videos.length > 0 ? (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {videos.map((video) => (
                    <div key={video.id} className="group relative aspect-video overflow-hidden rounded-xl border border-line bg-ink shadow-[0_10px_24px_-20px_rgba(28,42,36,0.8)]">
                      <video
                        src={placeVideoUrl(place.id, video.id)}
                        controls
                        playsInline
                        preload="metadata"
                        title={video.name}
                        className="absolute inset-0 h-full w-full bg-ink object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => void removeVideo(video)}
                        disabled={busy || videosUploading || deletingVideoId !== null}
                        aria-label={t("detail.removeVideo", { name: video.name })}
                        className="absolute end-1 top-1 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-white/60 bg-ink/75 text-white opacity-100 shadow-sm transition-colors hover:bg-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait disabled:opacity-50 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                      >
                        {deletingVideoId === video.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </section>

        {/* Coordinates */}
        <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-line/80 bg-white/60 px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="atlas-label">{t("detail.coordinates")}</p>
            <p className="mt-1 font-mono text-[11.5px] font-medium leading-snug tracking-tight text-ink/80">
              {formatCoordinates(place.lat, place.lng, 4)}
            </p>
          </div>
          <a
            href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=10/${place.lat}/${place.lng}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-cream px-3 text-[12px] font-bold text-forest transition-colors hover:border-forest/40 hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 lg:h-auto lg:rounded-full lg:px-2.5 lg:py-1.5 lg:text-[10.5px]"
          >
            {t("detail.openMap")}
            <ArrowUpRight className="h-4 w-4 lg:h-3 lg:w-3" strokeWidth={2.5} />
          </a>
        </div>

        <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] font-medium text-muted/70">
          <CalendarDays className="h-3 w-3 shrink-0" strokeWidth={2.2} />
          <span>{t("detail.added", { date: formatDate(place.createdAt) })}</span>
          {place.updatedAt !== place.createdAt ? (
            <span>
              <span aria-hidden="true">·</span> {t("detail.updated", { date: formatDate(place.updatedAt) })}
            </span>
          ) : null}
        </p>
      </div>

      {/* Footer actions */}
      <div className="shrink-0 border-t border-line/80 bg-cream/95 px-5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3.5 backdrop-blur lg:pb-3.5">
        {confirmingDelete ? (
          <div className="rounded-2xl border border-coral/25 bg-coral/[0.07] p-3">
            <p className="text-[12.5px] font-bold text-ink">{t("detail.confirmTitle", { name: place.name })}</p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{t("detail.confirmBody")}</p>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={busy}
                className="h-12 flex-1 rounded-xl border border-line-strong bg-white px-3 text-[13px] font-bold text-ink transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-60 lg:h-auto lg:py-2 lg:text-[12px]"
              >
                {t("detail.keepIt")}
              </button>
              <button
                type="button"
                onClick={() => void removePlace()}
                disabled={busy}
                className="h-12 flex-1 rounded-xl bg-coral px-3 text-[13px] font-bold text-white transition-colors hover:bg-coral-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 disabled:cursor-wait disabled:opacity-70 lg:h-auto lg:py-2 lg:text-[12px]"
              >
                {pending === "delete" ? t("detail.removing") : t("detail.removePlace")}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEdit}
              disabled={busy}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-ink px-4 text-[13.5px] font-bold text-cream transition-[background-color,border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:bg-forest-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-60 lg:h-auto lg:gap-1.5 lg:py-2.5 lg:text-[12.5px]"
            >
              <Pencil className="h-4 w-4 lg:h-3.5 lg:w-3.5" strokeWidth={2.3} />
              {t("detail.editPlace")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={busy}
              aria-label={t("detail.removeAria", { name: place.name })}
              className="flex h-12 w-12 items-center justify-center rounded-xl border border-line-strong bg-white/70 text-muted transition-colors hover:border-coral/30 hover:bg-coral/10 hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 disabled:opacity-60 lg:h-[38px] lg:w-[38px]"
            >
              <Trash2 className="h-5 w-5 lg:h-4 lg:w-4" strokeWidth={2.1} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Check, KeyRound, LoaderCircle, Mail, MapPin, Trash2, UserRound, X } from "lucide-react";
import {
  ApiClientError,
  avatarUrl,
  changeProfilePassword,
  fetchProfile,
  removeAvatar,
  uploadAvatar,
  updateProfile,
} from "@/lib/api";
import type { AuthUser } from "@/lib/auth";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import type { DictionaryKey } from "@/lib/i18n/dictionaries";

const MAX_AVATAR_BYTES = 8 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);

interface ProfileModalProps {
  user: AuthUser;
  stats: { places: number; countries: number; trips: number };
  onClose: () => void;
  onUserChange: (user: AuthUser) => void;
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function ProfileModal({ user, stats, onClose, onUserChange, onNotify }: ProfileModalProps) {
  const { t, formatNumber } = useI18n();
  const [name, setName] = useState(user.name);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameError, setNameError] = useState<DictionaryKey | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<DictionaryKey | null>(null);
  const [hasPassword, setHasPassword] = useState<boolean | null>(user.hasPassword ?? null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<DictionaryKey | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const avatar = avatarUrl(user.image);
  const trimmedName = name.trim();
  const nameChanged = trimmedName !== user.name;
  const passwordBusy = passwordSaving || avatarBusy || nameSaving;

  useEffect(() => {
    let cancelled = false;
    fetchProfile()
      .then((profile) => {
        if (cancelled) return;
        setHasPassword(profile.hasPassword ?? false);
        onUserChange(profile);
      })
      .catch(() => {
        if (!cancelled) setHasPassword((current) => current ?? true);
      });
    return () => {
      cancelled = true;
    };
  }, [onUserChange]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => dialogRef.current?.focus());
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !avatarBusy && !nameSaving && !passwordSaving) {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKey);
    };
  }, [avatarBusy, nameSaving, passwordSaving, onClose]);

  async function handleNameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nameChanged || nameSaving) return;
    if (trimmedName.length === 0) {
      setNameError("profile.errorName");
      return;
    }
    setNameError(null);
    setNameSaving(true);
    try {
      const updated = await updateProfile({ name: trimmedName });
      onUserChange(updated);
      setName(updated.name);
      onNotify(t("profile.saved"), "success");
    } catch {
      setNameError("profile.errorGeneric");
    } finally {
      setNameSaving(false);
    }
  }

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAvatarError(null);
    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setAvatarError("profile.errorAvatarType");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError("profile.errorAvatarSize");
      return;
    }
    setAvatarBusy(true);
    try {
      const updated = await uploadAvatar(file);
      onUserChange(updated);
      onNotify(t("profile.avatarSaved"), "success");
    } catch {
      setAvatarError("profile.errorGeneric");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordSaving || hasPassword === null) return;
    setPasswordError(null);
    if (hasPassword && currentPassword.trim().length === 0) {
      setPasswordError("profile.errorCurrentPassword");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("auth.errorPasswordShort");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("auth.errorPasswordMismatch");
      return;
    }
    setPasswordSaving(true);
    try {
      const updated = await changeProfilePassword({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
      });
      onUserChange(updated);
      setHasPassword(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onNotify(t(hasPassword ? "profile.passwordSaved" : "profile.passwordSet"), "success");
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.code === "INVALID_PASSWORD") setPasswordError("profile.errorCurrentPassword");
        else if (error.code === "PASSWORD_TOO_SHORT") setPasswordError("auth.errorPasswordShort");
        else if (error.code === "CURRENT_PASSWORD_REQUIRED") setPasswordError("profile.errorCurrentPassword");
        else setPasswordError("profile.errorGeneric");
      } else {
        setPasswordError("profile.errorGeneric");
      }
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleRemoveAvatar() {
    if (avatarBusy || !avatar) return;
    setAvatarError(null);
    setAvatarBusy(true);
    try {
      const updated = await removeAvatar();
      onUserChange(updated);
      onNotify(t("profile.avatarRemoved"), "success");
    } catch {
      setAvatarError("profile.errorGeneric");
    } finally {
      setAvatarBusy(false);
    }
  }

  return (
    <div
      className="atlas-backdrop fixed inset-0 z-[2000] flex items-end justify-center bg-[#13241e]/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !avatarBusy && !nameSaving && !passwordSaving) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        tabIndex={-1}
        className="atlas-modal flex max-h-[94dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-[28px] border border-white/50 bg-cream shadow-[0_35px_90px_-25px_rgba(15,30,24,0.65)] focus:outline-none sm:max-h-[90dvh] sm:rounded-[28px]"
      >
        {/* Mobile sheet handle */}
        <div className="flex h-6 shrink-0 items-center justify-center sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-11 rounded-full bg-ink/20" />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line/70 px-5 pb-3 pt-1 sm:items-start sm:px-7 sm:pb-4 sm:pt-6">
          <div>
            <p className="hidden items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.17em] text-coral sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-hidden="true" />
              {t("profile.eyebrow")}
            </p>
            <h2
              id="profile-modal-title"
              className="font-display text-[22px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:mt-1.5 sm:text-[28px]"
            >
              {t("profile.title")}
            </h2>
            <p className="mt-1 hidden text-[12.5px] leading-relaxed text-muted sm:block">{t("profile.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={avatarBusy || nameSaving || passwordSaving}
            aria-label={t("profile.close")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white/70 text-muted transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-50 sm:mt-0.5 sm:h-9 sm:w-9"
          >
            <X className="h-[18px] w-[18px] sm:h-4 sm:w-4" strokeWidth={2.3} />
          </button>
        </div>

        <div className="atlas-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-5 sm:space-y-6 sm:px-7 sm:py-6">
          {/* Avatar */}
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-5">
            <div className="relative shrink-0">
              <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-sage text-forest shadow-[0_16px_36px_-20px_rgba(28,42,36,0.55)] sm:h-24 sm:w-24">
                {avatar ? (
                  <img src={avatar} alt={t("profile.avatarAlt")} className="h-full w-full object-cover" />
                ) : (
                  <span className="font-display text-[32px] font-semibold tracking-[-0.02em] sm:text-[28px]">
                    {initials(user.name)}
                  </span>
                )}
                {avatarBusy ? (
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-ink/45 text-cream">
                    <LoaderCircle className="h-6 w-6 animate-spin" />
                  </span>
                ) : null}
              </div>
            </div>
            <div className="flex flex-1 flex-col items-center text-center sm:items-start sm:text-start">
              <p className="text-[14px] font-extrabold text-ink sm:text-[13px]">{t("profile.avatar")}</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted sm:text-[11px]">{t("profile.photoHint")}</p>
              <div className="mt-3.5 flex w-full flex-col gap-2 sm:mt-3 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-start">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
                  onChange={(event) => void handleAvatarChange(event)}
                  className="sr-only"
                  aria-label={t("profile.changePhoto")}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarBusy}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-[13px] font-extrabold text-ink transition-colors hover:border-line-strong hover:bg-paper/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:opacity-60 sm:h-9 sm:w-auto sm:gap-1.5 sm:rounded-full sm:px-3.5 sm:text-[11.5px]"
                >
                  {avatarBusy ? (
                    <LoaderCircle className="h-4 w-4 animate-spin sm:h-3.5 sm:w-3.5" />
                  ) : (
                    <Camera className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  )}
                  {avatarBusy ? t("profile.uploading") : t("profile.changePhoto")}
                </button>
                {avatar ? (
                  <button
                    type="button"
                    onClick={() => void handleRemoveAvatar()}
                    disabled={avatarBusy}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-coral/25 bg-coral/5 px-4 text-[13px] font-extrabold text-danger transition-colors hover:bg-coral/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 disabled:opacity-60 sm:h-9 sm:w-auto sm:gap-1.5 sm:rounded-full sm:px-3.5 sm:text-[11.5px]"
                  >
                    <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    {t("profile.removePhoto")}
                  </button>
                ) : null}
              </div>
              {avatarError ? (
                <p role="alert" className="mt-2 text-[11.5px] font-semibold text-coral">
                  {t(avatarError)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="h-px bg-line/80" aria-hidden="true" />

          {/* Name */}
          <form onSubmit={handleNameSubmit} className="space-y-2">
            <label htmlFor="profile-name" className="atlas-label">
              {t("profile.name")}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <UserRound
                  className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70"
                  aria-hidden="true"
                />
                <input
                  id="profile-name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    if (nameError) setNameError(null);
                  }}
                  placeholder={t("profile.namePlaceholder")}
                  className="h-12 w-full rounded-xl border border-line bg-white/75 ps-11 pe-4 text-[15px] font-medium text-ink placeholder:text-muted/50 transition-colors focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-11 sm:text-[13.5px]"
                />
              </div>
              <button
                type="submit"
                disabled={!nameChanged || nameSaving || trimmedName.length === 0}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-ink px-4 text-[13px] font-bold text-cream transition-colors hover:bg-forest-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:cursor-not-allowed disabled:opacity-45 sm:h-11 sm:gap-1.5 sm:text-[12.5px]"
              >
                {nameSaving ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : nameChanged ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : null}
                {nameSaving ? t("profile.saving") : t("profile.saveName")}
              </button>
            </div>
            {nameError ? (
              <p role="alert" className="text-[11.5px] font-semibold text-coral">
                {t(nameError)}
              </p>
            ) : null}
          </form>

          {/* Email */}
          <div>
            <p className="atlas-label">{t("profile.email")}</p>
            <div className="mt-2 flex items-center gap-3 rounded-xl border border-line/80 bg-paper/50 px-3.5 py-3.5 sm:py-3">
              <Mail className="h-4 w-4 shrink-0 text-muted/75" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-ink sm:text-[13px]">{user.email}</p>
                <p className="mt-0.5 text-[11.5px] leading-snug text-muted sm:text-[10.5px]">{t("profile.emailNote")}</p>
              </div>
            </div>
          </div>

          <div className="h-px bg-line/80" aria-hidden="true" />

          {/* Password */}
          <div>
            <p className="atlas-label flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {t("profile.passwordTitle")}
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted sm:text-[11.5px]">
              {t(hasPassword === false ? "profile.passwordBodyOAuth" : "profile.passwordBody")}
            </p>
            {hasPassword === null ? (
              <div className="mt-3 flex items-center gap-2 text-[11.5px] font-semibold text-muted" role="status">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                {t("profile.passwordLoading")}
              </div>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="mt-3 space-y-3">
                {hasPassword ? (
                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted sm:text-[10px]">
                      {t("profile.currentPassword")}
                    </span>
                    <input
                      type="password"
                      autoComplete="current-password"
                      required
                      maxLength={128}
                      value={currentPassword}
                      onChange={(event) => {
                        setCurrentPassword(event.target.value);
                        if (passwordError) setPasswordError(null);
                      }}
                      placeholder={t("profile.currentPasswordPlaceholder")}
                      className="h-12 w-full rounded-xl border border-line bg-white/75 px-3.5 text-[15px] font-medium text-ink placeholder:text-muted/50 transition-colors focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-11 sm:text-[13.5px]"
                    />
                  </label>
                ) : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted sm:text-[10px]">
                      {t("profile.newPassword")}
                    </span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={newPassword}
                      onChange={(event) => {
                        setNewPassword(event.target.value);
                        if (passwordError) setPasswordError(null);
                      }}
                      placeholder={t("profile.newPasswordPlaceholder")}
                      className="h-12 w-full rounded-xl border border-line bg-white/75 px-3.5 text-[15px] font-medium text-ink placeholder:text-muted/50 transition-colors focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-11 sm:text-[13.5px]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted sm:text-[10px]">
                      {t("profile.confirmNewPassword")}
                    </span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value);
                        if (passwordError) setPasswordError(null);
                      }}
                      placeholder={t("profile.confirmNewPasswordPlaceholder")}
                      className="h-12 w-full rounded-xl border border-line bg-white/75 px-3.5 text-[15px] font-medium text-ink placeholder:text-muted/50 transition-colors focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-11 sm:text-[13.5px]"
                    />
                  </label>
                </div>
                {passwordError ? (
                  <p role="alert" className="text-[11.5px] font-semibold text-coral">
                    {t(passwordError)}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 text-[13.5px] font-bold text-cream transition-colors hover:bg-forest-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:cursor-wait disabled:opacity-60 sm:h-11 sm:w-auto sm:text-[12.5px]"
                >
                  {passwordSaving ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  )}
                  {t(
                    passwordSaving
                      ? "profile.passwordSaving"
                      : hasPassword
                        ? "profile.changePassword"
                        : "profile.setPassword",
                  )}
                </button>
              </form>
            )}
          </div>

          <div className="h-px bg-line/80" aria-hidden="true" />

          {/* Stats */}
          <div>
            <p className="atlas-label flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {t("profile.stats")}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { key: "profile.places", value: stats.places },
                  { key: "profile.countries", value: stats.countries },
                  { key: "profile.trips", value: stats.trips },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className={cx(
                    "flex flex-col items-center gap-1 rounded-xl border border-line/80 bg-white/60 px-2 py-3.5 text-center sm:py-3",
                  )}
                >
                  <span className="font-display text-[26px] font-semibold leading-none tracking-[-0.01em] text-ink sm:text-[24px]">
                    {formatNumber(item.value)}
                  </span>
                  <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted sm:text-[10px]">
                    {t(item.key)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

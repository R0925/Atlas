"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MapPin,
  ShieldCheck,
  Star,
  UserRound,
} from "lucide-react";
import {
  AuthRequestError,
  getAuthProviders,
  getAuthSession,
  getOAuthSignInUrl,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  type AuthSession,
  type OAuthProviderInfo,
} from "@/lib/auth";
import { useI18n } from "@/lib/i18n/client";
import type { DictionaryKey } from "@/lib/i18n/dictionaries";
import { BrandMark } from "./BrandMark";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { AtlasApp } from "./AtlasApp";

type AuthMode = "sign-in" | "sign-up";

function authErrorKey(error: unknown): DictionaryKey {
  if (!(error instanceof AuthRequestError)) return "auth.errorGeneric";
  if (error.code === "NETWORK_ERROR") return "auth.errorNetwork";
  if (error.code.includes("USER_ALREADY_EXISTS") || error.code.includes("EMAIL_ALREADY_EXISTS")) return "auth.errorEmailExists";
  if (error.code.includes("INVALID_EMAIL_OR_PASSWORD") || error.code.includes("INVALID_PASSWORD")) return "auth.errorCredentials";
  if (error.code.includes("PASSWORD_TOO_SHORT")) return "auth.errorPasswordShort";
  if (error.code.includes("INVALID_EMAIL")) return "auth.errorEmailInvalid";
  return "auth.errorGeneric";
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-[18px] w-[18px] shrink-0">
      <path fill="#FFC107" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
      <path fill="#FF3D00" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#4CAF50" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
      <path fill="#1976D2" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="currentColor">
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2.17c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.43-2.69 5.4-5.25 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

function ProviderMark({ provider }: { provider: OAuthProviderInfo }) {
  if (provider.icon === "google") return <GoogleMark />;
  if (provider.icon === "github") return <GitHubMark />;
  return <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />;
}

export function AuthGate() {
  const { t } = useI18n();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [providers, setProviders] = useState<OAuthProviderInfo[]>([]);
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<DictionaryKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingProvider, setPendingProvider] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("error");
    if (oauthError) {
      queueMicrotask(() => {
        if (!cancelled) {
          setError(oauthError === "access_denied" ? "auth.errorCancelled" : "auth.errorOAuth");
        }
      });
      params.delete("error");
      params.delete("error_description");
      const query = params.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
      );
    }

    getAuthSession()
      .then((current) => {
        if (!cancelled) setSession(current);
      })
      .catch(() => {
        if (!cancelled) setError("auth.errorNetwork");
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    getAuthProviders()
      .then((result) => {
        if (!cancelled) setProviders(Array.isArray(result.providers) ? result.providers : []);
      })
      .catch(() => {
        if (!cancelled) setProviders([]);
      })
      .finally(() => {
        if (!cancelled) setProvidersLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (mode === "sign-up" && password !== confirmPassword) {
      setError("auth.errorPasswordMismatch");
      return;
    }
    setSubmitting(true);
    try {
      const authenticated =
        mode === "sign-up"
          ? await signUpWithEmail(name.trim(), email.trim(), password)
          : await signInWithEmail(email.trim(), password);
      setSession(authenticated);
    } catch (requestError) {
      setError(authErrorKey(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOAuthSignIn(provider: OAuthProviderInfo) {
    setError(null);
    setPendingProvider(provider.id);
    try {
      const url = await getOAuthSignInUrl(provider.id, window.location.href);
      window.location.assign(url);
    } catch (requestError) {
      setError(authErrorKey(requestError));
      setPendingProvider(null);
    }
  }

  async function handleSignOut(): Promise<boolean> {
    try {
      await signOut();
      setSession(null);
      setMode("sign-in");
      setPassword("");
      setConfirmPassword("");
      setError(null);
      setPendingProvider(null);
      return true;
    } catch {
      return false;
    }
  }

  if (session) {
    return <AtlasApp initialPlaces={null} user={session.user} onSignOut={handleSignOut} />;
  }

  const busy = submitting || pendingProvider !== null;

  return (
    <main className="relative h-dvh overflow-x-hidden overflow-y-auto overscroll-contain bg-paper px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(5rem+env(safe-area-inset-top))] sm:px-6 lg:flex lg:justify-center lg:py-8">
      <div className="pointer-events-none absolute inset-0 [background-image:var(--atlas-body-image)]" />
      <div className="absolute end-4 top-4 z-20 flex items-center gap-2 sm:end-6 sm:top-6">
        <LanguageSwitcher />
      </div>

      <div className="relative mx-auto grid w-full max-w-[1180px] grid-cols-1 content-center items-center gap-8 lg:my-auto lg:grid-cols-[minmax(0,1.1fr)_minmax(400px,0.9fr)] lg:gap-12 xl:gap-20">
        <section className="relative hidden min-h-[680px] flex-col overflow-hidden rounded-[34px] bg-forest-dark p-10 text-cream shadow-[0_35px_90px_-40px_rgba(16,39,31,0.55)] lg:flex xl:p-14">
          <div className="pointer-events-none absolute -end-28 -top-28 h-[430px] w-[430px] rounded-full border border-white/[0.08]" />
          <div className="pointer-events-none absolute -end-12 -top-12 h-[300px] w-[300px] rounded-full border border-white/[0.1]" />
          <div className="pointer-events-none absolute end-10 top-16 h-36 w-36 rounded-full bg-[#D9B36B]/[0.08] blur-3xl" />

          <div className="relative flex items-center gap-3">
            <BrandMark className="h-12 w-12 rounded-[16px]" />
            <div>
              <p className="font-display text-[27px] font-semibold leading-none tracking-[-0.025em]">
                Atlas<span className="text-[#E98770]">.</span>
              </p>
              <p className="mt-1 text-[11px] font-medium text-cream/55">{t("sidebar.tagline")}</p>
            </div>
          </div>

          <div className="relative mt-20 max-w-[540px]">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#D9B36B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D9B36B]" />
              {t("auth.eyebrow")}
            </p>
            <h1 className="mt-5 font-display text-[48px] font-semibold leading-[1.04] tracking-[-0.035em] xl:text-[56px]">
              {t("auth.heroTitle")}
            </h1>
            {/* <p className="mt-5 max-w-[430px] text-[14px] leading-[1.85] text-cream/65">{t("auth.heroBody")}</p> */}
          </div>

          <div className="relative mt-10 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.045] px-3.5 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#D9B36B]/10 text-[#D9B36B]"><MapPin className="h-4 w-4" /></span>
              <span className="text-[11px] font-semibold leading-snug text-cream/80">{t("auth.featurePlaces")}</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.045] px-3.5 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E98770]/10 text-[#E98770]"><BookOpen className="h-4 w-4" /></span>
              <span className="text-[11px] font-semibold leading-snug text-cream/80">{t("auth.featureMemories")}</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.045] px-3.5 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#91C6A7]/10 text-[#91C6A7]"><ShieldCheck className="h-4 w-4" /></span>
              <span className="text-[11px] font-semibold leading-snug text-cream/80">{t("auth.featurePrivate")}</span>
            </div>
          </div>

          <div className="relative mt-5 overflow-hidden rounded-[26px] border border-white/10 bg-forest p-5">
            <div className="absolute inset-0 opacity-35 [background-image:linear-gradient(rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:28px_28px]" />
            <svg aria-hidden="true" viewBox="0 0 540 170" className="absolute inset-0 h-full w-full text-[#D9B36B]/45">
              <path d="M32 120C112 95 122 39 205 49s87 67 156 39 89-58 147-45" fill="none" stroke="currentColor" strokeDasharray="5 8" strokeWidth="2" />
            </svg>
            <div className="relative flex h-[126px] items-center justify-between px-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-forest-dark text-[#E98770] shadow-lg"><MapPin className="h-5 w-5" /></span>
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-forest-dark text-[#D9B36B] shadow-lg"><Star className="h-5 w-5" /></span>
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-forest-dark text-[#91C6A7] shadow-lg"><MapPin className="h-5 w-5" /></span>
            </div>
            <p className="relative px-3 pb-1 text-[11px] font-medium text-cream/50">{t("auth.heroFootnote")}</p>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[460px] rounded-[26px] border border-white/80 bg-cream p-5 shadow-[0_32px_80px_-40px_rgba(28,42,36,0.32)] sm:rounded-[30px] sm:p-9 lg:mx-0 lg:justify-self-end">
          <div className="mb-6 flex items-center gap-3 sm:mb-7 lg:hidden">
            <BrandMark className="h-12 w-12 rounded-[16px] sm:h-11 sm:w-11 sm:rounded-[14px]" />
            <div>
              <p className="font-display text-[28px] font-semibold leading-none tracking-[-0.025em] text-ink sm:text-[27px]">
                Atlas<span className="text-coral">.</span>
              </p>
              <p className="mt-1.5 text-[12px] font-medium text-muted sm:text-[11.5px]">{t("sidebar.tagline")}</p>
            </div>
          </div>

          {checking || !providersLoaded ? (
            <div className="flex min-h-[340px] items-center justify-center gap-3 text-muted sm:min-h-[420px]" role="status">
              <LoaderCircle className="h-5 w-5 animate-spin text-forest" />
              <span className="text-[13px] font-semibold">{t("auth.checking")}</span>
            </div>
          ) : (
            <>
              <div className="mb-5 sm:mb-6">
                <p className="atlas-label hidden sm:block">{t("auth.formEyebrow")}</p>
                <h2 className="font-display text-[27px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:mt-1 sm:text-[29px]">
                  {t(mode === "sign-in" ? "auth.signInTitle" : "auth.signUpTitle")}
                </h2>
                <p className="mt-1.5 hidden text-[12.5px] leading-relaxed text-muted sm:mt-2 sm:block">
                  {t(mode === "sign-in" ? "auth.signInBody" : "auth.signUpBody")}
                </p>
              </div>

              {error ? (
                <p className="mb-5 rounded-xl border border-coral/25 bg-coral/10 px-3.5 py-3.5 text-[13px] font-semibold leading-relaxed text-danger sm:py-3 sm:text-[12.5px]" role="alert">
                  {t(error)}
                </p>
              ) : null}

              {providers.length > 0 ? (
                <>
                  <div className="space-y-3">
                    {providers.map((provider) => {
                      const pending = pendingProvider === provider.id;
                      return (
                        <button
                          key={provider.id}
                          type="button"
                          onClick={() => void handleOAuthSignIn(provider)}
                          disabled={busy}
                          className="group inline-flex h-[52px] w-full items-center gap-3 rounded-2xl border border-line bg-white px-4 text-[13px] font-extrabold text-ink shadow-[0_5px_15px_-12px_rgba(28,42,36,0.55)] transition-[border-color,background-color,transform] duration-200 active:scale-[0.99] hover:-translate-y-px hover:border-line-strong hover:bg-paper/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35 disabled:cursor-wait disabled:opacity-65 sm:h-12 sm:text-[12.5px] sm:active:scale-100"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-ink sm:h-7 sm:w-7">
                            {pending ? <LoaderCircle className="h-[18px] w-[18px] animate-spin" /> : <ProviderMark provider={provider} />}
                          </span>
                          <span className="flex-1 text-start">
                            {t(pending ? "auth.redirectingTo" : "auth.continueWithProvider", { provider: provider.name })}
                          </span>
                          {pending ? null : (
                            <ArrowRight className="h-[18px] w-[18px] text-muted/70 transition-transform duration-200 group-hover:translate-x-0.5 sm:h-4 sm:w-4 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
               
                  <div className="my-5 flex items-center gap-3" aria-hidden="true">
                    <span className="h-px flex-1 bg-line" />
                    <span className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-muted/65">{t("auth.orEmail")}</span>
                    <span className="h-px flex-1 bg-line" />
                  </div>
                </>
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "sign-up" ? (
                  <label className="block">
                    <span className="mb-2 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted sm:mb-1.5 sm:text-[10px]">{t("auth.name")}</span>
                    <span className="relative block">
                      <UserRound className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" aria-hidden="true" />
                      <input
                        autoComplete="name"
                        required
                        maxLength={80}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder={t("auth.namePlaceholder")}
                        className="h-[52px] w-full rounded-2xl border border-line bg-white/80 ps-11 pe-4 text-[15px] font-medium text-ink placeholder:text-muted/50 focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-12 sm:text-[14px]"
                      />
                    </span>
                  </label>
                ) : null}

                <label className="block">
                  <span className="mb-2 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted sm:mb-1.5 sm:text-[10px]">{t("auth.email")}</span>
                  <span className="relative block">
                    <Mail className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" aria-hidden="true" />
                    <input
                      autoComplete="email"
                      required
                      type="email"
                      maxLength={254}
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder={t("auth.emailPlaceholder")}
                      className="h-[52px] w-full rounded-2xl border border-line bg-white/80 ps-11 pe-4 text-[15px] font-medium text-ink placeholder:text-muted/50 focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-12 sm:text-[14px]"
                    />
                  </span>
                </label>

                <label className="block">
                  <span className="mb-2 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted sm:mb-1.5 sm:text-[10px]">{t("auth.password")}</span>
                  <span className="relative block">
                    <LockKeyhole className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" aria-hidden="true" />
                    <input
                      autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
                      required
                      type="password"
                      minLength={mode === "sign-up" ? 8 : undefined}
                      maxLength={128}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder={t(mode === "sign-up" ? "auth.passwordHint" : "auth.passwordPlaceholder")}
                      className="h-[52px] w-full rounded-2xl border border-line bg-white/80 ps-11 pe-4 text-[15px] font-medium text-ink placeholder:text-muted/50 focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-12 sm:text-[14px]"
                    />
                  </span>
                </label>

                {mode === "sign-up" ? (
                  <label className="block">
                    <span className="mb-2 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted sm:mb-1.5 sm:text-[10px]">{t("auth.confirmPassword")}</span>
                    <span className="relative block">
                      <LockKeyhole className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" aria-hidden="true" />
                      <input
                        autoComplete="new-password"
                        required
                        type="password"
                        minLength={8}
                        maxLength={128}
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        placeholder={t("auth.confirmPasswordPlaceholder")}
                        className="h-[52px] w-full rounded-2xl border border-line bg-white/80 ps-11 pe-4 text-[15px] font-medium text-ink placeholder:text-muted/50 focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10 sm:h-12 sm:text-[14px]"
                      />
                    </span>
                  </label>
                ) : null}

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-2 inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-coral px-4 text-[14px] font-bold text-white shadow-[0_12px_28px_-16px_rgba(226,99,74,0.75)] transition-colors hover:bg-coral-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40 disabled:cursor-wait disabled:opacity-60 sm:h-12 sm:bg-ink sm:text-[13px] sm:text-cream sm:shadow-[0_12px_28px_-18px_rgba(28,42,36,0.7)] sm:hover:bg-forest-dark sm:focus-visible:ring-forest/40"
                >
                  {t(submitting ? "auth.working" : mode === "sign-in" ? "auth.signIn" : "auth.createAccount")}
                  {submitting ? (
                    <LoaderCircle className="h-[18px] w-[18px] animate-spin sm:h-4 sm:w-4" />
                  ) : (
                    <ArrowRight className="h-[18px] w-[18px] rtl:rotate-180 sm:h-4 sm:w-4" />
                  )}
                </button>
              </form>

              <div className="mt-5 flex flex-col items-center gap-2.5 text-center sm:mt-6 sm:block sm:border-t sm:border-line sm:pt-5 sm:text-[12px] sm:text-muted">
                <span className="text-[12.5px] text-muted sm:text-[12px]">
                  {t(mode === "sign-in" ? "auth.noAccount" : "auth.hasAccount")}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === "sign-in" ? "sign-up" : "sign-in");
                    setConfirmPassword("");
                    setError(null);
                  }}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line-strong bg-white/75 px-4 text-[13px] font-extrabold text-forest transition-colors hover:border-forest/40 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 sm:h-auto sm:w-auto sm:border-0 sm:bg-transparent sm:p-0 sm:text-[12px] sm:underline sm:decoration-forest/25 sm:underline-offset-4 sm:hover:bg-transparent sm:hover:text-forest-dark"
                >
                  {t(mode === "sign-in" ? "auth.switchToSignUp" : "auth.switchToSignIn")}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180 sm:hidden" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-4 text-center text-[11px] leading-relaxed text-muted/75 sm:mt-5 sm:text-[10.5px]">{t("auth.privacyNote")}</p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

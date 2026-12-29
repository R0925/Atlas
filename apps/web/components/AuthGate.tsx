"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle, LockKeyhole, Mail, UserRound } from "lucide-react";
import { AuthRequestError, getAuthSession, signInWithEmail, signOut, signUpWithEmail, type AuthSession } from "@/lib/auth";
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

export function AuthGate() {
  const { t } = useI18n();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<DictionaryKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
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
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const authenticated = mode === "sign-up"
        ? await signUpWithEmail(name.trim(), email.trim(), password)
        : await signInWithEmail(email.trim(), password);
      setSession(authenticated);
    } catch (requestError) {
      setError(authErrorKey(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut(): Promise<boolean> {
    try {
      await signOut();
      setSession(null);
      setMode("sign-in");
      setPassword("");
      return true;
    } catch {
      return false;
    }
  }

  if (session) {
    return <AtlasApp initialPlaces={null} user={session.user} onSignOut={handleSignOut} />;
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-y-auto bg-paper px-4 py-16">
      <div className="absolute end-4 top-4 z-10">
        <LanguageSwitcher />
      </div>
      <section className="w-full max-w-[440px] rounded-[28px] border border-line/80 bg-cream p-6 shadow-[0_28px_70px_-30px_rgba(28,42,36,0.35)] sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <BrandMark className="h-12 w-12" />
          <div>
            <h1 className="font-display text-[31px] font-semibold leading-none tracking-[-0.025em] text-ink">
              Atlas<span className="text-coral">.</span>
            </h1>
            <p className="mt-1.5 text-[12.5px] font-medium text-muted">{t("sidebar.tagline")}</p>
          </div>
        </div>

        {checking ? (
          <div className="flex min-h-48 items-center justify-center gap-3 text-muted" role="status">
            <LoaderCircle className="h-5 w-5 animate-spin text-forest" />
            <span className="text-[13px] font-semibold">{t("auth.checking")}</span>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <p className="atlas-label">{t("auth.eyebrow")}</p>
              <h2 className="mt-1 font-display text-[26px] font-semibold leading-tight text-ink">
                {t(mode === "sign-in" ? "auth.signInTitle" : "auth.signUpTitle")}
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">
                {t(mode === "sign-in" ? "auth.signInBody" : "auth.signUpBody")}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "sign-up" ? (
                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted">{t("auth.name")}</span>
                  <span className="relative block">
                    <UserRound className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" aria-hidden="true" />
                    <input
                      autoComplete="name"
                      required
                      maxLength={80}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder={t("auth.namePlaceholder")}
                      className="h-12 w-full rounded-2xl border border-line bg-white/80 ps-11 pe-4 text-[14px] font-medium text-ink placeholder:text-muted/50 focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10"
                    />
                  </span>
                </label>
              ) : null}

              <label className="block">
                <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted">{t("auth.email")}</span>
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
                    className="h-12 w-full rounded-2xl border border-line bg-white/80 ps-11 pe-4 text-[14px] font-medium text-ink placeholder:text-muted/50 focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10"
                  />
                </span>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted">{t("auth.password")}</span>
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
                    className="h-12 w-full rounded-2xl border border-line bg-white/80 ps-11 pe-4 text-[14px] font-medium text-ink placeholder:text-muted/50 focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10"
                  />
                </span>
              </label>

              {error ? (
                <p className="rounded-xl border border-coral/25 bg-coral/10 px-3.5 py-3 text-[12.5px] font-semibold leading-relaxed text-[#9F4031]" role="alert">
                  {t(error)}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-[13px] font-bold text-cream shadow-[0_12px_28px_-18px_rgba(28,42,36,0.7)] transition-colors hover:bg-forest-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:cursor-wait disabled:opacity-60"
              >
                {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4 rtl:rotate-180" />}
                {t(submitting ? "auth.working" : mode === "sign-in" ? "auth.signIn" : "auth.createAccount")}
              </button>
            </form>

            <div className="mt-6 border-t border-line pt-5 text-center text-[12.5px] text-muted">
              <span>{t(mode === "sign-in" ? "auth.noAccount" : "auth.hasAccount")}</span>{" "}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "sign-in" ? "sign-up" : "sign-in");
                  setError(null);
                }}
                className="font-extrabold text-forest underline decoration-forest/25 underline-offset-4 hover:text-forest-dark"
              >
                {t(mode === "sign-in" ? "auth.switchToSignUp" : "auth.switchToSignIn")}
              </button>
            </div>
            <p className="mt-5 text-center text-[10.5px] leading-relaxed text-muted/75">{t("auth.privacyNote")}</p>
          </>
        )}
      </section>
    </main>
  );
}

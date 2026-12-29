"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { LOCALE_COOKIE, LOCALE_META, switchLocalePath } from "@/lib/i18n/config";

/** Pill button that swaps the locale prefix of the current URL and remembers the choice. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, t } = useI18n();
  const pathname = usePathname() ?? "/";
  const target = locale === "fa" ? "en" : "fa";
  const meta = LOCALE_META[target];
  const label = t("language.switchTo", { language: meta.nativeLabel });

  function rememberChoice() {
    // The proxy also refreshes this cookie on every localized request; setting it here
    // keeps the preference even if the navigation is cancelled.
    document.cookie = `${LOCALE_COOKIE}=${target}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <Link
      href={switchLocalePath(pathname, target)}
      // Prefetching the other language would hit the proxy and overwrite the remembered locale.
      prefetch={false}
      hrefLang={target}
      lang={target}
      onClick={rememberChoice}
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/60 bg-cream/90 px-3 text-[12px] font-bold text-ink shadow-[0_10px_28px_-16px_rgba(28,42,36,0.45)] backdrop-blur-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
        className,
      )}
    >
      <Languages className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
      <span className="hidden sm:inline">{meta.nativeLabel}</span>
    </Link>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { LOCALE_COOKIE, LOCALE_META, switchLocalePath } from "@/lib/i18n/config";

/** Link that swaps the locale prefix of the current URL and remembers the choice. */
export function LanguageSwitcher({
  className,
  variant = "pill",
}: {
  className?: string;
  variant?: "pill" | "menu";
}) {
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
        variant === "menu"
          ? "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-start text-[13px] font-bold text-ink transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
          : "inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-white/60 bg-cream/90 px-3.5 text-[12px] font-bold text-ink shadow-[0_10px_28px_-16px_rgba(28,42,36,0.45)] backdrop-blur-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 sm:h-10 sm:px-3",
        className,
      )}
    >
      <Languages
        className={cx("h-4 w-4 shrink-0", variant === "menu" && "h-[18px] w-[18px] text-muted")}
        strokeWidth={2.2}
        aria-hidden="true"
      />
      {variant === "menu" ? (
        <span className="min-w-0 flex-1 truncate">{label}</span>
      ) : (
        <span className="hidden sm:inline">{meta.nativeLabel}</span>
      )}
    </Link>
  );
}

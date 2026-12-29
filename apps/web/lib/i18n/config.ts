export const LOCALES = ["en", "fa"] as const;

export type Locale = (typeof LOCALES)[number];
export type Direction = "ltr" | "rtl";

export const DEFAULT_LOCALE: Locale = "en";

/** Cookie used by the proxy to remember the visitor's preferred language. */
export const LOCALE_COOKIE = "atlas.locale";

export interface LocaleMeta {
  /** English name of the language. */
  label: string;
  /** Name of the language in the language itself. */
  nativeLabel: string;
  dir: Direction;
  /** BCP 47 tag used with Intl formatters. */
  intlLocale: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: { label: "English", nativeLabel: "English", dir: "ltr", intlLocale: "en-US" },
  fa: { label: "Persian", nativeLabel: "فارسی", dir: "rtl", intlLocale: "fa-IR" },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function localeDir(locale: Locale): Direction {
  return LOCALE_META[locale].dir;
}

/** Returns the locale prefix of a pathname, if it has one. */
export function localeFromPathname(pathname: string): Locale | null {
  const segment = pathname.split("/")[1] ?? "";
  return isLocale(segment) ? segment : null;
}

/** Swaps the locale prefix of a pathname, adding one when it is missing. */
export function switchLocalePath(pathname: string, nextLocale: Locale): string {
  const segments = pathname.split("/");
  if (isLocale(segments[1])) {
    segments[1] = nextLocale;
    return segments.join("/") || `/${nextLocale}`;
  }
  return pathname === "/" || pathname === "" ? `/${nextLocale}` : `/${nextLocale}${pathname}`;
}

/**
 * Picks the best supported locale from an Accept-Language header.
 * Honours quality values, treats `fa-*` / `en-*` as their base language, and falls back to English.
 */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;

  const ranges = header
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      let quality = 1;
      for (const param of params) {
        const [key, value] = param.trim().split("=");
        if (key === "q") {
          const parsed = Number(value);
          quality = Number.isFinite(parsed) ? parsed : 0;
        }
      }
      const language = (tag.trim().toLowerCase().split("-")[0] ?? "") as string;
      return { language, quality, index };
    })
    .filter((range) => range.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  for (const range of ranges) {
    if (isLocale(range.language)) return range.language;
  }
  return DEFAULT_LOCALE;
}

/** Cookie preference wins; otherwise negotiate from the browser's Accept-Language header. */
export function preferredLocale(
  cookieValue: string | null | undefined,
  acceptLanguage: string | null | undefined,
): Locale {
  if (isLocale(cookieValue)) return cookieValue;
  return localeFromAcceptLanguage(acceptLanguage);
}

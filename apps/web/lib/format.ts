import { LOCALE_META, type Locale } from "./i18n/config";

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

interface CoordinateWords {
  north: string;
  south: string;
  east: string;
  west: string;
  separator: string;
}

const COORDINATE_WORDS: Record<Locale, CoordinateWords> = {
  en: { north: "N", south: "S", east: "E", west: "W", separator: ", " },
  fa: { north: "شمالی", south: "جنوبی", east: "شرقی", west: "غربی", separator: "، " },
};

/** Formats a number with the locale's digits and separators (Persian digits for `fa`). */
export function formatNumber(value: number, locale: Locale = "en", options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(LOCALE_META[locale].intlLocale, options).format(value);
}

/** Ratings always show one decimal, e.g. `4.0` / `۴٫۰`. */
export function formatRating(value: number, locale: Locale = "en"): string {
  return formatNumber(value, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function formatCoordinates(lat: number, lng: number, precision = 2, locale: Locale = "en"): string {
  const words = COORDINATE_WORDS[locale];
  const format = (value: number) =>
    formatNumber(Math.abs(value), locale, {
      minimumFractionDigits: precision,
      maximumFractionDigits: precision,
    });

  const latHemisphere = lat >= 0 ? words.north : words.south;
  const lngHemisphere = lng >= 0 ? words.east : words.west;
  return `${format(lat)}° ${latHemisphere}${words.separator}${format(lng)}° ${lngHemisphere}`;
}

/** Journal dates are calendar dates, so they are formatted in UTC to avoid timezone drift. */
export function formatDate(iso: string, locale: Locale = "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(LOCALE_META[locale].intlLocale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function roundCoordinate(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

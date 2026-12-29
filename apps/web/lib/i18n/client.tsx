"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { formatCoordinates, formatDate, formatNumber, formatRating } from "../format";
import { LOCALE_META, type Direction, type Locale } from "./config";
import type { Dictionary } from "./dictionaries";
import { createCountTranslator, createTranslator, type CountTranslate, type Translate } from "./translate";

export interface I18nValue {
  locale: Locale;
  dir: Direction;
  /** Translate a dictionary key, filling `{placeholders}`. */
  t: Translate;
  /** Pick a singular/plural form for `count` and format the number. */
  count: CountTranslate;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatDate: (iso: string) => string;
  formatRating: (value: number) => string;
  formatCoordinates: (lat: number, lng: number, precision?: number) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({
  locale,
  dictionary,
  children,
}: {
  locale: Locale;
  dictionary: Dictionary;
  children: ReactNode;
}) {
  const value = useMemo<I18nValue>(() => {
    const intlLocale = LOCALE_META[locale].intlLocale;
    return {
      locale,
      dir: LOCALE_META[locale].dir,
      t: createTranslator(dictionary),
      count: createCountTranslator(dictionary, intlLocale),
      formatNumber: (input, options) => formatNumber(input, locale, options),
      formatDate: (iso) => formatDate(iso, locale),
      formatRating: (input) => formatRating(input, locale),
      formatCoordinates: (lat, lng, precision) => formatCoordinates(lat, lng, precision, locale),
    };
  }, [locale, dictionary]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside an I18nProvider.");
  return value;
}

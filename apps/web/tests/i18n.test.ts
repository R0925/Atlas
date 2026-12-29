import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCALE,
  isLocale,
  LOCALE_COOKIE,
  LOCALE_META,
  LOCALES,
  localeDir,
  localeFromAcceptLanguage,
  localeFromPathname,
  preferredLocale,
  switchLocalePath,
} from "../lib/i18n/config";
import { getDictionary } from "../lib/i18n/dictionaries";
import { en } from "../lib/i18n/dictionaries/en";
import { fa } from "../lib/i18n/dictionaries/fa";
import { createCountTranslator, createTranslator, interpolate } from "../lib/i18n/translate";
import { serverFieldMessage, validationMessage } from "../lib/validation";

function placeholders(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").sort();
}

describe("dictionaries", () => {
  it("support English (LTR) and Persian (RTL)", () => {
    expect(LOCALES).toEqual(["en", "fa"]);
    expect(DEFAULT_LOCALE).toBe("en");
    expect(LOCALE_META.en.dir).toBe("ltr");
    expect(LOCALE_META.fa.dir).toBe("rtl");
    expect(localeDir("fa")).toBe("rtl");
    expect(LOCALE_META.en.intlLocale).toBe("en-US");
    expect(LOCALE_META.fa.intlLocale).toBe("fa-IR");
    expect(LOCALE_COOKIE).toBe("atlas.locale");
  });

  it("give every English key a non-empty Persian translation with identical placeholders", () => {
    const englishKeys = Object.keys(en).sort();
    const persianKeys = Object.keys(fa).sort();
    expect(persianKeys).toEqual(englishKeys);

    for (const key of englishKeys as Array<keyof typeof en>) {
      expect(en[key].trim().length, `en:${key}`).toBeGreaterThan(0);
      expect(fa[key].trim().length, `fa:${key}`).toBeGreaterThan(0);
      expect(placeholders(fa[key]), `placeholders in ${key}`).toEqual(placeholders(en[key]));
    }
  });

  it("returns the dictionary for a supported locale", () => {
    expect(getDictionary("en")).toBe(en);
    expect(getDictionary("fa")).toBe(fa);
  });
});

describe("translator", () => {
  const tEn = createTranslator(en);
  const tFa = createTranslator(fa);

  it("fills placeholders and leaves unknown ones untouched", () => {
    expect(interpolate("Showing {filtered} of {total}", { filtered: 3, total: 9 })).toBe("Showing 3 of 9");
    expect(interpolate("Hello {name}", {})).toBe("Hello {name}");
    expect(interpolate("No placeholders", { name: "x" })).toBe("No placeholders");
  });

  it("translates in both languages", () => {
    expect(tEn("topbar.showing", { filtered: 3, total: 9 })).toBe("Showing 3 of 9");
    expect(tFa("topbar.showing", { filtered: "۳", total: "۹" })).toBe("نمایش ۳ از ۹");
    expect(tEn("detail.aria", { name: "Kyoto" })).toBe("Details for Kyoto");
    expect(tFa("detail.aria", { name: "کیوتو" })).toBe("جزئیات کیوتو");
  });

  it("uses English plural rules and Persian digits for counts", () => {
    const countEn = createCountTranslator(en, "en-US");
    const countFa = createCountTranslator(fa, "fa-IR");

    expect(countEn(1, "common.placeCount.one", "common.placeCount.other")).toBe("1 place");
    expect(countEn(3, "common.placeCount.one", "common.placeCount.other")).toBe("3 places");
    expect(countEn(0, "common.countryCount.one", "common.countryCount.other")).toBe("0 countries");
    expect(countEn(1200, "common.placeCount.one", "common.placeCount.other")).toBe("1,200 places");
    expect(countFa(1, "common.placeCount.one", "common.placeCount.other")).toBe("۱ مکان");
    expect(countFa(3, "common.placeCount.one", "common.placeCount.other")).toBe("۳ مکان");
    expect(countFa(14, "common.countryCount.one", "common.countryCount.other")).toBe("۱۴ کشور");
  });
});

describe("locale negotiation", () => {
  it("recognises supported locales only", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fa")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it("negotiates Accept-Language by quality, base language, and fallback", () => {
    expect(localeFromAcceptLanguage("fa-IR,fa;q=0.9,en-US;q=0.8")).toBe("fa");
    expect(localeFromAcceptLanguage("en-US,en;q=0.9,fa;q=0.8")).toBe("en");
    expect(localeFromAcceptLanguage("de-DE,de;q=0.9,fa;q=0.7")).toBe("fa");
    expect(localeFromAcceptLanguage("fa;q=0.5,en;q=0.9")).toBe("en");
    expect(localeFromAcceptLanguage("fa;q=0,en;q=0.4")).toBe("en");
    expect(localeFromAcceptLanguage("fr-FR,fr;q=0.9")).toBe("en");
    expect(localeFromAcceptLanguage("*")).toBe("en");
    expect(localeFromAcceptLanguage(null)).toBe("en");
    expect(localeFromAcceptLanguage("")).toBe("en");
  });

  it("prefers the cookie over the browser header", () => {
    expect(preferredLocale("fa", "en-US,en;q=0.9")).toBe("fa");
    expect(preferredLocale("en", "fa-IR,fa;q=0.9")).toBe("en");
    expect(preferredLocale("de", "fa-IR,fa;q=0.9")).toBe("fa");
    expect(preferredLocale(undefined, null)).toBe("en");
  });

  it("reads and swaps the locale prefix of a pathname", () => {
    expect(localeFromPathname("/fa")).toBe("fa");
    expect(localeFromPathname("/en/places")).toBe("en");
    expect(localeFromPathname("/")).toBeNull();
    expect(localeFromPathname("/farsi")).toBeNull();

    expect(switchLocalePath("/en", "fa")).toBe("/fa");
    expect(switchLocalePath("/fa", "en")).toBe("/en");
    expect(switchLocalePath("/fa/places/1", "en")).toBe("/en/places/1");
    expect(switchLocalePath("/", "fa")).toBe("/fa");
    expect(switchLocalePath("/places", "en")).toBe("/en/places");
  });
});

describe("localized validation messages", () => {
  const tFa = createTranslator(fa);

  it("maps client issues by field and code", () => {
    expect(validationMessage({ code: "too_small", path: ["name"] }, tFa)).toBe(fa["validation.nameRequired"]);
    expect(validationMessage({ code: "too_big", path: ["name"] }, tFa)).toBe(fa["validation.nameTooLong"]);
    expect(validationMessage({ code: "too_big", path: ["notes"] }, tFa)).toBe(fa["validation.notesTooLong"]);
    expect(validationMessage({ code: "too_big", path: ["lat"] }, tFa)).toBe(fa["validation.latRange"]);
    expect(validationMessage({ code: "too_small", path: ["lng"] }, tFa)).toBe(fa["validation.lngRange"]);
    expect(validationMessage({ code: "invalid_type", path: ["rating"] }, tFa)).toBe(fa["validation.rating"]);
    expect(validationMessage({ code: "custom", path: ["_root"] }, tFa)).toBe(fa["validation.generic"]);
  });

  it("maps server field names to localized messages", () => {
    expect(serverFieldMessage("name", tFa)).toBe(fa["validation.nameRequired"]);
    expect(serverFieldMessage("country", tFa)).toBe(fa["validation.countryTooLong"]);
    expect(serverFieldMessage("notes", tFa)).toBe(fa["validation.notesTooLong"]);
    expect(serverFieldMessage("lat", tFa)).toBe(fa["validation.latRange"]);
    expect(serverFieldMessage("lng", tFa)).toBe(fa["validation.lngRange"]);
    expect(serverFieldMessage("somethingElse", tFa)).toBe(fa["validation.generic"]);
  });
});

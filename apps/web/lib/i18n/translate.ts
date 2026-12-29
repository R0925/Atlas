import type { Dictionary, DictionaryKey } from "./dictionaries/en";

export type TranslationValues = Record<string, string | number>;

/** Looks up a dictionary entry and fills in `{placeholders}`. */
export type Translate = (key: DictionaryKey, values?: TranslationValues) => string;

/** Picks the singular/plural form for `count`, formats the number and fills `{count}`. */
export type CountTranslate = (count: number, oneKey: DictionaryKey, otherKey: DictionaryKey) => string;

const PLACEHOLDER = /\{(\w+)\}/g;

export function interpolate(template: string, values?: TranslationValues): string {
  if (!values) return template;
  return template.replace(PLACEHOLDER, (match, name: string) => {
    const value = values[name];
    return value === undefined ? match : String(value);
  });
}

export function createTranslator(dictionary: Dictionary): Translate {
  return (key, values) => interpolate(dictionary[key], values);
}

export function createCountTranslator(dictionary: Dictionary, intlLocale: string): CountTranslate {
  const rules = new Intl.PluralRules(intlLocale);
  const formatter = new Intl.NumberFormat(intlLocale);

  return (count, oneKey, otherKey) => {
    const key = rules.select(count) === "one" ? oneKey : otherKey;
    return interpolate(dictionary[key], { count: formatter.format(count) });
  };
}

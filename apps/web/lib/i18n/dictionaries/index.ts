import type { Locale } from "../config";
import { en, type Dictionary } from "./en";
import { fa } from "./fa";

const DICTIONARIES: Record<Locale, Dictionary> = { en, fa };

/** Returns the dictionary for a supported locale. */
export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

export type { Dictionary, DictionaryKey } from "./en";

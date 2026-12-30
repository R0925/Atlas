import type { DictionaryKey } from "./i18n/dictionaries";

export const THEMES = ["classic", "vintage"] as const;

export type ThemeId = (typeof THEMES)[number];

export const DEFAULT_THEME: ThemeId = "classic";

/** Cookie read by the server layout so the chosen theme is applied before first paint. */
export const THEME_COOKIE = "atlas.theme";

export interface ThemeMeta {
  id: ThemeId;
  labelKey: DictionaryKey;
  descriptionKey: DictionaryKey;
  /** Browser chrome color matching the theme paper. */
  themeColor: string;
  /** Small palette preview used by the theme picker. */
  swatches: readonly [string, string, string, string];
}

/**
 * Theme registry. To add a theme:
 * 1. Add its id to `THEMES` and an entry here.
 * 2. Add the `theme.<id>.label` / `.description` copy to both dictionaries.
 * 3. Add a `:root[data-theme="<id>"]` token block in `app/globals.css`.
 */
export const THEME_META: Record<ThemeId, ThemeMeta> = {
  classic: {
    id: "classic",
    labelKey: "theme.classic.label",
    descriptionKey: "theme.classic.description",
    themeColor: "#f3eee4",
    swatches: ["#f3eee4", "#2b5949", "#e2634a", "#e3a53f"],
  },
  vintage: {
    id: "vintage",
    labelKey: "theme.vintage.label",
    descriptionKey: "theme.vintage.description",
    themeColor: "#eadbc0",
    swatches: ["#eadbc0", "#4c5b3f", "#a84d3f", "#c08a3e"],
  },
};

export const THEME_LIST: readonly ThemeMeta[] = THEMES.map((id) => THEME_META[id]);

export function isTheme(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

export function preferredTheme(cookieValue: string | null | undefined): ThemeId {
  return isTheme(cookieValue) ? cookieValue : DEFAULT_THEME;
}

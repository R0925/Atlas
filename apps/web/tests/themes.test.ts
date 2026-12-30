import { describe, expect, it } from "vitest";
import { en } from "../lib/i18n/dictionaries/en";
import { DEFAULT_THEME, isTheme, preferredTheme, THEME_COOKIE, THEME_LIST, THEME_META, THEMES } from "../lib/themes";

describe("themes", () => {
  it("keeps the classic theme as the default", () => {
    expect(DEFAULT_THEME).toBe("classic");
    expect(preferredTheme(undefined)).toBe("classic");
    expect(preferredTheme("unknown-theme")).toBe("classic");
  });

  it("restores a known theme from its cookie value", () => {
    expect(THEME_COOKIE).toBe("atlas.theme");
    expect(preferredTheme("vintage")).toBe("vintage");
    expect(isTheme("vintage")).toBe(true);
    expect(isTheme("classic")).toBe(true);
    expect(isTheme("midnight")).toBe(false);
  });

  it("gives every registered theme metadata, swatches, and dictionary copy", () => {
    expect(THEME_LIST.map((theme) => theme.id)).toEqual([...THEMES]);
    for (const id of THEMES) {
      const meta = THEME_META[id];
      expect(meta.id).toBe(id);
      expect(meta.swatches).toHaveLength(4);
      expect(meta.themeColor).toMatch(/^#[0-9a-f]{6}$/i);
      expect(en[meta.labelKey].trim().length).toBeGreaterThan(0);
      expect(en[meta.descriptionKey].trim().length).toBeGreaterThan(0);
    }
  });
});

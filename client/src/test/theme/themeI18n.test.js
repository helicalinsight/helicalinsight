import { BUILT_IN_THEMES } from "../../theme/presets";
import { BUILT_IN_CHART_THEMES, CHART_COLOR_TOKENS, chartTokenLabelKey } from "../../theme/chartThemes";
import { SOURCE_LABEL_KEYS } from "../../components/hi-admin/components/hi-theme-management/appearanceUtils";

const LOCALES = ["en", "ar", "es", "zh-CN"];
const settings = Object.fromEntries(
  LOCALES.map((lng) => [lng, require(`../../i18n/locales/${lng}/settings.json`)])
);

const keyOf = (fullKey) => fullKey.replace(/^settings:/, "");

describe("theme i18n keys", () => {
  const keys = new Set([
    ...BUILT_IN_THEMES.map((theme) => theme.nameKey).filter(Boolean),
    ...BUILT_IN_CHART_THEMES.map((theme) => theme.nameKey).filter(Boolean),
    ...CHART_COLOR_TOKENS.map((token) => chartTokenLabelKey(token)),
    ...Object.values(SOURCE_LABEL_KEYS),
    "settings:APPEARANCE",
    "settings:APPEARANCE_BRANDING",
    "settings:APPEARANCE_CUSTOM_COLORS",
    "settings:APPEARANCE_PRIMARY_COLOR",
    "settings:APPEARANCE_SECONDARY_COLOR",
    "settings:APPEARANCE_TERTIARY_COLOR",
    "settings:APPEARANCE_MODE",
    "settings:APPEARANCE_DATA",
  ]);

  test.each(LOCALES)("every theme label resolves in %s", (lng) => {
    expect(keys.size).toBeGreaterThan(15);
    keys.forEach((fullKey) => {
      expect(fullKey.startsWith("settings:")).toBe(true);
      const value = settings[lng][keyOf(fullKey)];
      expect(typeof value).toBe("string");
      expect(value.length).toBeGreaterThan(0);
    });
  });

  test("all THEME_* and APPEARANCE_* keys exist in every locale", () => {
    const enKeys = Object.keys(settings.en).filter((k) => k.startsWith("THEME_") || k.startsWith("APPEARANCE"));
    expect(enKeys.length).toBeGreaterThan(50);
    LOCALES.forEach((lng) => {
      enKeys.forEach((k) => expect(settings[lng]).toHaveProperty([k]));
    });
  });
});

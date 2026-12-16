import React, { useEffect, useMemo, useState } from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";

// BrandingPanel -> ThemePreviewPanel -> ant-utils transitively imports Muze, which
// fetches its wasm at import time in jsdom; stub it like themeSwitching.test.js does.
jest.mock("@chartshq/react-muze/components", () => {
  const Stub = () => null;
  return { __esModule: true, default: Object.assign(Stub, { Operators: { html: (s) => String(s) } }), Canvas: Stub, Layer: Stub };
});
const originalFetch = global.fetch;
global.fetch = jest.fn(() => new Promise(() => {}));
afterAll(() => {
  global.fetch = originalFetch;
});

import { Router, Route, Switch, Link, useLocation } from "react-router-dom";
import i18n from "../../i18n";
import I18nProvider from "../../i18n/I18nProvider";
import { createLanguageHashHistory } from "../../i18n/languageRouting";
import ThemeProvider, { COLOR_MODE_STORAGE_KEY, useThemeContext } from "../../theme/ThemeProvider";
import {
  extractThemeFromSearch,
  formatThemeUrlState,
  generateUniqueThemeSlug,
  parseThemeUrlParams,
  parseThemeUrlValue,
  slugifyThemeName,
  withThemeInSearch,
} from "../../theme/themeRouting";
import { createCustomTheme } from "../../theme/branding";
import { BUILT_IN_SYSTEM_THEMES, DARK_THEME_ID, HELICAL_INSIGHT_THEME_ID, LIGHT_THEME_ID } from "../../theme/presets";
import { THEME_TYPES } from "../../theme/themeConfig";
import { createLocalStorageThemeAdapter } from "../../theme/themeStorage";
import { createThemeRepository, setThemeRepository } from "../../theme/themeRepository";
import { initThemeService, saveTheme, setGlobalDefault, setThemeIdentity } from "../../theme/themeService";
import { setThemingEnabled } from "../../theme/applyTheme";
import { dataThemeChoice } from "../../components/hi-admin/components/hi-theme-management/appearanceUtils";
const BrandingPanel = require("../../components/hi-admin/components/hi-theme-management/BrandingPanel").default;

const SUPER_ADMIN = {
  userId: "hiadmin",
  userName: "hiadmin",
  organizationId: null,
  roles: ["ROLE_ADMIN"],
  isAdmin: true,
  isSuperAdmin: true,
};

function ThemeTestPage() {
  const ctx = useThemeContext();
  const location = useLocation();
  const [counter, setCounter] = useState(0);

  return (
    <div>
      <span data-testid="applied-theme-id">{ctx.appliedSystemTheme.id}</span>
      <span data-testid="applied-theme-base">{ctx.appliedSystemTheme.base}</span>
      <span data-testid="color-mode">{ctx.colorMode}</span>
      <span data-testid="location-pathname">{location.pathname}</span>
      <span data-testid="location-search">{location.search}</span>
      <span data-testid="location-hash">{location.hash}</span>
      <span data-testid="local-counter">{counter}</span>

      <button data-testid="inc-counter" onClick={() => setCounter((c) => c + 1)}>
        Inc
      </button>
      <button
        data-testid="select-dark"
        onClick={() => {
          ctx.setColorMode(null);
          ctx.setGlobalDefault(THEME_TYPES.SYSTEM, DARK_THEME_ID);
        }}
      >
        Dark
      </button>
      <button
        data-testid="select-light"
        onClick={() => {
          ctx.setColorMode(null);
          ctx.setGlobalDefault(THEME_TYPES.SYSTEM, LIGHT_THEME_ID);
        }}
      >
        Light
      </button>
      <button
        data-testid="select-helical"
        onClick={() => {
          ctx.setColorMode(null);
          ctx.setGlobalDefault(THEME_TYPES.SYSTEM, HELICAL_INSIGHT_THEME_ID);
        }}
      >
        Helical
      </button>
      <button data-testid="header-mode-dark" onClick={() => ctx.setColorMode("dark")}>
        ModeDark
      </button>
      <button data-testid="header-mode-light" onClick={() => ctx.setColorMode("light")}>
        ModeLight
      </button>
      <Link data-testid="link-reports" to="/helical-report?dir=Reports/Sales&mode=open">
        Reports
      </Link>
    </div>
  );
}

function RoutedApp({ onHistory }) {
  const themeCtx = useThemeContext();
  const themeUrlSync = themeCtx?.themeUrlSync || null;
  const history = useMemo(() => createLanguageHashHistory(i18n, themeUrlSync), [themeUrlSync]);

  useEffect(() => {
    if (onHistory) onHistory(history);
    return () => history.destroy();
  }, [history, onHistory]);

  return (
    <Router history={history}>
      <Switch>
        <Route path="/admin/overview" component={ThemeTestPage} />
        <Route path="/helical-report" component={ThemeTestPage} />
        <Route path="/" component={ThemeTestPage} />
      </Switch>
    </Router>
  );
}

function mountThemedApp(initialHash) {
  window.history.replaceState(null, "", initialHash || "#/en/admin/overview");
  let capturedHistory = null;
  const view = render(
    <ThemeProvider>
      <I18nProvider>
        <RoutedApp onHistory={(h) => (capturedHistory = h)} />
      </I18nProvider>
    </ThemeProvider>
  );
  return { getHistory: () => capturedHistory, ...view };
}

describe("URL-based theme synchronization", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    setThemingEnabled(true);
    setThemeRepository(createThemeRepository(createLocalStorageThemeAdapter()));
    initThemeService();
    setThemeIdentity(SUPER_ADMIN, { persist: false });
    window.history.replaceState(null, "", "#/");
    await i18n.changeLanguage("en");
  });

  afterEach(async () => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "#/");
    await i18n.changeLanguage("en");
  });

  test("pure URL query helpers extract, inject, validate, and preserve other query params", () => {
    expect(extractThemeFromSearch("?dir=Reports/Sales&_theme_=aod&_theme_mode_=light&tab=2")).toEqual({
      rawTheme: "aod",
      hasThemeParam: true,
      rawMode: "light",
      hasModeParam: true,
      hasRouteMode: false,
      cleanSearch: "?dir=Reports/Sales&tab=2",
    });

    expect(extractThemeFromSearch("?_theme_=light&_theme_mode_=light")).toEqual({
      rawTheme: "light",
      hasThemeParam: true,
      rawMode: "light",
      hasModeParam: true,
      hasRouteMode: false,
      cleanSearch: "",
    });

    // Route-specific mode=open is preserved untouched alongside _theme_ / _theme_mode_
    expect(extractThemeFromSearch("?dir=Reports/Sales&mode=open&_theme_=aod&_theme_mode_=dark")).toEqual({
      rawTheme: "aod",
      hasThemeParam: true,
      rawMode: "dark",
      hasModeParam: true,
      hasRouteMode: false,
      cleanSearch: "?dir=Reports/Sales&mode=open",
    });

    expect(withThemeInSearch("?dir=Reports/Sales&tab=2", { theme: "aod", mode: "light" })).toBe(
      "?dir=Reports/Sales&tab=2&_theme_=aod&_theme_mode_=light"
    );
    expect(withThemeInSearch("", { theme: "helical-insight", mode: "light" })).toBe(
      "?_theme_=helical-insight&_theme_mode_=light"
    );
    // Default theme (light + light) is omitted from the URL
    expect(withThemeInSearch("?dir=Reports/Sales&tab=2", { theme: "light", mode: "light" })).toBe(
      "?dir=Reports/Sales&tab=2"
    );
    expect(withThemeInSearch("", { theme: "light", mode: "light" })).toBe("");
    // Does not clobber route-specific mode=open
    expect(withThemeInSearch("?dir=Reports/Sales&mode=open", { theme: "aod", mode: "dark" })).toBe(
      "?dir=Reports/Sales&mode=open&_theme_=aod&_theme_mode_=dark"
    );

    // Case-insensitive built-in matching
    expect(parseThemeUrlParams("DARK", "DARK", BUILT_IN_SYSTEM_THEMES)).toEqual({
      valid: true,
      canonical: { theme: "dark", mode: "dark" },
      themeId: "dark",
      slug: "dark",
      mode: "dark",
    });
    expect(parseThemeUrlParams("Helical-Insight", "dark", BUILT_IN_SYSTEM_THEMES)).toEqual({
      valid: true,
      canonical: { theme: "helical-insight", mode: "dark" },
      themeId: "helical-insight",
      slug: "helical-insight",
      mode: "dark",
    });

    // Custom theme slug + separate mode + legacy ID & combined-value fallback
    const custom = { ...createCustomTheme("custom-brand-1", "light"), name: "Brand 1", slug: "brand-1" };
    const pool = [...BUILT_IN_SYSTEM_THEMES, custom];
    expect(parseThemeUrlParams("brand-1", "dark", pool)).toEqual({
      valid: true,
      canonical: { theme: "brand-1", mode: "dark" },
      themeId: "custom-brand-1",
      slug: "brand-1",
      mode: "dark",
    });
    // Missing mode uses theme's configured base mode ("light") as source of truth
    expect(parseThemeUrlParams("brand-1", null, pool)).toEqual({
      valid: true,
      canonical: { theme: "brand-1", mode: "light" },
      themeId: "custom-brand-1",
      slug: "brand-1",
      mode: "light",
    });
    // Legacy ID and legacy combined formats canonicalize into separate { theme, mode }
    expect(parseThemeUrlParams("custom-brand-1", null, pool)).toEqual({
      valid: true,
      canonical: { theme: "brand-1", mode: "light" },
      themeId: "custom-brand-1",
      slug: "brand-1",
      mode: "light",
    });
    expect(parseThemeUrlValue("brand-1-dark", pool)).toEqual({
      valid: true,
      canonical: { theme: "brand-1", mode: "dark" },
      themeId: "custom-brand-1",
      slug: "brand-1",
      mode: "dark",
    });
    expect(parseThemeUrlValue("brand-1:dark", pool)).toEqual({
      valid: true,
      canonical: { theme: "brand-1", mode: "dark" },
      themeId: "custom-brand-1",
      slug: "brand-1",
      mode: "dark",
    });
    expect(formatThemeUrlState(custom, { ...custom, base: "dark" })).toEqual({
      theme: "brand-1",
      mode: "dark",
    });

    // Invalid values
    expect(parseThemeUrlParams("does-not-exist", "invalid", pool).valid).toBe(false);
    expect(parseThemeUrlParams("", null, pool).valid).toBe(false);
  });

  test("selecting themes updates the URL with separate _theme_ and _theme_mode_ (omitted for default) without remounting or losing state/query/hash", async () => {
    const view = mountThemedApp("#/en/admin/overview?tab=2#details");

    // Default theme (light) must NOT appear in the URL
    expect(window.location.hash).toBe("#/en/admin/overview?tab=2#details");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("light");
    expect(screen.getByTestId("location-search")).toHaveTextContent("?tab=2");
    expect(screen.getByTestId("location-hash")).toHaveTextContent("#details");

    // Mutate local component state to ensure theme change does not remount the route
    fireEvent.click(screen.getByTestId("inc-counter"));
    fireEvent.click(screen.getByTestId("inc-counter"));
    expect(screen.getByTestId("local-counter")).toHaveTextContent("2");

    // Select Dark theme
    await act(async () => {
      fireEvent.click(screen.getByTestId("select-dark"));
    });
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("dark");
    expect(window.location.hash).toBe(
      "#/en/admin/overview?tab=2&_theme_=dark&_theme_mode_=dark#details"
    );
    expect(screen.getByTestId("local-counter")).toHaveTextContent("2");
    expect(screen.getByTestId("location-search")).toHaveTextContent("?tab=2");

    // Select Helical Insight theme
    await act(async () => {
      fireEvent.click(screen.getByTestId("select-helical"));
    });
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("helical-insight");
    expect(window.location.hash).toBe(
      "#/en/admin/overview?tab=2&_theme_=helical-insight&_theme_mode_=light#details"
    );

    // Toggle header dark mode on Helical Insight theme
    await act(async () => {
      fireEvent.click(screen.getByTestId("header-mode-dark"));
    });
    expect(screen.getByTestId("applied-theme-base")).toHaveTextContent("dark");
    expect(window.location.hash).toBe(
      "#/en/admin/overview?tab=2&_theme_=helical-insight&_theme_mode_=dark#details"
    );

    // Switching back to Default (Light) removes _theme_ and _theme_mode_ from URL
    await act(async () => {
      fireEvent.click(screen.getByTestId("select-light"));
    });
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("light");
    expect(window.location.hash).toBe("#/en/admin/overview?tab=2#details");

    view.unmount();
  });

  test("direct URL access and page refresh restore theme and mode from the URL", async () => {
    // Direct URL with dark theme and mode
    let view = mountThemedApp("#/en/admin/overview?_theme_=dark&_theme_mode_=dark");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("dark");
    expect(screen.getByTestId("color-mode")).toHaveTextContent("dark");
    expect(window.location.hash).toBe("#/en/admin/overview?_theme_=dark&_theme_mode_=dark");

    // Simulate page refresh by unmounting and remounting on the same hash
    const hashBeforeRefresh = window.location.hash;
    view.unmount();

    view = mountThemedApp(hashBeforeRefresh);
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("dark");
    expect(window.location.hash).toBe("#/en/admin/overview?_theme_=dark&_theme_mode_=dark");
    view.unmount();

    // Direct URL with _theme_mode_=dark only applies dark mode to active theme
    view = mountThemedApp("#/en/admin/overview?_theme_mode_=dark");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("dark");
    expect(window.location.hash).toBe("#/en/admin/overview?_theme_=dark&_theme_mode_=dark");
    view.unmount();
  });

  test("changing language preserves theme/mode and changing theme preserves language and query params", async () => {
    const view = mountThemedApp("#/en/admin/overview?dir=Reports/Sales&_theme_=dark&_theme_mode_=dark");

    expect(i18n.language).toBe("en");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("dark");

    // Change language EN -> ES: _theme_, _theme_mode_, and dir param must stay intact
    await act(async () => {
      await i18n.changeLanguage("es");
    });
    expect(i18n.language).toBe("es");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("dark");
    expect(window.location.hash).toBe(
      "#/es/admin/overview?dir=Reports/Sales&_theme_=dark&_theme_mode_=dark"
    );

    // Change theme Dark -> Light (default): language (es) and dir param stay intact, theme params removed
    await act(async () => {
      fireEvent.click(screen.getByTestId("header-mode-light"));
    });
    expect(i18n.language).toBe("es");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("light");
    expect(window.location.hash).toBe("#/es/admin/overview?dir=Reports/Sales");

    // Navigate via <Link> carrying route-specific mode=open: mode=open stays intact
    await act(async () => {
      fireEvent.click(screen.getByTestId("link-reports"));
    });
    expect(window.location.hash).toBe("#/es/helical-report?dir=Reports/Sales&mode=open");
    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/helical-report");
    expect(screen.getByTestId("location-search")).toHaveTextContent("?dir=Reports/Sales&mode=open");

    view.unmount();
  });

  test("invalid or unsupported theme and mode values in URL fall back safely and canonicalize URL", () => {
    const view = mountThemedApp("#/en/admin/overview?foo=bar&_theme_=unsupported-theme&_theme_mode_=neon");

    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("light");
    expect(window.location.hash).toBe("#/en/admin/overview?foo=bar");
    expect(screen.getByTestId("location-search")).toHaveTextContent("?foo=bar");

    view.unmount();
  });

  test("browser Back and Forward navigation keeps theme, mode, and language synchronized without loops", async () => {
    const pushSpy = jest.spyOn(window.history, "pushState");
    const view = mountThemedApp("#/en/admin/overview");
    pushSpy.mockClear();

    // Switch to dark (pushes 1 entry)
    await act(async () => {
      fireEvent.click(screen.getByTestId("select-dark"));
    });
    expect(window.location.hash).toBe("#/en/admin/overview?_theme_=dark&_theme_mode_=dark");
    expect(pushSpy).toHaveBeenCalledTimes(1);

    // Simulate Browser Back to clean default URL via popstate -> restores default Light theme
    pushSpy.mockClear();
    await act(async () => {
      window.history.replaceState(null, "", "#/en/admin/overview");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("light");
    expect(window.location.hash).toBe("#/en/admin/overview");
    // Must NOT push a duplicate history entry when syncing from URL
    expect(pushSpy).toHaveBeenCalledTimes(0);

    // Simulate Browser Forward to dark + Spanish via popstate
    await act(async () => {
      window.history.replaceState(null, "", "#/es/admin/overview?_theme_=dark&_theme_mode_=dark");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("dark");
    expect(i18n.language).toBe("es");
    expect(window.location.hash).toBe("#/es/admin/overview?_theme_=dark&_theme_mode_=dark");
    expect(pushSpy).toHaveBeenCalledTimes(0);

    pushSpy.mockRestore();
    view.unmount();
  });

  test("slugifyThemeName and generateUniqueThemeSlug handle formatting, Unicode, built-in collisions, and duplicates", () => {
    expect(slugifyThemeName("Ocean Blue")).toBe("ocean-blue");
    expect(slugifyThemeName("gray:dark")).toBe("gray-dark");
    expect(slugifyThemeName("blue:light")).toBe("blue-light");
    expect(slugifyThemeName("Dark Modern")).toBe("dark-modern");
    expect(slugifyThemeName("Corporate Theme")).toBe("corporate-theme");
    expect(slugifyThemeName("  My   Custom___Theme!!!  ")).toBe("my-custom-theme");
    expect(slugifyThemeName("Café & Résumé")).toBe("cafe-resume");
    expect(slugifyThemeName("海洋蓝")).toBe("海洋蓝");
    expect(slugifyThemeName("!!!")).toBe("theme");
    expect(slugifyThemeName("")).toBe("theme");

    // Duplicate names generate sequential unique slugs
    const existing = [
      { id: "custom-1", slug: "ocean-blue", name: "Ocean Blue" },
      { id: "custom-2", slug: "ocean-blue-2", name: "Ocean Blue" },
    ];
    expect(generateUniqueThemeSlug("Ocean Blue", existing)).toBe("ocean-blue-3");

    // Built-in theme names never collide with built-in slugs
    expect(generateUniqueThemeSlug("Dark", [])).toBe("dark-2");
    expect(generateUniqueThemeSlug("Light", [])).toBe("light-2");
    expect(generateUniqueThemeSlug("Helical Insight", [])).toBe("helical-insight-2");
  });

  test("custom theme creation, duplicate names, renaming, direct slug URLs, and legacy ID URLs all work cleanly", async () => {
    const first = { ...createCustomTheme("custom-ocean-1", "light"), name: "Ocean Blue" };
    const second = { ...createCustomTheme("custom-ocean-2", "light"), name: "Ocean Blue" };

    // Create two themes with the same name (including concurrent saves)
    await Promise.all([
      saveTheme(THEME_TYPES.SYSTEM, first),
      saveTheme(THEME_TYPES.SYSTEM, second),
    ]);

    await setGlobalDefault(THEME_TYPES.SYSTEM, first.id);

    // Mount app: URL should show clean slug and mode (?_theme_=ocean-blue&_theme_mode_=light)
    let view = mountThemedApp("#/en/admin/overview");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("custom-ocean-1");
    expect(window.location.hash).toBe(
      "#/en/admin/overview?_theme_=ocean-blue&_theme_mode_=light"
    );

    // Toggle header mode to dark -> ?_theme_=ocean-blue&_theme_mode_=dark
    await act(async () => {
      fireEvent.click(screen.getByTestId("header-mode-dark"));
    });
    expect(screen.getByTestId("applied-theme-base")).toHaveTextContent("dark");
    expect(window.location.hash).toBe(
      "#/en/admin/overview?_theme_=ocean-blue&_theme_mode_=dark"
    );

    // Direct URL access to second duplicate theme in dark mode (?_theme_=ocean-blue-2&_theme_mode_=dark)
    view.unmount();
    view = mountThemedApp("#/en/admin/overview?_theme_=ocean-blue-2&_theme_mode_=dark");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("custom-ocean-2");
    expect(screen.getByTestId("applied-theme-base")).toHaveTextContent("dark");
    expect(window.location.hash).toBe(
      "#/en/admin/overview?_theme_=ocean-blue-2&_theme_mode_=dark"
    );

    // Direct URL access with _theme_ only (missing _theme_mode_) uses theme's configured base ("light")
    view.unmount();
    view = mountThemedApp("#/en/admin/overview?_theme_=ocean-blue-2");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("custom-ocean-2");
    expect(screen.getByTestId("applied-theme-base")).toHaveTextContent("light");
    expect(window.location.hash).toBe(
      "#/en/admin/overview?_theme_=ocean-blue-2&_theme_mode_=light"
    );

    // Backward compatibility: legacy URL with internal ID canonicalizes to _theme_ & _theme_mode_
    view.unmount();
    view = mountThemedApp("#/en/admin/overview?_theme_=custom-ocean-1");
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("custom-ocean-1");
    expect(window.location.hash).toBe(
      "#/en/admin/overview?_theme_=ocean-blue&_theme_mode_=light"
    );

    // Renaming active theme keeps internal ID intact and updates URL slug cleanly
    await act(async () => {
      await saveTheme(THEME_TYPES.SYSTEM, { ...first, name: "Deep Ocean" });
    });
    expect(screen.getByTestId("applied-theme-id")).toHaveTextContent("custom-ocean-1");
    expect(window.location.hash).toBe(
      "#/en/admin/overview?_theme_=deep-ocean&_theme_mode_=light"
    );

    view.unmount();
  });

  test("Branding and Data sections stay synchronized with URL theme=helical-insight&mode=dark, refresh, and Back/Forward", async () => {
    const gray = { ...createCustomTheme("custom-gray", "light"), name: "Gray" };
    await saveTheme(THEME_TYPES.SYSTEM, gray);
    await setGlobalDefault(THEME_TYPES.SYSTEM, gray.id);

    function BrandingAndDataProbe() {
      const ctx = useThemeContext();
      const dataChoice = dataThemeChoice(ctx);
      return (
        <div>
          <BrandingPanel />
          <span data-testid="data-branding-id">{dataChoice.brandingTheme?.id}</span>
          <span data-testid="data-branding-base">{dataChoice.brandingTheme?.base}</span>
          <span data-testid="data-resolved-id">{dataChoice.resolved?.theme?.id}</span>
        </div>
      );
    }

    function MountProbe({ initialHash }) {
      const themeCtx = useThemeContext();
      const history = useMemo(
        () => createLanguageHashHistory(i18n, themeCtx?.themeUrlSync || null),
        [themeCtx?.themeUrlSync]
      );
      useEffect(() => () => history.destroy(), [history]);
      return (
        <Router history={history}>
          <Route path="/admin/appearance" component={BrandingAndDataProbe} />
        </Router>
      );
    }

    const renderAt = (hash) => {
      window.history.replaceState(null, "", hash);
      return render(
        <ThemeProvider>
          <I18nProvider>
            <MountProbe initialHash={hash} />
          </I18nProvider>
        </ThemeProvider>
      );
    };

    // Direct URL access with _theme_=helical-insight&_theme_mode_=dark while saved default is Gray
    let view = renderAt("#/en/admin/appearance?_theme_=helical-insight&_theme_mode_=dark");
    expect(window.location.hash).toBe(
      "#/en/admin/appearance?_theme_=helical-insight&_theme_mode_=dark"
    );
    // Page itself MUST be in dark mode (hi-themed + hi-theme-dark)
    expect(document.documentElement.classList.contains("hi-themed")).toBe(true);
    expect(document.documentElement.classList.contains("hi-theme-dark")).toBe(true);
    // Branding MUST show Helical Insight Theme selected, NOT Gray
    expect(screen.getByTestId("hi-custom-theme-select-helical-insight")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("hi-custom-theme-select-custom-gray")).toHaveAttribute("aria-pressed", "false");
    // Data section MUST reflect Helical Insight Theme in dark mode
    expect(screen.getByTestId("data-branding-id")).toHaveTextContent("helical-insight");
    expect(screen.getByTestId("data-branding-base")).toHaveTextContent("dark");
    expect(screen.getByTestId("data-resolved-id")).toHaveTextContent("dark");

    // Page refresh preserves theme & mode in both Branding and Data
    const savedHash = window.location.hash;
    view.unmount();
    view = renderAt(savedHash);
    expect(document.documentElement.classList.contains("hi-theme-dark")).toBe(true);
    expect(screen.getByTestId("hi-custom-theme-select-helical-insight")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("data-branding-id")).toHaveTextContent("helical-insight");
    expect(screen.getByTestId("data-branding-base")).toHaveTextContent("dark");

    // Browser Back to ?_theme_=gray&_theme_mode_=light updates Branding, Data, and DOM immediately
    await act(async () => {
      window.history.replaceState(
        null,
        "",
        "#/en/admin/appearance?_theme_=gray&_theme_mode_=light"
      );
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(document.documentElement.classList.contains("hi-theme-dark")).toBe(false);
    expect(screen.getByTestId("hi-custom-theme-select-custom-gray")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("hi-custom-theme-select-helical-insight")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("data-branding-id")).toHaveTextContent("custom-gray");
    expect(screen.getByTestId("data-branding-base")).toHaveTextContent("light");

    view.unmount();
  });
});

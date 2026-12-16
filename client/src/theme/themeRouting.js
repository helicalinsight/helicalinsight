import { BUILT_IN_SYSTEM_THEMES, DARK_THEME_ID, LIGHT_THEME_ID } from "./presets";

export const THEME_QUERY_PARAM = "_theme_";
export const MODE_QUERY_PARAM = "_theme_mode_";

const VALID_MODES = new Set(["light", "dark"]);
// Route-specific `mode` values used by other screens (e.g. /report-viewer?mode=open)
// must never be overwritten or stripped by theme URL synchronization.
const RESERVED_ROUTE_MODES = new Set(["open", "edit", "dashboard", "preview", "view", "create"]);
const MAX_SLUG_LENGTH = 60;
const FALLBACK_SLUG = "theme";
const BUILT_IN_SLUGS = new Set(BUILT_IN_SYSTEM_THEMES.map((t) => t.id.toLowerCase()));

/**
 * Converts a user-provided theme name into a clean, readable, URL-friendly slug.
 *
 * Examples:
 *  - "Ocean Blue"       -> "ocean-blue"
 *  - "gray:dark"        -> "gray-dark"
 *  - "blue:light"       -> "blue-light"
 *  - "Dark Modern!!!"   -> "dark-modern"
 *  - "Café & Résumé"    -> "cafe-resume"
 *  - "Corporate__Theme" -> "corporate-theme"
 */
export function slugifyThemeName(name) {
  const raw = typeof name === "string" ? name : "";
  if (!raw.trim()) return FALLBACK_SLUG;

  let normalized = raw;
  try {
    normalized = raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  } catch (e) {
    // Fallback if String.prototype.normalize is unavailable
  }

  let slug = normalized
    .toLowerCase()
    .trim()
    .replace(/[\s_:/\\]+/g, "-");

  try {
    slug = slug.replace(/[^\p{L}\p{N}-]+/gu, "");
  } catch (e) {
    slug = slug.replace(/[^a-z0-9-]+/g, "");
  }

  slug = slug
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");

  return slug || FALLBACK_SLUG;
}

/**
 * Returns the canonical URL slug for any System Theme (built-in or custom).
 */
export function getThemeUrlSlug(theme) {
  if (!theme) return LIGHT_THEME_ID;
  if (typeof theme.slug === "string" && theme.slug.trim()) {
    return theme.slug.trim();
  }
  return theme.id || LIGHT_THEME_ID;
}

/**
 * Generates a unique, readable slug for a custom System Theme without ever
 * colliding with built-in theme slugs or existing themes in the repository.
 *
 * Example: "ocean-blue", "ocean-blue-2", "ocean-blue-3", ...
 */
export function generateUniqueThemeSlug(
  name,
  existingThemes = [],
  { excludeThemeId = null, reservedSlugs = BUILT_IN_SLUGS } = {}
) {
  const baseSlug = slugifyThemeName(name);
  const taken = new Set();

  if (reservedSlugs) {
    reservedSlugs.forEach((s) => {
      if (typeof s === "string" && s) taken.add(s.toLowerCase());
    });
  }

  (Array.isArray(existingThemes) ? existingThemes : []).forEach((theme) => {
    if (!theme || (excludeThemeId && theme.id === excludeThemeId)) return;
    if (typeof theme.slug === "string" && theme.slug.trim()) {
      taken.add(theme.slug.trim().toLowerCase());
    }
    if (typeof theme.id === "string" && theme.id.trim()) {
      taken.add(theme.id.trim().toLowerCase());
    }
  });

  if (!taken.has(baseSlug.toLowerCase())) {
    return baseSlug;
  }

  let suffix = 2;
  while (true) {
    const suffixText = `-${suffix}`;
    const trimmedBase = baseSlug.slice(0, Math.max(1, MAX_SLUG_LENGTH - suffixText.length)).replace(/-+$/g, "");
    const candidate = `${trimmedBase || FALLBACK_SLUG}${suffixText}`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
    suffix += 1;
  }
}

export function normalizeAppearanceMode(rawMode) {
  if (typeof rawMode !== "string") return null;
  const lower = rawMode.trim().toLowerCase();
  return VALID_MODES.has(lower) ? lower : null;
}

export function areThemeUrlStatesEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.theme === b.theme && a.mode === b.mode;
}

export function isDefaultThemeUrlState(themeState) {
  if (!themeState) return true;
  if (typeof themeState === "string") {
    return themeState.trim().toLowerCase() === LIGHT_THEME_ID;
  }
  const slug = typeof themeState.theme === "string" ? themeState.theme.trim().toLowerCase() : "";
  const mode = normalizeAppearanceMode(themeState.mode) || "light";
  return (!slug || slug === LIGHT_THEME_ID) && mode === "light";
}

function safeDecode(value) {
  try {
    return decodeURIComponent(String(value).replace(/\+/g, " "));
  } catch (e) {
    return String(value);
  }
}

/**
 * Extracts `theme` and appearance `mode` query parameters from a search string
 * (e.g. "?dir=sales&theme=gray&mode=dark") while preserving all other query
 * parameters (including route-specific `mode=open|edit|dashboard`) byte-for-byte intact.
 */
export function extractThemeFromSearch(search = "") {
  const raw = String(search || "");
  if (!raw || raw === "?") {
    return {
      rawTheme: null,
      hasThemeParam: false,
      rawMode: null,
      hasModeParam: false,
      hasRouteMode: false,
      cleanSearch: "",
    };
  }

  const normalized = raw.startsWith("?") ? raw.slice(1) : raw;
  const parts = normalized.split("&").filter((part) => part !== "");
  const kept = [];
  let hasThemeParam = false;
  let rawTheme = null;
  let hasModeParam = false;
  let rawMode = null;
  let hasRouteMode = false;

  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    const key = eqIdx === -1 ? part : part.slice(0, eqIdx);
    const decodedKey = safeDecode(key);
    const decodedVal = eqIdx === -1 ? "" : safeDecode(part.slice(eqIdx + 1));

    if (decodedKey === THEME_QUERY_PARAM) {
      hasThemeParam = true;
      rawTheme = decodedVal;
    } else if (decodedKey === MODE_QUERY_PARAM) {
      if (RESERVED_ROUTE_MODES.has(decodedVal.trim().toLowerCase())) {
        hasRouteMode = true;
        kept.push(part);
      } else {
        hasModeParam = true;
        rawMode = decodedVal;
      }
    } else {
      kept.push(part);
    }
  }

  if (!hasThemeParam && !hasModeParam) {
    return {
      rawTheme: null,
      hasThemeParam: false,
      rawMode: null,
      hasModeParam: false,
      hasRouteMode,
      cleanSearch: `?${normalized}`,
    };
  }

  return {
    rawTheme,
    hasThemeParam,
    rawMode,
    hasModeParam,
    hasRouteMode,
    cleanSearch: kept.length > 0 ? `?${kept.join("&")}` : "",
  };
}

/**
 * Returns a search string with `theme` and `mode` query parameters set while
 * preserving all other existing query parameters intact.
 *
 * Accepts either `{ theme, mode }` or a plain theme string (backward compatible).
 * If the search string already carries a route-specific `mode` (e.g. `mode=open`
 * on `/report-viewer`), that route `mode` is preserved untouched.
 */
export function withThemeInSearch(search = "", themeState = null) {
  const { cleanSearch } = extractThemeFromSearch(search);
  if (!themeState || isDefaultThemeUrlState(themeState)) {
    return cleanSearch;
  }

  const themeSlug =
    typeof themeState === "string"
      ? themeState.trim()
      : typeof themeState.theme === "string"
      ? themeState.theme.trim()
      : "";
  const modeVal =
    typeof themeState === "object" && themeState !== null
      ? normalizeAppearanceMode(themeState.mode)
      : null;

  const additions = [];
  if (themeSlug) {
    additions.push(`${THEME_QUERY_PARAM}=${encodeURIComponent(themeSlug)}`);
  }
  if (modeVal) {
    additions.push(`${MODE_QUERY_PARAM}=${encodeURIComponent(modeVal)}`);
  }

  if (additions.length === 0) {
    return cleanSearch;
  }

  const suffix = additions.join("&");
  if (!cleanSearch) {
    return `?${suffix}`;
  }
  return `${cleanSearch}&${suffix}`;
}

function findMatchingTheme(themes, candidate) {
  if (!candidate) return null;
  const lowerCandidate = candidate.toLowerCase();
  return (
    themes.find((t) => t && typeof t.slug === "string" && t.slug === candidate) ||
    themes.find((t) => t && typeof t.slug === "string" && t.slug.toLowerCase() === lowerCandidate) ||
    themes.find((t) => t && t.id === candidate) ||
    themes.find((t) => t && typeof t.id === "string" && t.id.toLowerCase() === lowerCandidate) ||
    null
  );
}

/**
 * Validates and normalizes `theme` and `mode` URL query parameter values against
 * the list of available System Themes (built-in + custom).
 *
 * - `theme` identifies the theme by slug (or legacy internal ID).
 * - `mode` identifies the appearance mode ("light" or "dark").
 * - Backward compatible with legacy combined values ("gray-dark", "gray:dark")
 *   which canonicalize cleanly into `{ theme: "gray", mode: "dark" }`.
 */
export function parseThemeUrlParams(rawTheme, rawMode, availableThemes = BUILT_IN_SYSTEM_THEMES) {
  const themes =
    Array.isArray(availableThemes) && availableThemes.length > 0
      ? availableThemes
      : BUILT_IN_SYSTEM_THEMES;

  const parsedMode = normalizeAppearanceMode(rawMode);
  const trimmedTheme = typeof rawTheme === "string" ? rawTheme.trim() : "";

  if (!trimmedTheme) {
    return {
      valid: false,
      themeId: null,
      slug: null,
      mode: parsedMode,
      canonical: null,
    };
  }

  // 1. Direct match on full theme value first (slug, then legacy ID)
  let matched = findMatchingTheme(themes, trimmedTheme);
  let legacySuffixMode = null;

  // 2. Backward compatibility for legacy combined values ("gray-dark", "gray:dark")
  if (!matched) {
    const colonIdx = trimmedTheme.lastIndexOf(":");
    if (colonIdx !== -1) {
      const basePart = trimmedTheme.slice(0, colonIdx).trim();
      const modePart = normalizeAppearanceMode(trimmedTheme.slice(colonIdx + 1));
      if (modePart) {
        matched = findMatchingTheme(themes, basePart);
        legacySuffixMode = modePart;
      }
    } else {
      const lowerTrimmed = trimmedTheme.toLowerCase();
      if (lowerTrimmed.endsWith("-dark")) {
        matched = findMatchingTheme(themes, trimmedTheme.slice(0, -5));
        legacySuffixMode = "dark";
      } else if (lowerTrimmed.endsWith("-light")) {
        matched = findMatchingTheme(themes, trimmedTheme.slice(0, -6));
        legacySuffixMode = "light";
      }
    }
  }

  if (!matched) {
    return {
      valid: false,
      themeId: null,
      slug: null,
      mode: parsedMode,
      canonical: null,
    };
  }

  const requestedMode = parsedMode || legacySuffixMode;
  const configuredMode = matched.base === "dark" ? "dark" : "light";

  // Built-in light / dark themes map directly to the requested appearance mode
  if (matched.id === LIGHT_THEME_ID || matched.id === DARK_THEME_ID) {
    const effectiveMode = requestedMode || configuredMode;
    const resolvedId = effectiveMode === "dark" ? DARK_THEME_ID : LIGHT_THEME_ID;
    return {
      valid: true,
      themeId: resolvedId,
      slug: resolvedId,
      mode: effectiveMode,
      canonical: { theme: resolvedId, mode: effectiveMode },
    };
  }

  const slug = getThemeUrlSlug(matched);
  const effectiveMode = requestedMode || configuredMode;

  return {
    valid: true,
    themeId: matched.id,
    slug,
    mode: effectiveMode,
    canonical: { theme: slug, mode: effectiveMode },
  };
}

/**
 * Backward-compatible single-value parser wrapper around `parseThemeUrlParams`.
 */
export function parseThemeUrlValue(rawValue, availableThemes = BUILT_IN_SYSTEM_THEMES) {
  return parseThemeUrlParams(rawValue, null, availableThemes);
}

/**
 * Formats the currently committed System Theme selection into its canonical
 * separate URL query state `{ theme, mode }`.
 */
export function formatThemeUrlState(baseTheme, appliedTheme) {
  const applied = appliedTheme || baseTheme;
  if (!applied || !applied.id) {
    return { theme: LIGHT_THEME_ID, mode: "light" };
  }
  const appliedMode = applied.base === "dark" ? "dark" : "light";
  if (applied.id === LIGHT_THEME_ID || applied.id === DARK_THEME_ID) {
    return { theme: applied.id, mode: appliedMode };
  }
  return {
    theme: getThemeUrlSlug(applied),
    mode: appliedMode,
  };
}

/**
 * Reads and validates `theme` and `mode` query parameters from `window.location.hash`.
 */
export function getThemeParamFromWindowHash(availableThemes = BUILT_IN_SYSTEM_THEMES) {
  if (typeof window === "undefined" || !window.location) {
    return {
      valid: false,
      themeId: null,
      slug: null,
      mode: null,
      canonical: null,
      hasThemeParam: false,
      hasModeParam: false,
    };
  }

  let hash = window.location.hash || "";
  if (hash.startsWith("#")) {
    hash = hash.slice(1);
  }
  const innerHashIdx = hash.indexOf("#");
  if (innerHashIdx !== -1) {
    hash = hash.slice(0, innerHashIdx);
  }
  const hashQueryIdx = hash.indexOf("?");
  const hashSearch = hashQueryIdx !== -1 ? hash.slice(hashQueryIdx) : "";
  const { rawTheme, hasThemeParam, rawMode, hasModeParam } = extractThemeFromSearch(hashSearch);

  if (!hasThemeParam && !hasModeParam) {
    return {
      valid: false,
      themeId: null,
      slug: null,
      mode: null,
      canonical: null,
      hasThemeParam: false,
      hasModeParam: false,
    };
  }

  return {
    ...parseThemeUrlParams(rawTheme, rawMode, availableThemes),
    hasThemeParam,
    hasModeParam,
  };
}

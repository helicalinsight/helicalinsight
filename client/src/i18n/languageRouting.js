import { SUPPORTED_LANGUAGES, normalizeLanguage } from "./direction";
import { routesUrl } from "../app/constants";

export const DEFAULT_LANGUAGE = "en";

const SUPPORTED_LANG_LOOKUP = SUPPORTED_LANGUAGES.reduce((acc, lang) => {
  acc[lang.code.toLowerCase()] = lang.code;
  return acc;
}, {});

const KNOWN_APP_ROUTE_SEGMENTS = new Set(
  [
    ...Object.values(routesUrl || {})
      .map((u) => String(u || "").replace(/^\/+/, "").split("/")[0].toLowerCase())
      .filter(Boolean),
    "access-denied",
    "report-ce",
    "login",
  ]
);

const LOCALE_SEGMENT_REGEX = /^[a-z]{2}(-[a-z]{2,4})?$/i;

/**
 * Matches a URL path segment against currently configured supported locales
 * (case-insensitive, returning the canonical locale code, e.g. "zh-cn" -> "zh-CN").
 */
export function matchSupportedLanguage(segment) {
  if (!segment || typeof segment !== "string") {
    return null;
  }
  const lower = segment.toLowerCase();
  if (SUPPORTED_LANG_LOOKUP[lower]) {
    return SUPPORTED_LANG_LOOKUP[lower];
  }
  return null;
}

/**
 * Determines whether a leading path segment looks like an unsupported BCP-47
 * locale code (e.g. "fr", "de", "pt-BR") while safely excluding known app routes
 * such as "/hi" or "/hcr".
 */
export function isUnsupportedLocaleSegment(segment) {
  if (!segment || typeof segment !== "string") {
    return false;
  }
  if (matchSupportedLanguage(segment)) {
    return false;
  }
  const lower = segment.toLowerCase();
  if (KNOWN_APP_ROUTE_SEGMENTS.has(lower)) {
    return false;
  }
  return LOCALE_SEGMENT_REGEX.test(segment);
}

function splitPathComponents(rawInput = "") {
  let str = String(rawInput || "");
  if (str.startsWith("#")) {
    str = str.slice(1);
  }
  let hash = "";
  let search = "";

  const hashIdx = str.indexOf("#");
  if (hashIdx !== -1) {
    hash = str.slice(hashIdx);
    str = str.slice(0, hashIdx);
  }

  const searchIdx = str.indexOf("?");
  if (searchIdx !== -1) {
    search = str.slice(searchIdx);
    str = str.slice(0, searchIdx);
  }

  let pathname = str || "/";
  if (!pathname.startsWith("/")) {
    pathname = "/" + pathname;
  }
  return { pathname, search, hash };
}

/**
 * Parses a hash or path string into its resolved language, stripped application
 * pathname, query string, and hash fragment. Safely handles:
 *  - Supported language prefixes (e.g. /es/admin/overview, /zh-CN/admin/overview)
 *  - Duplicate language prefixes (e.g. /es/en/admin/overview -> lang "es", pathname "/admin/overview")
 *  - Unsupported locale prefixes (e.g. /fr/admin/overview -> fallback "en", pathname "/admin/overview")
 *  - Legacy unprefixed routes (e.g. /admin/overview, /hi -> default "en", pathname preserved)
 */
export function parseLanguagePath(rawInput = "") {
  const { pathname: rawPathname, search, hash } = splitPathComponents(rawInput);
  const segments = rawPathname.split("/").filter(Boolean);

  let lang = DEFAULT_LANGUAGE;
  let hasLangPrefix = false;
  let wasInvalidLang = false;
  let hadDuplicatePrefix = false;
  let needsCanonicalize = false;

  if (segments.length > 0) {
    const firstMatched = matchSupportedLanguage(segments[0]);
    if (firstMatched) {
      lang = firstMatched;
      hasLangPrefix = true;
      if (segments[0] !== firstMatched) {
        needsCanonicalize = true;
      }
      segments.shift();

      // Strip any accidental duplicate language prefixes (e.g. /es/en/admin)
      while (segments.length > 0 && matchSupportedLanguage(segments[0])) {
        hadDuplicatePrefix = true;
        needsCanonicalize = true;
        segments.shift();
      }
    } else if (isUnsupportedLocaleSegment(segments[0])) {
      lang = DEFAULT_LANGUAGE;
      wasInvalidLang = true;
      needsCanonicalize = true;
      segments.shift();
    } else {
      needsCanonicalize = true;
    }
  } else {
    needsCanonicalize = true;
  }

  const strippedPathname = segments.length > 0 ? `/${segments.join("/")}` : "/";

  return {
    lang,
    hasLangPrefix,
    wasInvalidLang,
    hadDuplicatePrefix,
    needsCanonicalize,
    pathname: strippedPathname,
    search,
    hash,
  };
}

/**
 * Builds a canonical language-prefixed path (e.g. "/es/admin/overview?tab=1")
 * while stripping any existing language prefix(es) to prevent duplicates.
 */
export function buildLocalizedPath(lang, pathOrLocation = "/") {
  const canonicalLang = normalizeLanguage(lang || DEFAULT_LANGUAGE);
  let rawPath = "/";
  let extraSearch = "";
  let extraHash = "";

  if (typeof pathOrLocation === "string") {
    rawPath = pathOrLocation || "/";
  } else if (pathOrLocation && typeof pathOrLocation === "object") {
    rawPath = pathOrLocation.pathname || "/";
    extraSearch = pathOrLocation.search || "";
    extraHash = pathOrLocation.hash || "";
  }

  const parsed = parseLanguagePath(rawPath);
  const search = extraSearch || parsed.search || "";
  const hash = extraHash || parsed.hash || "";
  const cleanPathname = parsed.pathname || "/";

  return `/${canonicalLang}${cleanPathname}${search}${hash}`;
}

export function buildLocalizedHashPath(lang, pathOrLocation = "/") {
  return `#${buildLocalizedPath(lang, pathOrLocation)}`;
}

/**
 * Reads the current browser window.location.hash and extracts language routing metadata.
 */
export function getLanguageFromWindowHash() {
  if (typeof window === "undefined" || !window.location) {
    return parseLanguagePath("");
  }
  return parseLanguagePath(window.location.hash || "");
}

function createKey() {
  return Math.random().toString(36).slice(2, 8);
}

function resolveTargetLocation(pathOrLocation, state, currentLocation) {
  let pathname = "/";
  let search = "";
  let hash = "";
  let nextState = state;

  if (typeof pathOrLocation === "string") {
    const parsed = parseLanguagePath(pathOrLocation);
    pathname = parsed.pathname;
    search = parsed.search;
    hash = parsed.hash;
  } else if (pathOrLocation && typeof pathOrLocation === "object") {
    const parsed = parseLanguagePath(
      pathOrLocation.pathname != null ? pathOrLocation.pathname : currentLocation.pathname
    );
    pathname = parsed.pathname;
    search =
      pathOrLocation.search != null
        ? pathOrLocation.search
        : parsed.search;
    hash =
      pathOrLocation.hash != null
        ? pathOrLocation.hash
        : parsed.hash;
    if (pathOrLocation.state !== undefined) {
      nextState = pathOrLocation.state;
    }
  }

  if (search && !search.startsWith("?")) {
    search = "?" + search;
  }
  if (hash && !hash.startsWith("#")) {
    hash = "#" + hash;
  }

  return {
    pathname,
    search,
    hash,
    state: nextState,
    key: createKey(),
  };
}

/**
 * Creates a React Router v5 (history v4) compatible hash history that transparently
 * manages the `/#/<lang>/...` URL prefix while exposing clean, unprefixed paths
 * to all existing routes, guards, links, and navigation helpers.
 */
export function createLanguageHashHistory(i18nInstance) {
  const listeners = new Set();
  let blocker = null;
  let isSyncingFromUrl = false;

  const getActiveLanguage = () =>
    normalizeLanguage(
      (i18nInstance && (i18nInstance.resolvedLanguage || i18nInstance.language)) ||
        DEFAULT_LANGUAGE
    );

  const readWindowHash = () =>
    typeof window !== "undefined" && window.location ? window.location.hash || "" : "";

  const writeHashReplace = (prefixedPath, state = null) => {
    const targetHash = `#${prefixedPath}`;
    if (typeof window === "undefined" || !window.location) return targetHash;
    if (window.location.hash !== targetHash) {
      try {
        window.history.replaceState(state, "", targetHash);
      } catch (e) {
        window.location.replace(targetHash);
      }
    }
    return targetHash;
  };

  const writeHashPush = (prefixedPath, state = null) => {
    const targetHash = `#${prefixedPath}`;
    if (typeof window === "undefined" || !window.location) return targetHash;
    if (window.location.hash !== targetHash) {
      try {
        window.history.pushState(state, "", targetHash);
      } catch (e) {
        window.location.hash = targetHash;
      }
    }
    return targetHash;
  };

  const initialParsed = parseLanguagePath(readWindowHash());
  const initialLang = initialParsed.hasLangPrefix
    ? initialParsed.lang
    : initialParsed.wasInvalidLang
    ? DEFAULT_LANGUAGE
    : getActiveLanguage();

  if (i18nInstance && getActiveLanguage() !== initialLang) {
    isSyncingFromUrl = true;
    try {
      i18nInstance.changeLanguage(initialLang);
    } finally {
      isSyncingFromUrl = false;
    }
  }

  let currentLocation = {
    pathname: initialParsed.pathname,
    search: initialParsed.search,
    hash: initialParsed.hash,
    state: undefined,
    key: createKey(),
  };
  let currentAction = "POP";

  const canonicalInitialPath = buildLocalizedPath(initialLang, currentLocation);
  let lastObservedHash = writeHashReplace(canonicalInitialPath);

  const notifyListeners = (location, action) => {
    listeners.forEach((listener) => {
      try {
        listener(location, action);
      } catch (e) {
        // Ignore individual listener errors
      }
    });
  };

  const confirmTransition = (nextLocation, action) => {
    if (!blocker) return true;
    let promptMessage = null;
    if (typeof blocker === "function") {
      promptMessage = blocker(nextLocation, action);
    } else if (typeof blocker === "string") {
      promptMessage = blocker;
    }
    if (typeof promptMessage === "string" && typeof window !== "undefined" && typeof window.confirm === "function") {
      return window.confirm(promptMessage);
    }
    return promptMessage !== false;
  };

  const push = (path, state) => {
    const nextLocation = resolveTargetLocation(path, state, currentLocation);
    if (!confirmTransition(nextLocation, "PUSH")) return;

    const prefixedPath = buildLocalizedPath(getActiveLanguage(), nextLocation);
    currentAction = "PUSH";
    currentLocation = nextLocation;
    lastObservedHash = writeHashPush(prefixedPath, nextLocation.state || null);
    notifyListeners(currentLocation, currentAction);
  };

  const replace = (path, state) => {
    const nextLocation = resolveTargetLocation(path, state, currentLocation);
    if (!confirmTransition(nextLocation, "REPLACE")) return;

    const prefixedPath = buildLocalizedPath(getActiveLanguage(), nextLocation);
    currentAction = "REPLACE";
    currentLocation = nextLocation;
    lastObservedHash = writeHashReplace(prefixedPath, nextLocation.state || null);
    notifyListeners(currentLocation, currentAction);
  };

  const handleExternalUrlChange = () => {
    const rawHash = readWindowHash();
    if (rawHash === lastObservedHash) {
      return;
    }

    const parsed = parseLanguagePath(rawHash);
    const resolvedLang = parsed.hasLangPrefix
      ? parsed.lang
      : parsed.wasInvalidLang
      ? DEFAULT_LANGUAGE
      : getActiveLanguage();

    const nextLocation = {
      pathname: parsed.pathname,
      search: parsed.search,
      hash: parsed.hash,
      state:
        typeof window !== "undefined" && window.history ? window.history.state : undefined,
      key: createKey(),
    };

    const canonicalPath = buildLocalizedPath(resolvedLang, nextLocation);
    if (parsed.needsCanonicalize || rawHash !== `#${canonicalPath}`) {
      lastObservedHash = writeHashReplace(canonicalPath, nextLocation.state || null);
    } else {
      lastObservedHash = rawHash;
    }

    if (i18nInstance && getActiveLanguage() !== resolvedLang) {
      isSyncingFromUrl = true;
      try {
        i18nInstance.changeLanguage(resolvedLang);
      } finally {
        isSyncingFromUrl = false;
      }
    }

    const locationChanged =
      nextLocation.pathname !== currentLocation.pathname ||
      nextLocation.search !== currentLocation.search ||
      nextLocation.hash !== currentLocation.hash;

    currentAction = "POP";
    currentLocation = nextLocation;

    if (locationChanged) {
      notifyListeners(currentLocation, currentAction);
    }
  };

  const handleI18nLanguageChanged = (lng) => {
    if (isSyncingFromUrl) return;
    const normalized = normalizeLanguage(lng);
    const nextPrefixedPath = buildLocalizedPath(normalized, currentLocation);
    const targetHash = `#${nextPrefixedPath}`;
    if (readWindowHash() !== targetHash) {
      lastObservedHash = writeHashPush(nextPrefixedPath, currentLocation.state || null);
    }
  };

  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("hashchange", handleExternalUrlChange);
    window.addEventListener("popstate", handleExternalUrlChange);
  }

  if (i18nInstance && typeof i18nInstance.on === "function") {
    i18nInstance.on("languageChanged", handleI18nLanguageChanged);
  }

  const history = {
    get length() {
      return typeof window !== "undefined" && window.history ? window.history.length : 1;
    },
    get action() {
      return currentAction;
    },
    get location() {
      return currentLocation;
    },
    push,
    replace,
    go(n) {
      if (typeof window !== "undefined" && window.history) {
        window.history.go(n);
      }
    },
    goBack() {
      if (typeof window !== "undefined" && window.history) {
        window.history.back();
      }
    },
    goForward() {
      if (typeof window !== "undefined" && window.history) {
        window.history.forward();
      }
    },
    block(prompt = false) {
      blocker = prompt;
      return () => {
        if (blocker === prompt) {
          blocker = null;
        }
      };
    },
    listen(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    createHref(location) {
      return `#${buildLocalizedPath(getActiveLanguage(), location)}`;
    },
    destroy() {
      if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        window.removeEventListener("hashchange", handleExternalUrlChange);
        window.removeEventListener("popstate", handleExternalUrlChange);
      }
      if (i18nInstance && typeof i18nInstance.off === "function") {
        i18nInstance.off("languageChanged", handleI18nLanguageChanged);
      }
      listeners.clear();
      blocker = null;
    },
  };

  return history;
}

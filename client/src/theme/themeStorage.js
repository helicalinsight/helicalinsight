import { THEME_CONFIG_SCHEMA_VERSION, createDefaultThemeConfig, normalizeThemeConfig } from "./themeConfig";

/**
 * LocalStorage theme adapter (current phase).
 *
 * The only module that reads or writes theme data in the browser. It
 * implements the adapter half of the repository contract in
 * themeRepository.js:
 *
 *   getSnapshot()          -> config (synchronous, for the pre-render bootstrap)
 *   load()                 -> Promise<config>
 *   save(config)           -> Promise<config>
 *   subscribe(listener)    -> unsubscribe   (cross-tab "storage" events)
 *
 * IMPORTANT: localStorage belongs to one browser profile. Themes, defaults
 * and assignments saved here are NOT shared with other users, browsers or
 * devices, and organization-admin assignments are only honoured in the
 * browser where they were made. Central enforcement needs a backend adapter.
 */

export const THEME_STORAGE_KEY = "hiThemeSettings";
/** Last signed-in identity of this browser, used only to avoid a flash before the session loads. */
export const THEME_SESSION_KEY = "hiThemeSession";

const defaultGetStorage = () => {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  } catch (e) {
    // Access to localStorage can throw (privacy mode, sandboxed iframes).
  }
  return null;
};

export function parseStoredThemeConfig(text) {
  if (!text) return normalizeThemeConfig(null);
  try {
    return normalizeThemeConfig(JSON.parse(text));
  } catch (e) {
    console.warn("error parsing theme settings", e);
    return { config: createDefaultThemeConfig(), status: "reset" };
  }
}

export function createLocalStorageThemeAdapter({ key = THEME_STORAGE_KEY, getStorage = defaultGetStorage } = {}) {
  let unsupported = false;

  const read = () => {
    const storage = getStorage();
    if (!storage) return createDefaultThemeConfig();
    let text = null;
    try {
      text = storage.getItem(key);
    } catch (e) {
      text = null;
    }
    const { config, status } = parseStoredThemeConfig(text);
    // A newer schema (written by a newer client) is never overwritten.
    unsupported = status === "unsupported";
    return config;
  };

  const write = (config) => {
    if (unsupported) throw new Error("THEME_CONFIG_NEWER_VERSION");
    const { config: valid } = normalizeThemeConfig({ ...config, schemaVersion: THEME_CONFIG_SCHEMA_VERSION });
    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(key, JSON.stringify(valid));
      } catch (e) {
        console.warn("error saving theme settings", e);
        throw new Error("THEME_STORAGE_UNAVAILABLE");
      }
    }
    return valid;
  };

  return {
    kind: "localStorage",
    /** Theme data is only visible in this browser. */
    shared: false,
    getSnapshot: read,
    load: () => Promise.resolve(read()),
    save: (config) => {
      try {
        return Promise.resolve(write(config));
      } catch (e) {
        return Promise.reject(e);
      }
    },
    subscribe(listener) {
      if (typeof window === "undefined" || typeof window.addEventListener !== "function") return () => {};
      const onStorage = (event) => {
        if (event.key !== null && event.key !== key) return;
        listener(read());
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
  };
}

/* ------------------------------------------------------------------ *
 * Session identity cache. Holds only { organizationId, userId } of the
 * last signed-in user so the bootstrap can resolve their theme before the
 * session request returns. Cleared on sign-out.
 * ------------------------------------------------------------------ */

export function readSessionIdentity(getStorage = defaultGetStorage) {
  try {
    const raw = getStorage()?.getItem(THEME_SESSION_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed.userId !== "string" || !parsed.userId) return null;
    return {
      userId: parsed.userId,
      organizationId: typeof parsed.organizationId === "string" && parsed.organizationId ? parsed.organizationId : null,
    };
  } catch (e) {
    return null;
  }
}

export function writeSessionIdentity(identity, getStorage = defaultGetStorage) {
  try {
    const storage = getStorage();
    if (!storage) return;
    if (!identity?.userId) storage.removeItem(THEME_SESSION_KEY);
    else
      storage.setItem(
        THEME_SESSION_KEY,
        JSON.stringify({ userId: identity.userId, organizationId: identity.organizationId || null })
      );
  } catch (e) {
    // Non-critical: only affects the first paint of the next visit.
  }
}

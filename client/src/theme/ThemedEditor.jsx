import React, { useCallback, useMemo } from "react";
import * as MonacoReact from "@monaco-editor/react";
import { useThemeContext } from "./ThemeProvider";
import { buildCssVariables, isDarkTheme } from "./themeTokens";
import { requiresThemeVariables } from "./presets";
import colorRoles from "./colorRoles";

/**
 * Drop-in replacement for `@monaco-editor/react`'s Editor.
 *
 * Light theme: passes the caller's `theme` through unchanged.
 * Dark / custom themes: defines a Monaco theme from the theme's editor colors
 * and uses it. Monaco themes are global, so the definition is refreshed for
 * already-loaded instances as well as in `beforeMount` for new editors.
 */

// Resolve from the namespace so both the real module and test mocks (which may
// only provide the named `Editor`) work.
const Editor = MonacoReact.Editor || MonacoReact.default;
const loader = MonacoReact.loader;

const toMonacoColor = (value, fallback) => colorRoles.toHex(value) || fallback;

function buildMonacoTheme(theme) {
  const vars = buildCssVariables(theme);
  const dark = isDarkTheme(theme);
  const bg = toMonacoColor(vars["--hi-editor-bg"], dark ? "#1e1e1e" : "#ffffff");
  const fg = toMonacoColor(vars["--hi-editor-text"], dark ? "#d4d4d4" : "#000000");
  return {
    base: dark ? "vs-dark" : "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": bg,
      "editor.foreground": fg,
      "editorGutter.background": bg,
      "editorLineNumber.foreground": toMonacoColor(vars["--hi-text-disabled"], fg),
      "editor.lineHighlightBackground": toMonacoColor(vars["--hi-bg-subtle"], bg),
      "editorWidget.background": toMonacoColor(vars["--hi-popover-bg"], bg),
      "editorWidget.border": toMonacoColor(vars["--hi-border-color"], fg),
    },
  };
}

const themeName = (theme) => {
  const id = String(theme?.id || "custom").replace(/[^a-z0-9-]/gi, "");
  const sig = JSON.stringify([theme?.colors?.editorBg, theme?.colors?.editorText, theme?.base]);
  let hash = 0;
  for (let i = 0; i < sig.length; i += 1) hash = (hash * 31 + sig.charCodeAt(i)) | 0;
  return `hi-${id}-${Math.abs(hash)}`;
};

const defineTheme = (monaco, name, data) => {
  try {
    monaco?.editor?.defineTheme(name, data);
  } catch (e) {
    console.warn("error defining editor theme", e);
  }
};

export function useMonacoTheme(originalTheme) {
  const ctx = useThemeContext();
  const theme = ctx?.appliedSystemTheme;
  const themed = Boolean(ctx?.enabled && theme && requiresThemeVariables(theme));
  const name = themed ? themeName(theme) : originalTheme;
  const data = useMemo(() => (themed ? buildMonacoTheme(theme) : null), [themed, theme]);

  // Monaco may already be loaded by another editor; define before the prop changes.
  useMemo(() => {
    if (!data) return;
    // `loader` can be absent when tests mock @monaco-editor/react.
    const instance = loader && typeof loader.__getMonacoInstance === "function" ? loader.__getMonacoInstance() : null;
    if (instance) defineTheme(instance, name, data);
  }, [data, name]);

  const beforeMount = useCallback(
    (monaco) => {
      if (data) defineTheme(monaco, name, data);
    },
    [data, name]
  );
  return { theme: name, beforeMount };
}

export function ThemedEditor({ theme, beforeMount, ...props }) {
  const monacoTheme = useMonacoTheme(theme);
  const { beforeMount: defineBeforeMount } = monacoTheme;
  const handleBeforeMount = useCallback(
    (monaco) => {
      defineBeforeMount(monaco);
      if (typeof beforeMount === "function") beforeMount(monaco);
    },
    [defineBeforeMount, beforeMount]
  );
  return <Editor {...props} theme={monacoTheme.theme} beforeMount={handleBeforeMount} />;
}

export { ThemedEditor as Editor };
export default ThemedEditor;

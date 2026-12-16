import React, { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("@chartshq/react-muze/components", () => {
  const Stub = () => null;
  return { __esModule: true, default: Object.assign(Stub, { Operators: { html: (s) => String(s) } }), Canvas: Stub, Layer: Stub };
});

const originalFetch = global.fetch;
global.fetch = jest.fn(() => new Promise(() => {}));
afterAll(() => {
  global.fetch = originalFetch;
});

import { MemoryRouter, Route } from "react-router-dom";
import { Provider } from "react-redux";
import { createStore } from "redux";
import ChartThemeEditor from "../../components/hi-admin/components/hi-theme-management/ChartThemeEditor";
import ColorField from "../../components/hi-admin/components/hi-theme-management/ColorField";
import HIAppearance, { parseAppearancePath } from "../../components/hi-admin/components/hi-theme-management/hi-appearance";
import { harmonizePalette, nextHarmoniousColor } from "../../components/hi-admin/components/hi-theme-management/dataPalette";
import { BUILT_IN_CHART_THEMES, DEFAULT_CHART_THEME } from "../../theme/chartThemes";
import { DARK_THEME, LIGHT_THEME } from "../../theme/presets";
import { FOLLOW_BRANDING, THEME_TYPES, createDefaultThemeConfig } from "../../theme/themeConfig";
import { useThemeContext } from "../../theme/ThemeProvider";
import { fetchOrganizationData, fetchUsersData } from "../../components/hi-admin/components/hi-userManagement/helperMethods";

jest.mock("../../theme/ThemeProvider", () => ({
  useThemeContext: jest.fn(),
}));

jest.mock("../../components/hi-admin/components/hi-userManagement/helperMethods", () => ({
  fetchOrganizationData: jest.fn(),
  fetchUsersData: jest.fn(),
}));

const StatefulChartEditor = ({ initialDraft, systemTheme = LIGHT_THEME, onSave = jest.fn() }) => {
  const [draft, setDraft] = useState(initialDraft);
  return (
    <ChartThemeEditor
      draft={draft}
      onChange={setDraft}
      onSave={() => onSave(draft)}
      onCancel={jest.fn()}
      livePreview={false}
      onLivePreviewChange={jest.fn()}
      systemTheme={systemTheme}
    />
  );
};

const createMockStore = (adminState = {}) =>
  createStore(() => ({
    admin: {
      orgData: [],
      userData: [],
      ...adminState,
    },
  }));

const createMockThemeContext = (overrides = {}) => {
  const config = createDefaultThemeConfig();
  return {
    enabled: true,
    config,
    identity: { isAdmin: true, isSuperAdmin: true, userId: "hiadmin", organizationId: null },
    effective: {
      system: { theme: LIGHT_THEME, themeId: LIGHT_THEME.id, source: "global" },
      chart: { theme: DEFAULT_CHART_THEME, themeId: DEFAULT_CHART_THEME.id, followsBranding: true, source: "global" },
    },
    systemThemes: [LIGHT_THEME, DARK_THEME],
    chartThemes: BUILT_IN_CHART_THEMES,
    appliedSystemTheme: LIGHT_THEME,
    appliedChartTheme: DEFAULT_CHART_THEME,
    permissions: {
      manageThemes: true,
      manageGlobal: true,
      manageOrganization: () => true,
      assignUsers: () => true,
      editTheme: (theme) => !theme.builtIn,
    },
    saveTheme: jest.fn(() => Promise.resolve()),
    deleteTheme: jest.fn(() => Promise.resolve()),
    setGlobalDefault: jest.fn(() => Promise.resolve()),
    setOrganizationDefault: jest.fn(() => Promise.resolve()),
    setReportPaletteOverride: jest.fn(() => Promise.resolve()),
    setPersonalTheme: jest.fn(() => Promise.resolve()),
    assignUserTheme: jest.fn(() => Promise.resolve()),
    clearUserPreference: jest.fn(() => Promise.resolve()),
    resetThemes: jest.fn(() => Promise.resolve()),
    importThemes: jest.fn(() => Promise.resolve({ imported: 0, errors: [] })),
    exportThemes: jest.fn(() => "{}"),
    startPreview: jest.fn(),
    stopPreview: jest.fn(),
    ...overrides,
  };
};

describe("ChartThemeEditor & Data Section UX improvements", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("keeps Chart colors collapsed by default and shows resolved Auto colors with individual and Reset All", () => {
    const initialDraft = {
      ...DEFAULT_CHART_THEME,
      id: "chart-test-auto",
      name: "Auto Test",
      colors: {},
    };
    render(<StatefulChartEditor initialDraft={initialDraft} systemTheme={LIGHT_THEME} />);

    // Chart colors panel is collapsed by default for progressive disclosure
    expect(screen.queryByTestId("hi-theme-swatch-hi-chart-background")).not.toBeInTheDocument();

    // Expand Chart colors
    fireEvent.click(screen.getByText("Chart colors"));

    const bgSwatch = screen.getByTestId("hi-theme-swatch-hi-chart-background");
    expect(bgSwatch).toHaveStyle({ background: "#ffffff" });
    expect(bgSwatch).not.toHaveClass("hi-theme-color-swatch-empty");
    expect(screen.getByTestId("hi-theme-auto-hi-chart-background")).toHaveTextContent("Auto");
    expect(screen.queryByTestId("hi-chart-reset-all-colors")).not.toBeInTheDocument();

    const bgInput = document.getElementById("hi-chart-background");
    const gridInput = document.getElementById("hi-chart-gridLine");
    fireEvent.change(bgInput, { target: { value: "#f5f7fa" } });
    fireEvent.change(gridInput, { target: { value: "#d0d7de" } });

    expect(screen.queryByTestId("hi-theme-auto-hi-chart-background")).not.toBeInTheDocument();
    expect(screen.getByTestId("hi-theme-clear-hi-chart-background")).toBeInTheDocument();
    expect(screen.getByTestId("hi-chart-reset-all-colors")).toBeInTheDocument();

    // Individual reset
    fireEvent.click(screen.getByTestId("hi-theme-clear-hi-chart-background"));
    expect(screen.getByTestId("hi-theme-auto-hi-chart-background")).toBeInTheDocument();

    // Reset all
    fireEvent.click(screen.getByTestId("hi-chart-reset-all-colors"));
    expect(screen.getByTestId("hi-theme-auto-hi-chart-gridLine")).toBeInTheDocument();
    expect(screen.queryByTestId("hi-chart-reset-all-colors")).not.toBeInTheDocument();
  });

  test("renders horizontal interactive swatches with meaningful labels and smart harmonious color generation", () => {
    const initialDraft = {
      ...DEFAULT_CHART_THEME,
      id: "chart-test-custom",
      name: "Custom Swatches",
      palette: {
        source: "custom",
        name: null,
        colors: ["#ff6b6b", "#4ecdc4", "#45b7d1", "#96ceb4"],
        gradient: DEFAULT_CHART_THEME.palette.gradient,
      },
    };
    render(<StatefulChartEditor initialDraft={initialDraft} systemTheme={LIGHT_THEME} />);

    expect(screen.getByTestId("hi-chart-swatch-chip-0")).toHaveTextContent("Primary");
    expect(screen.getByTestId("hi-chart-swatch-chip-1")).toHaveTextContent("Secondary");
    expect(screen.getByTestId("hi-chart-swatch-chip-2")).toHaveTextContent("Tertiary");
    expect(screen.getByTestId("hi-chart-swatch-chip-3")).toHaveTextContent("Series 4");

    fireEvent.click(screen.getByTestId("hi-chart-swatch-btn-1"));
    fireEvent.change(screen.getByTestId("hi-chart-swatch-hex-1"), { target: { value: "#112233" } });
    expect(screen.getByTestId("hi-chart-swatch-chip-1")).toHaveTextContent("#112233");

    fireEvent.click(screen.getByTestId("hi-chart-swatch-btn-0"));
    fireEvent.change(screen.getByTestId("hi-chart-swatch-hex-0"), { target: { value: "#2563eb" } });
    expect(screen.getByTestId("hi-chart-swatch-chip-0")).toHaveTextContent("#2563EB");
    expect(screen.getByTestId("hi-chart-swatch-chip-1")).toHaveTextContent("#112233");
    expect(screen.getByTestId("hi-chart-swatch-chip-2")).not.toHaveTextContent("#45B7D1");

    const lastBeforeAdd = screen.getByTestId("hi-chart-swatch-chip-3").textContent;
    fireEvent.click(screen.getByTestId("hi-chart-add-color"));
    expect(screen.getByTestId("hi-chart-swatch-chip-4").textContent).not.toBe(lastBeforeAdd);

    fireEvent.click(screen.getByTestId("hi-chart-remove-color-4"));
    expect(screen.queryByTestId("hi-chart-swatch-chip-4")).not.toBeInTheDocument();
  });

  test("preserves backward compatibility for named, default, and gradient themes and supports preview series clicks", () => {
    const onSave = jest.fn();
    const namedDraft = {
      ...DEFAULT_CHART_THEME,
      id: "chart-test-named",
      name: "Named Theme",
      palette: {
        source: "named",
        name: "Earth Tones",
        colors: [],
        gradient: DEFAULT_CHART_THEME.palette.gradient,
      },
    };
    render(<StatefulChartEditor initialDraft={namedDraft} systemTheme={DARK_THEME} onSave={onSave} />);

    expect(screen.getByTestId("hi-chart-palette-select")).toBeInTheDocument();
    expect(screen.getByTestId("hi-chart-swatch-strip")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("hi-chart-theme-save"));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        palette: expect.objectContaining({ source: "named", name: "Earth Tones" }),
      })
    );

    fireEvent.click(screen.getByTestId("hi-chart-preview-bar-2"));
    expect(screen.getByTestId("hi-chart-swatch-chip-2")).toHaveClass("hi-chart-swatch-chip-active");

    fireEvent.click(screen.getByText("Gradient"));
    expect(document.getElementById("hi-chart-gradient-from")).toBeInTheDocument();
    expect(document.getElementById("hi-chart-gradient-to")).toBeInTheDocument();
  });

  test("parses Data Advanced sub-tabs from URL and renders Data-only safe reset without calling global resetThemes", async () => {
    expect(parseAppearancePath("/data/advanced/defaults")).toEqual({
      section: "data",
      advanced: true,
      advancedTab: "defaults",
    });
    expect(parseAppearancePath("/data/advanced/assignments")).toEqual({
      section: "data",
      advanced: true,
      advancedTab: "assignments",
    });

    const mockCtx = createMockThemeContext({
      config: {
        ...createDefaultThemeConfig(),
        globalDefaults: {
          ...createDefaultThemeConfig().globalDefaults,
          followBrandingTheme: false,
          overrideReportPalettes: true,
        },
      },
    });
    useThemeContext.mockReturnValue(mockCtx);
    const store = createMockStore({
      orgData: [{ name: "Acme" }],
      userData: [{ name: "alice", orgName: "Acme", email: "alice@acme.com" }],
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/admin/appearance/data/advanced/defaults"]}>
          <Route path="/admin/appearance">
            <HIAppearance />
          </Route>
        </MemoryRouter>
      </Provider>
    );

    // Mode tiles present in top-level Data picker
    expect(screen.getByTestId("hi-follow-branding")).toBeInTheDocument();
    expect(screen.getByTestId("hi-data-mode-custom")).toBeInTheDocument();

    // Advanced sub-tabs present (Organization Defaults, User Assignments — no Theme Library)
    expect(screen.queryByTestId("hi-data-advanced-tab-library")).not.toBeInTheDocument();
    expect(screen.queryByTestId("hi-chart-theme-library")).not.toBeInTheDocument();
    expect(screen.queryByTestId("hi-chart-theme-create")).not.toBeInTheDocument();
    expect(screen.getByTestId("hi-data-advanced-tab-defaults")).toBeInTheDocument();
    expect(screen.getByTestId("hi-data-advanced-tab-assignments")).toBeInTheDocument();

    // Safe Data-only reset resets Data default + report palette override, NEVER global resetThemes
    fireEvent.click(screen.getByTestId("hi-theme-reset"));
    fireEvent.click(screen.getByText("OK"));
    await waitFor(() => {
      expect(mockCtx.setGlobalDefault).toHaveBeenCalledWith(THEME_TYPES.CHART, FOLLOW_BRANDING);
      expect(mockCtx.setReportPaletteOverride).toHaveBeenCalledWith(false);
    });
    expect(mockCtx.resetThemes).not.toHaveBeenCalled();
  });

  test("auto-loads organizations and users on mount and disables user search before load", () => {
    fetchOrganizationData.mockClear();
    fetchUsersData.mockClear();

    const mockCtx = createMockThemeContext();
    useThemeContext.mockReturnValue(mockCtx);
    const emptyStore = createMockStore({ orgData: [], userData: [] });

    const { unmount } = render(
      <Provider store={emptyStore}>
        <MemoryRouter initialEntries={["/admin/appearance/data/advanced/defaults"]}>
          <Route path="/admin/appearance">
            <HIAppearance />
          </Route>
        </MemoryRouter>
      </Provider>
    );

    expect(fetchOrganizationData).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId(`hi-theme-global-default-${THEME_TYPES.CHART}`)).not.toBeInTheDocument();
    unmount();

    render(
      <Provider store={emptyStore}>
        <MemoryRouter initialEntries={["/admin/appearance/data/advanced/assignments"]}>
          <Route path="/admin/appearance">
            <HIAppearance />
          </Route>
        </MemoryRouter>
      </Provider>
    );

    expect(fetchUsersData).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("hi-theme-user-search")).toBeDisabled();
  });

  test("dataPalette helpers harmonize colors and generate distinct next colors", () => {
    const harmonized = harmonizePalette(["#ff0000", "#00ff00", "#0000ff"], "#2563eb", {
      dark: false,
      manualIndices: new Set([1]),
    });
    expect(harmonized.length).toBe(3);
    expect(harmonized[0].toLowerCase()).toBe("#2563eb");
    expect(harmonized[1]).toBe("#00ff00");
    expect(harmonized[2].toLowerCase()).not.toBe("#0000ff");

    const next = nextHarmoniousColor(["#2563eb", "#ebad25"], false);
    expect(next.toLowerCase()).not.toBe("#ebad25");
    expect(next.toLowerCase()).not.toBe("#2563eb");
  });

  test("ColorField without resolvedValue keeps existing behavior unchanged for Branding", () => {
    render(
      <ColorField
        id="branding-test"
        label="Primary Color"
        value={null}
        allowEmpty
        emptyLabel="Automatic"
        onChange={jest.fn()}
      />
    );
    expect(screen.getByTestId("hi-theme-swatch-branding-test")).toHaveClass("hi-theme-color-swatch-empty");
    expect(screen.queryByTestId("hi-theme-auto-branding-test")).not.toBeInTheDocument();
  });
});

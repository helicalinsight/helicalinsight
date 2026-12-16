import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { createStore } from "redux";
import { MemoryRouter, Route } from "react-router-dom";
import i18n from "../../i18n";
import settingsEn from "../../i18n/locales/en/settings.json";
import ThemeProvider from "../../theme/ThemeProvider";
import ThemeIdentitySync from "../../theme/ThemeIdentitySync";
import { CHART_THEMED_CLASS, THEMED_CLASS, applyThemes, setThemingEnabled } from "../../theme/applyTheme";
import { DARK_THEME, LIGHT_THEME } from "../../theme/presets";
import { DEFAULT_CHART_THEME } from "../../theme/chartThemes";
import { THEME_TYPES, userKey } from "../../theme/themeConfig";
import { exportThemes } from "../../theme/themeIO";
import { THEME_SESSION_KEY, THEME_STORAGE_KEY, createLocalStorageThemeAdapter } from "../../theme/themeStorage";
import { createThemeRepository, setThemeRepository } from "../../theme/themeRepository";
import { normalizeThemeIdentity } from "../../theme/themeIdentity";
import { getAvailableThemes } from "../../theme/themeResolver";
import colorRoles from "../../theme/colorRoles";
import { paletteFromColor } from "../../components/hi-admin/components/hi-theme-management/dataPalette";
import * as service from "../../theme/themeService";

// The admin screen imports chart utilities that pull in Muze, which fetches its
// wasm at import time; stub it like the other suites do (src/test/embed-test).
jest.mock("@chartshq/react-muze/components", () => {
  const Stub = () => null;
  const html = (strings, ...values) =>
    String((Array.isArray(strings) ? strings : [strings]).reduce((acc, part, i) => acc + part + (values[i] !== undefined ? values[i] : ""), ""));
  return { __esModule: true, default: Object.assign(Stub, { Operators: { html } }), Canvas: Stub, Layer: Stub };
});

// The header's language switcher loads translation files on mount; it is not
// what the header test checks, so render a placeholder in its place.
jest.mock("../../components/common/LanguageSwitcher", () => {
  const mockReact = require("react");
  return { __esModule: true, default: () => mockReact.createElement("span", { "data-testid": "language-switcher-stub" }) };
});

// Muze fetches its wasm when imported (base -> utilities -> grid-chart-utils);
// keep that request pending, as src/test/hreport-test/utils/filter-formdata.test.js
// does, and require the admin screen only after the stub is installed.
const originalFetch = global.fetch;
global.fetch = jest.fn((url) => {
  const urlStr = String(url);
  if (urlStr.includes(".wasm") || urlStr.includes("muze")) return new Promise(() => {});
  // No backend in these tests: leave any other request pending as well.
  return new Promise(() => {});
});
afterAll(() => {
  global.fetch = originalFetch;
});
const { HIAppearance } = require("../../components/hi-admin/components/hi-theme-management/hi-appearance");
const { dataThemeOptions } = require("../../components/hi-admin/components/hi-theme-management/DefaultThemePicker");
const reducers = require("../../redux").default;
const { getAntChartTheme } = require("../../components/hi-reports/hi-viz-area/ant-charts/ant-utils");
const { defaultColorPaletteSchemes } = require("../../components/hi-reports/hi-viz-area/ant-charts/constants");
const { getGlobalChartPalette, getReportPaletteOverride } = require("../../theme/chartTheme");
const { paletteBrandColors } = require("../../theme/branding");
const { getColorSelectOptions } = require("../../components/hi-reports/hi-editing-area/utils/property-utils");
const { reportPaletteThemeId } = require("../../theme/chartThemes");

const { SYSTEM, CHART } = THEME_TYPES;
const root = () => document.documentElement;
const config = () => service.getThemeServiceState().config;
const stored = () => JSON.parse(window.localStorage.getItem(THEME_STORAGE_KEY) || "null");

// Arbitrary test identities in the session's user shape.
const sessionUser = (name, organization, roles) => ({ name, organization, roles, email: `${name}@example.test` });
const SUPER_ADMIN = sessionUser("root", "", ["ROLE_ADMIN"]);
const ORG_A_ADMIN = sessionUser("anna", "OrgA", ["ROLE_ADMIN"]);
const ALICE = sessionUser("alice", "OrgA", ["ROLE_USER"]);

const signIn = (user) => act(() => service.setThemeIdentity(user ? normalizeThemeIdentity(user) : null, { persist: false }));

const resetAll = async () => {
  window.localStorage.clear();
  setThemingEnabled(true);
  service.initThemeService();
  setThemeRepository(createThemeRepository(createLocalStorageThemeAdapter()));
  service.setThemeIdentity(null, { persist: false });
  applyThemes({ systemTheme: LIGHT_THEME, chartTheme: DEFAULT_CHART_THEME });
  await i18n.changeLanguage("en");
};

/** Open an antd Select (by data-testid) and click the option with this label. */
const pick = async (testId, label) => {
  const select = screen.getByTestId(testId);
  fireEvent.mouseDown(select.querySelector(".ant-select-selector"));
  // Every Select shares one generated id in tests, so use the open dropdown.
  const option = await waitFor(() => {
    const open = Array.from(document.querySelectorAll(".ant-select-dropdown:not(.ant-select-dropdown-hidden)"));
    const match = open
      .flatMap((dropdown) => Array.from(dropdown.querySelectorAll(".ant-select-item-option")))
      .reverse()
      .find((node) => node.textContent === label);
    if (!match) throw new Error(`option ${label} not found`);
    return match;
  });
  fireEvent.click(option);
};

const confirmPopconfirm = async () => {
  const buttons = await screen.findAllByText("OK");
  fireEvent.click(buttons[buttons.length - 1]);
};

const makeStore = (initial) =>
  createStore((state = initial, action) => (action.type === "TEST_SET" ? { ...state, ...action.patch } : state));

const appState = (user, extra = {}) => ({
  app: {
    applicationSettingsData: { userData: { user } },
    isApplicationSettingsServiceCheck: true,
    logType: "",
    ...extra,
  },
  admin: { userData: [], orgData: [] },
});

const UserActions = require("../../components/hi-navbar/hi-userActions/UserActions").default;

describe("Header: theme selection is not offered there", () => {
  beforeEach(resetAll);
  afterAll(resetAll);

  test("the user actions render no System or Chart Theme selector", async () => {
    signIn(ALICE);
    const base = reducers(undefined, { type: "@@TEST_INIT" });
    const store = makeStore({
      ...base,
      app: { ...base.app, applicationSettingsData: { ...base.app.applicationSettingsData, userData: { user: ALICE } } },
    });
    const { container } = render(
      <Provider store={store}>
        <ThemeProvider>
          <MemoryRouter>
            <UserActions />
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );
    expect(container.querySelector(".user-actions")).not.toBeNull();
    // Other header controls are still rendered.
    expect(screen.getByTestId("language-switcher-stub")).toBeInTheDocument();
    expect(screen.getByTestId("hi-header-theme-mode-toggle")).toBeInTheDocument();
    expect(container.querySelector(".hi-theme-switcher")).toBeNull();
    expect(screen.queryByTestId("hi-theme-switcher")).toBeNull();
    expect(screen.queryByTestId("hi-chart-theme-switcher")).toBeNull();
    expect(screen.queryByText("Default (Light)")).toBeNull();
    expect(screen.queryByText("My chart theme")).toBeNull();

    // Switching Light / Dark mode from the header dropdown updates the active mode immediately.
    expect(root().classList.contains("hi-theme-dark")).toBe(false);
    await pick("hi-header-theme-mode-toggle", "Dark");
    await waitFor(() => expect(root().classList.contains("hi-theme-dark")).toBe(true));
    await pick("hi-header-theme-mode-toggle", "Light");
    await waitFor(() => expect(root().classList.contains("hi-theme-dark")).toBe(false));
  });

  test("the active theme still follows changes from another tab (storage event)", async () => {
    signIn(ALICE);
    render(
      <ThemeProvider>
        <div />
      </ThemeProvider>
    );
    act(() => {
      window.localStorage.setItem(
        THEME_STORAGE_KEY,
        JSON.stringify({ schemaVersion: 2, organizations: { OrgA: { organizationId: "OrgA", defaultSystemThemeId: "dark" } } })
      );
      window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY }));
    });
    await waitFor(() => expect(root().getAttribute("data-hi-theme")).toBe("dark"));
  });
});

describe("ThemeIdentitySync (login, organization switch, logout)", () => {
  beforeEach(resetAll);
  afterAll(resetAll);

  test("resolves per organization and leaves nothing behind after logout", async () => {
    signIn(SUPER_ADMIN);
    await service.setOrganizationDefault("OrgA", SYSTEM, "dark");
    await service.setOrganizationDefault("OrgB", SYSTEM, "light");
    signIn(null);

    const store = makeStore(appState(ALICE));
    render(
      <Provider store={store}>
        <ThemeProvider>
          <ThemeIdentitySync />
        </ThemeProvider>
      </Provider>
    );
    await waitFor(() => expect(root().getAttribute("data-hi-theme")).toBe("dark"));
    expect(JSON.parse(window.localStorage.getItem(THEME_SESSION_KEY))).toEqual({ userId: "alice", organizationId: "OrgA" });

    // Organization switch.
    act(() => {
      store.dispatch({ type: "TEST_SET", patch: appState(sessionUser("alice", "OrgB", ["ROLE_USER"])) });
    });
    await waitFor(() => expect(root().classList.contains(THEMED_CLASS)).toBe(false));
    expect(service.getThemeIdentity().organizationId).toBe("OrgB");

    // Logout (RESET_STORE clears the user and sets logType).
    act(() => {
      store.dispatch({ type: "TEST_SET", patch: appState({ name: "" }, { logType: "logout" }) });
    });
    await waitFor(() => expect(service.getThemeIdentity()).toBeNull());
    expect(window.localStorage.getItem(THEME_SESSION_KEY)).toBeNull();
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
  });

  test("keeps the restored identity while the session is still loading", async () => {
    window.localStorage.setItem(THEME_SESSION_KEY, JSON.stringify({ userId: "alice", organizationId: "OrgA" }));
    service.restoreSessionIdentity();
    const store = makeStore(appState(undefined, { isApplicationSettingsServiceCheck: false }));
    render(
      <Provider store={store}>
        <ThemeIdentitySync />
      </Provider>
    );
    expect(service.getThemeIdentity()).toMatchObject({ userId: "alice", organizationId: "OrgA" });
  });
});

describe("Admin -> Appearance", () => {
  beforeEach(resetAll);
  afterAll(resetAll);

  // Most tests here exercise administrator tools, which sit in Advanced settings.
  const renderAppearance = (user, { section = "data/advanced", admin = {} } = {}) => {
    signIn(user);
    const store = makeStore({ ...appState(user), admin: { userData: [], orgData: [], ...admin } });
    return render(
      <Provider store={store}>
        <ThemeProvider>
          <MemoryRouter initialEntries={[`/admin/appearance/${section}`]}>
            <Route path="/admin/appearance" component={HIAppearance} />
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );
  };

  const ADMIN_TOOLS = [
    "hi-data-advanced-tabs",
    "hi-default-theme-override-reports",
    "hi-data-advanced-tab-defaults",
    "hi-data-advanced-tab-assignments",
    "hi-theme-reset",
  ];

  test("only Branding and Data are sections; Branding has no theme library, defaults or assignments", () => {
    renderAppearance(SUPER_ADMIN, { section: "branding" });
    const tabs = Array.from(document.querySelectorAll("[data-testid^=hi-appearance-tab-]")).map((node) => node.getAttribute("data-testid"));
    expect(tabs).toEqual(["hi-appearance-tab-branding", "hi-appearance-tab-data"]);
    expect(screen.getByTestId("hi-appearance-branding")).toBeInTheDocument();
    ADMIN_TOOLS.forEach((id) => expect(screen.queryByTestId(id)).toBeNull());
    expect(screen.queryByTestId("hi-appearance-advanced-branding")).toBeNull();
    expect(screen.queryByTestId("hi-default-theme-CHART")).toBeNull();
  });

  test("Data shows just the Data Theme; its administrator tools are in Advanced settings", async () => {
    renderAppearance(SUPER_ADMIN, { section: "data" });
    const section = screen.getByTestId("hi-appearance-section-data");
    expect(within(section).getByText("Data Theme")).toBeInTheDocument();
    expect(screen.getByTestId("hi-default-theme-CHART")).toBeInTheDocument();
    ADMIN_TOOLS.forEach((id) => expect(screen.queryByTestId(id)).toBeNull());

    fireEvent.click(screen.getByTestId("hi-appearance-advanced-data"));
    for (const id of ADMIN_TOOLS) expect(await screen.findByTestId(id)).toBeInTheDocument();
  });

  // Explanations use the shared label + (?) tooltip of the settings forms.
  test("Branding settings are explained by information icons, not by permanent texts", async () => {
    renderAppearance(SUPER_ADMIN, { section: "branding" });
    const section = screen.getByTestId("hi-appearance-section-branding");
    ["light", "dark", "custom"].forEach((mode) =>
      expect(screen.getByTestId(`hi-theme-mode-${mode}`).querySelectorAll(".ui-label-info")).toHaveLength(1)
    );
    fireEvent.click(screen.getByTestId("hi-theme-mode-custom"));
    expect(screen.getByTestId("hi-custom-theme-select-helical-insight").querySelectorAll(".ui-label-info")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("hi-custom-theme-create"));
    ["name", "primary", "secondary", "tertiary", "surface"].forEach((field) =>
      expect(section.querySelector(`label[for="hi-custom-theme-${field}"] .ui-label-info`)).not.toBeNull()
    );
    expect(section.querySelector(".hi-theme-hint")).toBeNull();
    expect(screen.queryByText(settingsEn.APPEARANCE_SURFACE_HINT)).toBeNull();

    fireEvent.mouseEnter(section.querySelector('label[for="hi-custom-theme-surface"] .ui-label-info'));
    expect(await screen.findByRole("tooltip")).toHaveTextContent(settingsEn.APPEARANCE_SURFACE_HINT);
  });

  test("Data explains itself with tooltips instead of permanent explanatory texts", () => {
    renderAppearance(SUPER_ADMIN, { section: "data" });
    const section = screen.getByTestId("hi-appearance-section-data");
    expect(within(section).queryByText(settingsEn.APPEARANCE_DATA_DESCRIPTION)).toBeNull();
    expect(section.querySelector(".hi-appearance-section-title .ui-label-info")).not.toBeNull();
    expect(screen.getByTestId("hi-follow-branding").querySelector(".ui-label-info")).not.toBeNull();
    expect(screen.getByTestId("hi-data-mode-custom").querySelector(".ui-label-info")).not.toBeNull();
  });

  test("switching between Branding and Data", async () => {
    renderAppearance(SUPER_ADMIN, { section: "branding" });
    fireEvent.click(screen.getByTestId("hi-appearance-tab-data"));
    expect(await screen.findByTestId("hi-default-theme-CHART")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("hi-appearance-tab-branding"));
    expect(await screen.findByTestId("hi-appearance-branding")).toBeInTheDocument();
  });

  test.each(["interface", "branding/interface", "branding/colors", "branding/advanced"])("older link /%s opens Branding", (section) => {
    renderAppearance(SUPER_ADMIN, { section });
    expect(screen.getByTestId("hi-appearance-branding")).toBeInTheDocument();
  });

  const openAdvancedTab = (tab) => fireEvent.click(screen.getByTestId(`hi-data-advanced-tab-${tab}`));

  test("Data Advanced settings does not render Theme Library or duplicate Create Data Theme button", () => {
    renderAppearance(SUPER_ADMIN, { section: "data/advanced" });
    expect(screen.queryByTestId("hi-data-advanced-tab-library")).toBeNull();
    expect(screen.queryByTestId("hi-chart-theme-library")).toBeNull();
    expect(screen.queryByTestId("hi-chart-theme-create")).toBeNull();
    expect(screen.getByTestId("hi-data-advanced-tab-defaults")).toBeInTheDocument();
    expect(screen.getByTestId("hi-data-advanced-tab-assignments")).toBeInTheDocument();
  });

  test("Data section: Data Themes are created and defaulted independently from the top-level section", async () => {
    signIn(SUPER_ADMIN);
    await service.setGlobalDefault(CHART, "default");
    renderAppearance(SUPER_ADMIN, { section: "data" });
    fireEvent.click(screen.getByTestId("hi-data-theme-create"));
    fireEvent.change(await screen.findByTestId("hi-chart-theme-name-input"), { target: { value: "Warm" } });
    fireEvent.click(screen.getByTestId("hi-chart-theme-save-default"));
    await waitFor(() => expect(config().chartThemes).toHaveLength(1));
    const chart = config().chartThemes[0];
    await waitFor(() => expect(config().globalDefaults.chartThemeId).toBe(chart.id));
    expect(config().globalDefaults.systemThemeId).toBe("light");
    expect(config().systemThemes).toHaveLength(0);
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
  });

  test("super admin sets an organization's Data Theme from the organization list", async () => {
    renderAppearance(SUPER_ADMIN, { admin: { orgData: [{ id: 1, name: "OrgA" }, { id: 2, name: "OrgB" }] } });
    openAdvancedTab("defaults");
    await act(() => service.setGlobalDefault(CHART, reportPaletteThemeId("Paired")));
    await pick("hi-theme-org-default-CHART-OrgA", "Default");
    await waitFor(() => expect(config().organizations.OrgA.defaultChartThemeId).toBe("default"));
    expect(config().organizations.OrgB).toBeUndefined();
    expect(getGlobalChartPalette()).toEqual(defaultColorPaletteSchemes.Qualitative.Paired);
  });

  test("organization admin: own defaults and own users only", async () => {
    const users = [
      { id: 1, name: "alice", email: "a@example.test", orgName: "OrgA" },
      { id: 2, name: "bob", email: "b@example.test", orgName: "OrgB" },
    ];
    renderAppearance(ORG_A_ADMIN, { admin: { userData: users } });
    expect(screen.queryByTestId("hi-data-advanced-tab-defaults")).toBeNull();
    openAdvancedTab("assignments");
    const panel = await screen.findByTestId("hi-theme-assignments-CHART");
    expect(within(panel).queryByText("bob")).toBeNull();

    await pick("hi-theme-assign-CHART-alice", "Default");
    await waitFor(() => expect(config().assignments).toHaveLength(1));
    expect(config().assignments[0]).toMatchObject({ organizationId: "OrgA", userId: "alice", themeId: "default", scope: "USER" });
    await pick("hi-theme-assign-CHART-alice", "Not assigned");
    await waitFor(() => expect(config().assignments).toHaveLength(0));
  });

  test("organization admin Data reset only resets their Data Theme and preserves Branding", async () => {
    signIn(SUPER_ADMIN);
    await service.setGlobalDefault(SYSTEM, "dark");
    await service.setOrganizationDefault("OrgB", SYSTEM, "light");
    renderAppearance(ORG_A_ADMIN);
    await act(() => service.setOrganizationDefault("OrgA", SYSTEM, "light"));
    await act(() => service.setOrganizationDefault("OrgA", CHART, "default"));
    fireEvent.click(screen.getByTestId("hi-theme-reset"));
    await confirmPopconfirm();
    await waitFor(() => expect(config().organizations.OrgA.followBrandingTheme).toBe(true));
    expect(config().organizations.OrgA.defaultSystemThemeId).toBe("light");
    expect(config().organizations.OrgB.defaultSystemThemeId).toBe("light");
    expect(config().globalDefaults.systemThemeId).toBe("dark");
  });

  test("Data: selecting a custom Data Theme in top-level picker leaves UI theme alone", async () => {
    signIn(SUPER_ADMIN);
    await service.saveTheme(CHART, { id: "c-warm", name: "Warm", type: "chart", colors: { background: "#202020" }, palette: { source: "custom", colors: ["#aa0000", "#00aa00"] } });
    renderAppearance(SUPER_ADMIN, { section: "data/advanced" });
    expect(screen.getAllByTestId("hi-chart-theme-preview").length).toBeGreaterThan(0);

    // Selecting the active Data Theme happens exclusively in the top-level Choose Data Theme section.
    fireEvent.click(screen.getByTestId("hi-data-mode-custom"));
    const select = await screen.findByTestId("hi-data-theme-select");
    fireEvent.mouseDown(select.querySelector(".ant-select-selector"));
    fireEvent.change(select.querySelector("input"), { target: { value: "Warm" } });
    fireEvent.click(
      await waitFor(() => {
        const match = Array.from(document.querySelectorAll(".ant-select-item-option")).find((node) => node.textContent === "Warm");
        if (!match) throw new Error("Warm option not found");
        return match;
      })
    );
    await waitFor(() => expect(stored().globalDefaults.chartThemeId).toBe("c-warm"));
    await waitFor(() => expect(root().classList.contains(CHART_THEMED_CLASS)).toBe(true));
    expect(root().style.getPropertyValue("--hi-chart-background")).toBe("#202020");
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
    expect(stored().globalDefaults.systemThemeId).toBe("light");
  });

  test("an earlier personal choice of the administrator is reported and can be cleared", async () => {
    signIn(SUPER_ADMIN);
    await service.setPersonalTheme(SYSTEM, "dark");
    renderAppearance(SUPER_ADMIN, { section: "branding" });
    expect(screen.getByTestId("hi-appearance-override-SYSTEM")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("hi-appearance-use-default-SYSTEM"));
    await waitFor(() => expect(screen.queryByTestId("hi-appearance-override-SYSTEM")).toBeNull());
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
  });

  test("an organization admin clears a user's earlier personal choice", async () => {
    signIn(ALICE);
    await service.setPersonalTheme(CHART, reportPaletteThemeId("Paired"));
    renderAppearance(ORG_A_ADMIN, { admin: { userData: [{ id: 1, name: "alice", email: "a@example.test", orgName: "OrgA" }] } });
    openAdvancedTab("assignments");
    expect((await screen.findByTestId("hi-theme-effective-CHART-alice")).textContent).toContain("User's choice");
    fireEvent.click(screen.getByTestId("hi-theme-clear-choice-CHART-alice"));
    await waitFor(() => expect(stored().users[userKey("OrgA", "alice")].personalChartThemeId).toBeNull());
    await waitFor(() => expect(screen.getByTestId("hi-theme-effective-CHART-alice").textContent).toContain("Application default"));
  });

  test("renders in Arabic", async () => {
    await i18n.changeLanguage("ar");
    renderAppearance(SUPER_ADMIN, { section: "branding" });
    expect(screen.getByTestId("hi-appearance-tab-branding").textContent).not.toBe("Branding");
    expect(screen.getByTestId("hi-theme-mode-dark").textContent).toContain("داكن");
  });
});

describe("Appearance: Branding", () => {
  beforeEach(resetAll);
  afterAll(resetAll);

  const ORG_B_ADMIN = sessionUser("bea", "OrgB", ["ROLE_ADMIN"]);
  const renderBranding = (user) => {
    signIn(user);
    return render(
      <Provider store={makeStore(appState(user))}>
        <ThemeProvider>
          <MemoryRouter initialEntries={["/admin/appearance/branding"]}>
            <Route path="/admin/appearance" component={HIAppearance} />
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );
  };
  const TOKENS = ["primary", "secondary", "tertiary"];
  const click = (id) => fireEvent.click(screen.getByTestId(id));
  const input = (token) => document.getElementById(`hi-custom-theme-${token}`);
  const shown = () => Object.fromEntries(TOKENS.map((token) => [token, input(token).value]));
  const colorsIn = (node) => Object.fromEntries(TOKENS.map((token) => [token, node.style.getPropertyValue(`--hi-${token}-color`)]));
  const applied = () => colorsIn(root());
  const typeColor = (token, value) => fireEvent.change(input(token), { target: { value } });
  const typeName = (value) => fireEvent.change(document.getElementById("hi-custom-theme-name"), { target: { value } });
  const themeOf = (user) => service.getEffectiveThemes({ config: config(), identity: normalizeThemeIdentity(user) }).system.theme;
  const byName = (name) => config().systemThemes.find((theme) => theme.name === name);
  const pressed = (id) => screen.getByTestId(id).getAttribute("aria-pressed");
  const selectPalette = async (name) => {
    const select = screen.getByTestId("hi-custom-theme-palette");
    // The list is virtual: search so that the option is rendered.
    fireEvent.mouseDown(select.querySelector(".ant-select-selector"));
    fireEvent.change(select.querySelector("input"), { target: { value: name } });
    const option = await waitFor(() => {
      const match = Array.from(document.querySelectorAll(".ant-select-item-option")).find(
        (node) => node.textContent === name.charAt(0).toUpperCase() + name.slice(1)
      );
      if (!match) throw new Error(`palette ${name} not found`);
      return match;
    });
    fireEvent.click(option);
  };
  /** Opens the editor, fills it in and saves. */
  const createTheme = async (name, primary, button = "hi-custom-theme-save-apply") => {
    click("hi-theme-mode-custom");
    click("hi-custom-theme-create");
    typeName(name);
    typeColor("primary", primary);
    click(button);
    await waitFor(() => expect(byName(name)).toBeTruthy());
    await waitFor(() => expect(screen.queryByTestId("hi-custom-theme-editor")).toBeNull());
    return byName(name);
  };

  test("Light, Dark and Custom; palettes are only inside the custom theme editor", () => {
    renderBranding(SUPER_ADMIN);
    expect(Array.from(document.querySelectorAll("[data-testid^=hi-theme-mode-]")).map((n) => n.getAttribute("data-testid"))).toEqual([
      "hi-theme-mode-light",
      "hi-theme-mode-dark",
      "hi-theme-mode-custom",
    ]);
    expect(pressed("hi-theme-mode-light")).toBe("true");
    expect(screen.getByTestId("hi-appearance-branding").querySelectorAll(".ant-select")).toHaveLength(0);

    click("hi-theme-mode-custom");
    // The library always holds the original look; it is not editable.
    const original = screen.getByTestId("hi-custom-theme-helical-insight");
    expect(within(original).getByText("Helical Insight Theme")).toBeInTheDocument();
    expect(screen.queryByTestId("hi-custom-theme-edit-helical-insight")).toBeNull();
    expect(screen.queryByTestId("hi-custom-theme-delete-helical-insight")).toBeNull();
    click("hi-custom-theme-create");
    const editor = screen.getByTestId("hi-custom-theme-editor");
    expect(editor.querySelectorAll(".ant-select")).toHaveLength(1);
    expect(Array.from(editor.querySelectorAll(".hi-theme-color-field label")).map((n) => n.textContent)).toEqual([
      "Primary Color",
      "Secondary Color",
      "Tertiary Color",
      "Surface Color",
    ]);
    // Opening Custom changes nothing yet.
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
    expect(config().systemThemes).toHaveLength(0);
  });

  test("Dark and Light apply the standard looks; the Data Theme follows", async () => {
    renderBranding(SUPER_ADMIN);
    click("hi-theme-mode-dark");
    await waitFor(() => expect(root().getAttribute("data-hi-theme")).toBe("dark"));
    expect(root().style.getPropertyValue("--hi-bg-surface")).toBe(DARK_THEME.colors.surfaceBg);
    expect(pressed("hi-theme-mode-dark")).toBe("true");
    expect(root().getAttribute("data-hi-chart-theme")).toBe("dark");
    click("hi-theme-mode-light");
    await waitFor(() => expect(root().classList.contains(THEMED_CLASS)).toBe(false));
    expect(stored().globalDefaults.systemThemeId).toBe("light");
  });

  test("the palette dropdown uses the HReports options: every palette, same groups", () => {
    const groups = getColorSelectOptions({ data: defaultColorPaletteSchemes });
    expect(groups.map((group) => [group.label, group.options.map((option) => option.value)])).toEqual(
      Object.entries(defaultColorPaletteSchemes).map(([group, palettes]) => [group, Object.keys(palettes)])
    );
  });

  test("create: palette fills in the colors, each can be changed, the preview follows, saving applies", async () => {
    const before = JSON.stringify(defaultColorPaletteSchemes);
    renderBranding(SUPER_ADMIN);
    click("hi-theme-mode-custom");
    click("hi-custom-theme-create");
    const preview = () => colorsIn(screen.getByTestId("hi-theme-preview"));
    for (const name of ["Vivid", "Desert"]) {
      await selectPalette(name);
      expect(shown()).toEqual(paletteBrandColors(name, "light"));
      expect(preview()).toEqual(paletteBrandColors(name, "light"));
    }
    let expected = paletteBrandColors("Desert", "light");
    TOKENS.forEach((token, index) => {
      const color = ["#aa0055", "#5500aa", "#0055aa"][index];
      expected = { ...expected, [token]: color };
      typeColor(token, color);
      expect(shown()).toEqual(expected);
      expect(preview()).toEqual(expected);
    });
    // Only previewed so far; a name is required.
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
    expect(screen.getByTestId("hi-custom-theme-save")).toBeDisabled();
    typeName("  My Corporate Theme ");
    click("hi-custom-theme-save-apply");
    await waitFor(() => expect(applied()).toEqual(expected));
    expect(config().systemThemes).toHaveLength(1);
    expect(byName("My Corporate Theme")).toMatchObject({ paletteId: "Desert", base: "light", ownerOrganizationId: null });
    expect(stored().globalDefaults.systemThemeId).toBe(byName("My Corporate Theme").id);
    // Charts follow with more than the three brand colors; the HReports palettes are untouched.
    expect(getGlobalChartPalette().slice(0, 3)).toEqual(Object.values(expected));
    expect(getGlobalChartPalette().length).toBeGreaterThanOrEqual(8);
    expect(JSON.stringify(defaultColorPaletteSchemes)).toBe(before);
  });

  test("picking the same palette again restores its colors", async () => {
    renderBranding(SUPER_ADMIN);
    click("hi-theme-mode-custom");
    click("hi-custom-theme-create");
    await selectPalette("Vivid");
    typeColor("primary", "#aa0055");
    expect(shown().primary).toBe("#aa0055");
    await selectPalette("Vivid");
    expect(shown()).toEqual(paletteBrandColors("Vivid", "light"));
  });

  test("a color is used when completely typed, short forms on Enter, nonsense is undone", () => {
    renderBranding(SUPER_ADMIN);
    click("hi-theme-mode-custom");
    click("hi-custom-theme-create");
    const preview = () => colorsIn(screen.getByTestId("hi-theme-preview")).primary;
    for (const text of ["#f", "#ff", "#ff0", "#ff00", "#ff006"]) {
      typeColor("primary", text);
      expect(input("primary").value).toBe(text);
      expect(preview()).toBe(LIGHT_THEME.colors.primary);
    }
    typeColor("primary", "#ff0066");
    expect(preview()).toBe("#ff0066");
    typeColor("primary", "#0a0");
    fireEvent.keyDown(input("primary"), { key: "Enter", keyCode: 13 });
    expect(preview()).toBe("#00aa00");
    typeColor("primary", "nonsense");
    fireEvent.blur(input("primary"));
    expect(input("primary").value).toBe("#00aa00");
  });

  test("custom theme creation requires no mode selection and automatically supports both Light and Dark modes", async () => {
    signIn(SUPER_ADMIN);
    const base = reducers(undefined, { type: "@@TEST_INIT" });
    const store = makeStore({
      ...base,
      app: { ...base.app, applicationSettingsData: { ...base.app.applicationSettingsData, userData: { user: SUPER_ADMIN } } },
    });
    render(
      <Provider store={store}>
        <ThemeProvider>
          <MemoryRouter initialEntries={["/admin/appearance/branding"]}>
            <UserActions />
            <Route path="/admin/appearance" component={HIAppearance} />
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );

    click("hi-theme-mode-custom");
    click("hi-custom-theme-create");
    // No mode selection in the custom theme creation form
    expect(screen.queryByTestId("hi-custom-theme-mode")).toBeNull();

    typeName("Unified Brand");
    typeColor("primary", "#aa0055");
    typeColor("secondary", "#226688");

    // Users can preview both Light and Dark variations inside the editor
    fireEvent.click(within(screen.getByTestId("hi-custom-theme-preview-mode")).getByText("Dark"));
    expect(screen.getByTestId("hi-theme-preview").style.getPropertyValue("--hi-bg-surface")).toBe(DARK_THEME.colors.surfaceBg);
    fireEvent.click(within(screen.getByTestId("hi-custom-theme-preview-mode")).getByText("Light"));
    expect(screen.getByTestId("hi-theme-preview").style.getPropertyValue("--hi-bg-surface")).toBe(LIGHT_THEME.colors.surfaceBg);

    click("hi-custom-theme-save-apply");
    await waitFor(() => expect(applied().primary).toBe("#aa0055"));
    expect(root().classList.contains("hi-theme-dark")).toBe(false);

    // Header dropdown switches the custom theme to Dark mode while keeping primary & secondary brand colors
    await pick("hi-header-theme-mode-toggle", "Dark");
    await waitFor(() => expect(root().classList.contains("hi-theme-dark")).toBe(true));
    expect(applied().primary).toBe("#aa0055");
    expect(applied().secondary).toBe("#226688");
    expect(root().style.getPropertyValue("--hi-bg-surface")).toBe(DARK_THEME.colors.surfaceBg);

    // Switch back to Light mode
    await pick("hi-header-theme-mode-toggle", "Light");
    await waitFor(() => expect(root().classList.contains("hi-theme-dark")).toBe(false));
    expect(applied().primary).toBe("#aa0055");
    expect(applied().secondary).toBe("#226688");
    window.localStorage.removeItem("hi-theme-color-mode");
  });

  test("saved themes are listed, selected, edited, cancelled and deleted; Light and Dark cannot be deleted", async () => {
    renderBranding(SUPER_ADMIN);
    const one = await createTheme("One", "#aa0055");
    const two = await createTheme("Two", "#5500aa", "hi-custom-theme-save");
    expect(applied().primary).toBe("#aa0055");
    expect(pressed(`hi-custom-theme-select-${one.id}`)).toBe("true");
    click(`hi-custom-theme-select-${two.id}`);
    await waitFor(() => expect(applied().primary).toBe("#5500aa"));

    // Cancel keeps the stored theme.
    click(`hi-custom-theme-edit-${two.id}`);
    expect(document.getElementById("hi-custom-theme-name").value).toBe("Two");
    typeColor("primary", "#112233");
    click("hi-custom-theme-cancel");
    expect(byName("Two").colors.primary).toBe("#5500aa");

    // Saving the theme in use changes the application at once.
    click(`hi-custom-theme-edit-${two.id}`);
    expect(screen.queryByTestId("hi-custom-theme-save-apply")).toBeNull();
    typeName("Two renamed");
    typeColor("primary", "#008844");
    click("hi-custom-theme-save");
    await waitFor(() => expect(applied().primary).toBe("#008844"));
    expect(config().systemThemes.map((theme) => theme.name)).toEqual(["One", "Two renamed"]);

    // Deleting the theme in use returns to the default.
    click(`hi-custom-theme-delete-${two.id}`);
    await confirmPopconfirm();
    await waitFor(() => expect(config().systemThemes.map((theme) => theme.id)).toEqual([one.id]));
    await waitFor(() => expect(root().classList.contains(THEMED_CLASS)).toBe(false));
    expect(screen.queryByTestId("hi-custom-theme-delete-light")).toBeNull();
    await expect(service.deleteTheme(SYSTEM, "dark")).rejects.toThrow();
  });

  test("organizations have their own default and do not see each other's themes", async () => {
    for (const [admin, name, color] of [[SUPER_ADMIN, "All", "#008844"], [ORG_A_ADMIN, "A", "#aa0055"], [ORG_B_ADMIN, "B", "#5500aa"]]) {
      const view = renderBranding(admin);
      await createTheme(name, color);
      await waitFor(() => expect(applied().primary).toBe(color));
      view.unmount();
    }
    expect(themeOf(ALICE).name).toBe("A");
    expect(themeOf(sessionUser("bob", "OrgB", ["ROLE_USER"])).name).toBe("B");
    expect(themeOf(sessionUser("cy", "OrgC", ["ROLE_USER"])).name).toBe("All");

    renderBranding(ORG_A_ADMIN);
    expect(screen.getByTestId(`hi-custom-theme-${byName("A").id}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`hi-custom-theme-${byName("B").id}`)).toBeNull();
    // The application-wide theme can be used but not changed by an organization.
    expect(screen.getByTestId(`hi-custom-theme-edit-${byName("All").id}`)).toBeDisabled();
    expect(screen.getByTestId(`hi-custom-theme-select-${byName("All").id}`)).toBeEnabled();
  });

  test("a user's own theme: only for them, and only while the organization allows it", async () => {
    let view = renderBranding(ORG_A_ADMIN);
    await createTheme("Corporate", "#008844");
    view.unmount();

    view = renderBranding(ALICE);
    expect(screen.queryByTestId("hi-allow-user-override")).toBeNull();
    const mine = await createTheme("Mine", "#aa0055");
    expect(mine).toMatchObject({ ownerOrganizationId: "OrgA", ownerUserId: "alice" });
    await waitFor(() => expect(applied().primary).toBe("#aa0055"));
    expect(config().organizations.OrgA.defaultSystemThemeId).toBe(byName("Corporate").id);
    expect(themeOf(sessionUser("dave", "OrgA", ["ROLE_USER"])).name).toBe("Corporate");
    expect(themeOf(sessionUser("alice", "OrgB", ["ROLE_USER"])).id).toBe("light");
    view.unmount();

    view = renderBranding(ORG_A_ADMIN);
    expect(screen.queryByTestId(`hi-custom-theme-${mine.id}`)).toBeNull();
    await expect(service.setOrganizationDefault("OrgA", SYSTEM, mine.id)).rejects.toThrow("THEME_NOT_AVAILABLE");
    click("hi-allow-user-override");
    await waitFor(() => expect(config().organizations.OrgA.allowUserOverride).toBe(false));
    expect(themeOf(ALICE).name).toBe("Corporate");
    view.unmount();

    view = renderBranding(ALICE);
    expect(applied().primary).toBe("#008844");
    expect(screen.getByText("Your organization has set one theme for all its users.")).toBeInTheDocument();
    expect(screen.getByTestId("hi-theme-mode-dark")).toBeDisabled();
    await expect(service.setPersonalTheme(SYSTEM, "dark")).rejects.toThrow("THEME_NOT_PERMITTED");
    await expect(service.saveTheme(SYSTEM, { ...mine, name: "Changed" })).rejects.toThrow("THEME_NOT_PERMITTED");
    view.unmount();

    // Allowed again: the user's earlier choice is still there.
    renderBranding(ORG_A_ADMIN);
    click("hi-allow-user-override");
    await waitFor(() => expect(themeOf(ALICE).name).toBe("Mine"));
  });

  test("users cannot change organization settings, shared themes or Data Themes", async () => {
    signIn(SUPER_ADMIN);
    await service.saveTheme(SYSTEM, { id: "shared", name: "Shared", base: "light", colors: {} });
    signIn(ALICE);
    await expect(service.setUserOverride("OrgA", false)).rejects.toThrow("THEME_NOT_PERMITTED");
    await expect(service.saveTheme(SYSTEM, { ...byName("Shared"), name: "Hacked" })).rejects.toThrow("THEME_NOT_PERMITTED");
    await expect(service.deleteTheme(SYSTEM, "shared")).rejects.toThrow("THEME_NOT_PERMITTED");
    await expect(service.saveTheme(CHART, { id: "c", name: "C" })).rejects.toThrow("THEME_NOT_PERMITTED");
  });

  test("themes and the selection come back after a refresh, and after logout and login", async () => {
    let view = renderBranding(ORG_A_ADMIN);
    click("hi-theme-mode-custom");
    click("hi-custom-theme-create");
    await selectPalette("Vivid");
    typeName("Blue Ocean");
    click("hi-custom-theme-save-apply");
    await waitFor(() => expect(applied()).toEqual(paletteBrandColors("Vivid", "light")));
    view.unmount();

    // Refresh: a new repository reads the stored configuration again.
    const reopen = () => {
      applyThemes({ systemTheme: LIGHT_THEME, chartTheme: DEFAULT_CHART_THEME });
      setThemeRepository(createThemeRepository(createLocalStorageThemeAdapter()));
      view = renderBranding(ORG_A_ADMIN);
      expect(applied()).toEqual(paletteBrandColors("Vivid", "light"));
      expect(pressed("hi-theme-mode-custom")).toBe("true");
      click(`hi-custom-theme-edit-${byName("Blue Ocean").id}`);
      expect(shown()).toEqual(paletteBrandColors("Vivid", "light"));
      expect(screen.getByTestId("hi-custom-theme-palette").textContent).toContain("Vivid");
      view.unmount();
    };
    reopen();
    // Another organization's administrator signs in between.
    view = renderBranding(ORG_B_ADMIN);
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
    view.unmount();
    signIn(null);
    reopen();
  });

  test("works in Arabic without changing direction", async () => {
    await i18n.changeLanguage("ar");
    const dirBefore = root().getAttribute("dir");
    renderBranding(SUPER_ADMIN);
    expect(screen.getByTestId("hi-theme-mode-dark").textContent).toContain("داكن");
    await createTheme("سمة شركتي", "#aa0055");
    await waitFor(() => expect(applied().primary).toBe("#aa0055"));
    expect(root().getAttribute("dir")).toBe(dirBefore);
  });
});

describe("Appearance: Default Theme (Data)", () => {
  beforeEach(resetAll);
  afterAll(resetAll);

  const renderAt = (user, section) => {
    signIn(user);
    const store = makeStore({ ...appState(user), admin: { userData: [], orgData: [] } });
    return render(
      <Provider store={store}>
        <ThemeProvider>
          <MemoryRouter initialEntries={[`/admin/appearance/${section}`]}>
            <Route path="/admin/appearance" component={HIAppearance} />
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );
  };
  const follow = () => screen.getByTestId("hi-follow-branding");
  const customMode = () => screen.getByTestId("hi-data-mode-custom");
  const stopFollowing = async () => {
    fireEvent.click(customMode());
    await waitFor(() => expect(follow().getAttribute("aria-pressed")).toBe("false"));
  };
  // The list is virtualized: search first, as a user would.
  const choose = async (name) => {
    const select = screen.getByTestId("hi-data-theme-select");
    fireEvent.mouseDown(select.querySelector(".ant-select-selector"));
    fireEvent.change(select.querySelector("input"), { target: { value: name } });
    fireEvent.click(
      await waitFor(() => {
        const match = Array.from(document.querySelectorAll(".ant-select-item-option")).find((node) => node.textContent === name);
        if (!match) throw new Error(`option ${name} not found`);
        return match;
      })
    );
  };
  const origin = () => screen.getByTestId("hi-data-theme-origin").textContent;
  const shownName = () => screen.getByTestId("hi-data-theme-name").textContent;
  const t = (key) => i18n.t(key);
  const registry = Object.entries(defaultColorPaletteSchemes);
  const allPaletteNames = registry.flatMap(([, palettes]) => Object.keys(palettes));

  test("the choice has the built-in themes and every HReports palette, in its groups with its actual colors, once each", () => {
    const options = dataThemeOptions(getAvailableThemes(config(), CHART, null), t);
    expect(options[0].options.map(({ name }) => name)).toEqual(["Default", "Dark", "Helical Insight Theme"]);
    expect(options.slice(1).map((group) => [group.label, group.options.map(({ name }) => name)])).toEqual(
      registry.map(([group, palettes]) => [group, Object.keys(palettes)])
    );
    const all = options.flatMap((group) => group.options);
    expect(new Set(all.map(({ value }) => value)).size).toBe(all.length);
    const { container } = render(all.find(({ name }) => name === "Paired").label);
    const swatches = Array.from(within(container).getByTestId("hi-theme-palette-swatches").children).map((node) => node.getAttribute("title"));
    expect(swatches).toEqual(defaultColorPaletteSchemes.Qualitative.Paired.slice(0, 6));
    expect(allPaletteNames).toHaveLength(all.length - 3);
  });

  test("selecting a palette makes it the Data Theme: shown, used by charts, Branding unchanged", async () => {
    renderAt(SUPER_ADMIN, "data");
    await stopFollowing();
    const paired = defaultColorPaletteSchemes.Qualitative.Paired;
    await choose("Paired");
    await waitFor(() => expect(stored().globalDefaults.chartThemeId).toBe(reportPaletteThemeId("Paired")));
    await waitFor(() => expect(getGlobalChartPalette()).toEqual(paired));
    expect(shownName()).toBe("Paired");

    expect(stored().globalDefaults.systemThemeId).toBe("light");
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
    expect(root().getAttribute("style") || "").not.toContain("--hi-header-bg");
  });

  test("Follow Branding Theme: on by default and shows the Branding theme; off offers the choice; on again follows at once", async () => {
    signIn(SUPER_ADMIN);
    await service.setGlobalDefault(SYSTEM, "dark");
    renderAt(SUPER_ADMIN, "data");
    expect(follow().getAttribute("aria-pressed")).toBe("true");
    expect([origin(), shownName()]).toEqual(["Using Branding Theme", "Dark"]);
    expect(screen.queryByTestId("hi-data-theme-choose")).toBeNull();

    await stopFollowing();
    expect(stored().globalDefaults).toMatchObject({ chartThemeId: "dark", followBrandingTheme: false });
    expect(origin()).toBe("Custom Data Theme");
    await choose("Helical Insight Theme");
    await waitFor(() => expect(stored().globalDefaults.chartThemeId).toBe("helical-insight"));

    // Branding no longer changes it, and it does not change Branding.
    expect(stored().globalDefaults.systemThemeId).toBe("dark");
    await act(() => service.setGlobalDefault(SYSTEM, "light"));
    expect(stored().globalDefaults.chartThemeId).toBe("helical-insight");
    expect(shownName()).toBe("Helical Insight Theme");
    await act(() => service.setGlobalDefault(SYSTEM, "dark"));

    fireEvent.click(follow());
    await waitFor(() => expect(root().getAttribute("data-hi-chart-theme")).toBe("dark"));
    expect(stored().globalDefaults.followBrandingTheme).toBe(true);
    expect([origin(), shownName()]).toEqual(["Using Branding Theme", "Dark"]);
  });

  test("while following, Data names the Branding theme as Branding does, also after it changes", async () => {
    signIn(SUPER_ADMIN);
    await service.saveTheme(SYSTEM, { ...DARK_THEME, id: "t-corp", name: "Corporate", builtIn: false, nameKey: undefined });
    renderAt(SUPER_ADMIN, "data");
    expect(shownName()).toBe("Light");
    for (const [id, name] of [["helical-insight", "Helical Insight Theme"], ["t-corp", "Corporate"], ["dark", "Dark"]]) {
      await act(() => service.setGlobalDefault(SYSTEM, id));
      expect(shownName()).toBe(name);
    }
  });

  test("an organization administrator sees the Branding theme of their organization", async () => {
    signIn(SUPER_ADMIN);
    await service.setOrganizationDefault("OrgA", SYSTEM, "dark");
    renderAt(ORG_A_ADMIN, "data");
    expect(shownName()).toBe("Dark");
  });

  test("the Data Theme is never shown as the Branding theme", async () => {
    signIn(SUPER_ADMIN);
    await service.setGlobalDefault(CHART, "dark");
    renderAt(SUPER_ADMIN, "branding");
    expect(screen.getByTestId("hi-theme-mode-light").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("hi-theme-mode-dark").getAttribute("aria-pressed")).toBe("false");
  });

  test("custom Data Theme, in place: unified editor harmonizes colors; saved, applied, edited and deleted; Branding unchanged", async () => {
    renderAt(SUPER_ADMIN, "data");
    expect(screen.queryByTestId("hi-data-theme-create")).toBeNull();
    await stopFollowing();
    expect(screen.queryByTestId("hi-data-theme-edit")).toBeNull();
    fireEvent.click(screen.getByTestId("hi-data-theme-create"));
    const editor = screen.getByTestId("hi-chart-theme-editor");
    expect(document.querySelector(".ant-drawer, .ant-modal")).toBeNull();
    fireEvent.change(screen.getByTestId("hi-chart-theme-name-input"), { target: { value: "Ours" } });
    fireEvent.click(screen.getByText("Custom colors"));
    fireEvent.click(screen.getByTestId("hi-chart-swatch-btn-0"));
    fireEvent.change(screen.getByTestId("hi-chart-swatch-hex-0"), { target: { value: "#8b1e3f" } });
    fireEvent.click(screen.getByTestId("hi-chart-swatch-btn-1"));
    fireEvent.change(screen.getByTestId("hi-chart-swatch-hex-1"), { target: { value: "#123456" } });
    expect(config().chartThemes).toHaveLength(0);

    fireEvent.click(screen.getByTestId("hi-chart-theme-save-default"));
    await waitFor(() => expect(shownName()).toBe("Ours"));
    const [saved] = config().chartThemes;
    expect(saved.palette.colors[0]).toBe("#8b1e3f");
    expect(saved.palette.colors[1]).toBe("#123456");
    await waitFor(() => expect(getGlobalChartPalette()).toEqual(saved.palette.colors));
    expect(screen.queryByTestId("hi-chart-theme-editor")).toBeNull();

    fireEvent.click(screen.getByTestId("hi-data-theme-edit"));
    fireEvent.change(screen.getByTestId("hi-chart-theme-name-input"), { target: { value: "Ours 2" } });
    fireEvent.click(screen.getByTestId("hi-chart-theme-save"));
    await waitFor(() => expect(shownName()).toBe("Ours 2"));
    expect(config().chartThemes.map(({ id }) => id)).toEqual([saved.id]);

    fireEvent.click(screen.getByTestId("hi-data-theme-delete"));
    await confirmPopconfirm();
    await waitFor(() => expect(config().chartThemes).toHaveLength(0));
    // Without its Data Theme, Data follows Branding again.
    expect([origin(), shownName()]).toEqual(["Using Branding Theme", "Light"]);
    expect(config().systemThemes).toHaveLength(0);
    expect(stored().globalDefaults.systemThemeId).toBe("light");
  });

  test("editing keeps chart colors set in the detailed editor", async () => {
    signIn(SUPER_ADMIN);
    await service.saveTheme(CHART, { id: "c-x", name: "X", type: "chart", colors: { gridLine: "#abcdef" }, palette: { source: "custom", colors: ["#aa0000"] } });
    await service.setGlobalDefault(CHART, "c-x");
    renderAt(SUPER_ADMIN, "data");
    fireEvent.click(screen.getByTestId("hi-data-theme-edit"));
    fireEvent.click(screen.getByTestId("hi-chart-swatch-btn-0"));
    fireEvent.change(screen.getByTestId("hi-chart-swatch-hex-0"), { target: { value: "#00aa00" } });
    fireEvent.click(screen.getByTestId("hi-chart-theme-save"));
    await waitFor(() => expect(config().chartThemes[0].palette.colors[0]).toBe("#00aa00"));
    expect(config().chartThemes[0].colors).toEqual({ gridLine: "#abcdef" });
  });

  test("a palette from one color: eight different, visible colors; greys use the default chart colors", () => {
    ["#8b1e3f", "#1890ff", "#ffe600", "#0b6e4f"].forEach((color) =>
      [false, true].forEach((dark) => {
        const colors = paletteFromColor(color, dark);
        expect(colors[0]).toBe(color);
        expect(new Set(colors).size).toBe(8);
        colors.slice(1).forEach((c) => expect(colorRoles.contrastRatio(c, dark ? "#1f1f1f" : "#ffffff")).toBeGreaterThan(1.4));
      })
    );
    expect(paletteFromColor("#000000").slice(0, 3)).toEqual(["#000000", "#5B8FF9", "#5AD8A6"]);
  });

  test("a user's own Data Theme, only while the organization allows it", async () => {
    let view = renderAt(ALICE, "data");
    await stopFollowing();
    await choose("Paired");
    await waitFor(() => expect(getGlobalChartPalette()).toEqual(defaultColorPaletteSchemes.Qualitative.Paired));
    expect(stored().globalDefaults.followBrandingTheme).toBe(true);
    view.unmount();

    signIn(ORG_A_ADMIN);
    await service.setUserOverride("OrgA", false);
    view = renderAt(ALICE, "data");
    expect(getGlobalChartPalette()).toBeNull();
    expect(follow()).toBeDisabled();
    expect(screen.getByText("Your organization has set one theme for all its users.")).toBeInTheDocument();
    await expect(service.setPersonalTheme(CHART, "default")).rejects.toThrow("THEME_NOT_PERMITTED");
  });

  test("report palettes are kept unless the explicit override option is turned on", async () => {
    signIn(SUPER_ADMIN);
    await service.setGlobalDefault(CHART, reportPaletteThemeId("Paired"));
    renderAt(SUPER_ADMIN, "data/advanced");
    const paired = defaultColorPaletteSchemes.Qualitative.Paired;
    const vivid = defaultColorPaletteSchemes.Qualitative.Vivid;
    const reportColors = (palette) => getAntChartTheme(palette, { ...defaultColorPaletteSchemes });

    await waitFor(() => expect(getGlobalChartPalette()).toEqual(paired));
    expect(reportColors(["Vivid"])).toEqual(vivid);
    // A chart without a report palette takes the Data Theme palette.
    expect(reportColors([])).toEqual(paired);
    expect(getReportPaletteOverride()).toBeNull();

    const toggle = screen.getByTestId("hi-default-theme-override-reports");
    fireEvent.click(toggle);
    await waitFor(() => expect(stored().globalDefaults.overrideReportPalettes).toBe(true));
    await waitFor(() => expect(reportColors(["Vivid"])).toEqual(paired));
    expect(reportColors([])).toEqual(paired);

    fireEvent.click(screen.getByTestId("hi-default-theme-override-reports"));
    await waitFor(() => expect(stored().globalDefaults.overrideReportPalettes).toBe(false));
    await waitFor(() => expect(reportColors(["Vivid"])).toEqual(vivid));
  });

  test("with the Default Data Theme, charts without a report palette keep the library colors", async () => {
    renderAt(SUPER_ADMIN, "data");
    expect(getGlobalChartPalette()).toBeNull();
    expect(getAntChartTheme([], { ...defaultColorPaletteSchemes })).toEqual([]);
    expect(getAntChartTheme(["Vivid"], { ...defaultColorPaletteSchemes })).toEqual(defaultColorPaletteSchemes.Qualitative.Vivid);
  });

  test("changing the System Theme keeps the selected Data palette", async () => {
    signIn(SUPER_ADMIN);
    await service.setGlobalDefault(CHART, reportPaletteThemeId("Desert"));
    renderAt(SUPER_ADMIN, "branding/interface");
    fireEvent.click(screen.getByTestId("hi-theme-mode-dark"));
    await waitFor(() => expect(root().getAttribute("data-hi-theme")).toBe("dark"));
    expect(stored().globalDefaults.chartThemeId).toBe(reportPaletteThemeId("Desert"));
    expect(getGlobalChartPalette()).toEqual(defaultColorPaletteSchemes.Rainbow.Desert);
  });

  test("organization admin: picks their organization's Data Theme; the application-wide override stays with super admins", async () => {
    renderAt(ORG_A_ADMIN, "data/advanced");
    await stopFollowing();
    await choose("Velvet Shadows");
    await waitFor(() => expect(config().organizations.OrgA.defaultChartThemeId).toBe(reportPaletteThemeId("Velvet Shadows")));
    expect(stored().globalDefaults.chartThemeId).toBe("default");
    expect(screen.getByTestId("hi-default-theme-override-reports").classList.contains("ant-switch-disabled")).toBe(true);
  });
});

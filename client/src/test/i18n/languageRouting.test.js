import React, { useState } from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { Router, Route, Switch, Link, NavLink, Redirect, useHistory, useLocation, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import I18nProvider from "../../i18n/I18nProvider";
import {
  buildLocalizedPath,
  buildLocalizedHashPath,
  createLanguageHashHistory,
  isUnsupportedLocaleSegment,
  matchSupportedLanguage,
  parseLanguagePath,
} from "../../i18n/languageRouting";

function AdminOverviewPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const [counter, setCounter] = useState(0);
  return (
    <div>
      <h1 data-testid="page-title">{t("admin:OVERVIEW")}</h1>
      <span data-testid="location-pathname">{location.pathname}</span>
      <span data-testid="location-search">{location.search}</span>
      <span data-testid="location-hash">{location.hash}</span>
      <span data-testid="local-state">{counter}</span>
      <button data-testid="inc-btn" onClick={() => setCounter((c) => c + 1)}>
        Inc
      </button>
    </div>
  );
}

function NestedRolesPage() {
  const { t } = useTranslation();
  return <div data-testid="nested-roles">{t("admin:ROLES")}</div>;
}

function DynamicUserPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  return (
    <div data-testid="dynamic-user">
      {t("admin:USERS")}:{id}
    </div>
  );
}

function ReportsPage() {
  const { t } = useTranslation();
  return <div data-testid="reports-page">{t("reportTranslation:CREATE_REPORT")}</div>;
}

function ProtectedRoute({ isAuthenticated, children, ...rest }) {
  return (
    <Route
      {...rest}
      render={() => (isAuthenticated ? children : <Redirect to="/login" />)}
    />
  );
}

function TestApp({ history, isAuthenticated = true }) {
  const routerHistory = useHistory();
  return (
    <I18nProvider>
      <nav>
        <Link data-testid="link-reports" to="/helical-report?dir=sales">
          Reports
        </Link>
        <NavLink data-testid="nav-admin" to="/admin/overview">
          Admin
        </NavLink>
        <button
          data-testid="push-nested"
          onClick={() => routerHistory.push("/admin/usermanagement/roles")}
        >
          Roles
        </button>
        <button
          data-testid="push-dup"
          onClick={() => routerHistory.push("/en/admin/overview")}
        >
          DupPush
        </button>
      </nav>
      <Switch>
        <Route path="/admin/overview" component={AdminOverviewPage} />
        <Route path="/admin/usermanagement/roles" component={NestedRolesPage} />
        <Route path="/users/:id" component={DynamicUserPage} />
        <Route path="/helical-report" component={ReportsPage} />
        <ProtectedRoute path="/protected" isAuthenticated={isAuthenticated}>
          <div data-testid="protected-content">Secret</div>
        </ProtectedRoute>
        <Route path="/login">
          <div data-testid="login-page">Login</div>
        </Route>
        <Route path="/hi">
          <div data-testid="hi-route">HI Welcome</div>
        </Route>
      </Switch>
    </I18nProvider>
  );
}

function mountApp(initialHash, isAuthenticated = true) {
  window.history.replaceState(null, "", initialHash || "#/");
  const history = createLanguageHashHistory(i18n);
  const view = render(
    <Router history={history}>
      <TestApp history={history} isAuthenticated={isAuthenticated} />
    </Router>
  );
  return { history, ...view };
}

describe("URL-based language routing", () => {
  let activeHistory = null;

  afterEach(async () => {
    if (activeHistory) {
      activeHistory.destroy();
      activeHistory = null;
    }
    window.history.replaceState(null, "", "#/");
    await i18n.changeLanguage("en");
  });

  test("parseLanguagePath & buildLocalizedPath handle all locales, duplicates, invalid locales, and legacy URLs", () => {
    expect(matchSupportedLanguage("en")).toBe("en");
    expect(matchSupportedLanguage("ES")).toBe("es");
    expect(matchSupportedLanguage("ar")).toBe("ar");
    expect(matchSupportedLanguage("zh-cn")).toBe("zh-CN");
    expect(matchSupportedLanguage("zh-CN")).toBe("zh-CN");
    expect(matchSupportedLanguage("fr")).toBeNull();

    // Known app route "/hi" must NOT be treated as Hindi locale
    expect(isUnsupportedLocaleSegment("hi")).toBe(false);
    expect(isUnsupportedLocaleSegment("hcr")).toBe(false);
    expect(isUnsupportedLocaleSegment("admin")).toBe(false);
    expect(isUnsupportedLocaleSegment("fr")).toBe(true);
    expect(isUnsupportedLocaleSegment("pt-BR")).toBe(true);

    expect(parseLanguagePath("#/es/admin/overview?tab=1#sec")).toEqual(
      expect.objectContaining({
        lang: "es",
        hasLangPrefix: true,
        wasInvalidLang: false,
        pathname: "/admin/overview",
        search: "?tab=1",
        hash: "#sec",
      })
    );

    // Duplicate prefixes are stripped cleanly
    expect(parseLanguagePath("#/es/en/admin/overview")).toEqual(
      expect.objectContaining({
        lang: "es",
        hasLangPrefix: true,
        hadDuplicatePrefix: true,
        pathname: "/admin/overview",
      })
    );

    // Unsupported locale falls back to default "en" and strips invalid segment
    expect(parseLanguagePath("#/fr/admin/overview?x=1")).toEqual(
      expect.objectContaining({
        lang: "en",
        hasLangPrefix: false,
        wasInvalidLang: true,
        pathname: "/admin/overview",
        search: "?x=1",
      })
    );

    // Legacy unprefixed URL defaults to "en" and preserves route
    expect(parseLanguagePath("#/admin/overview?foo=bar")).toEqual(
      expect.objectContaining({
        lang: "en",
        hasLangPrefix: false,
        wasInvalidLang: false,
        pathname: "/admin/overview",
        search: "?foo=bar",
      })
    );

    // buildLocalizedPath never produces duplicate prefixes
    expect(buildLocalizedPath("es", "/en/admin/overview?tab=1")).toBe(
      "/es/admin/overview?tab=1"
    );
    expect(buildLocalizedPath("zh-CN", "/es/en/admin/overview")).toBe(
      "/zh-CN/admin/overview"
    );

    expect(
      buildLocalizedPath("es", "/report-viewer?dir=Reports&file=Sales.hcr&mode=open")
    ).toBe("/es/report-viewer?dir=Reports&file=Sales.hcr&mode=open");
    expect(
      buildLocalizedPath("ar", "/report-viewer?dir=Reports&file=Sales.hcr&mode=open")
    ).toBe("/ar/report-viewer?dir=Reports&file=Sales.hcr&mode=open");
    expect(
      buildLocalizedHashPath("es", "/report-viewer?dir=Reports&file=Sales.hcr&mode=open")
    ).toBe("#/es/report-viewer?dir=Reports&file=Sales.hcr&mode=open");
  });

  test("direct URL access initializes English, Spanish, Chinese, and Arabic locales", async () => {
    // English
    let mounted = mountApp("#/en/admin/overview");
    activeHistory = mounted.history;
    expect(i18n.language).toBe("en");
    expect(window.location.hash).toBe("#/en/admin/overview");
    expect(screen.getByTestId("page-title")).toHaveTextContent("Overview");
    mounted.unmount();
    activeHistory.destroy();

    // Spanish
    mounted = mountApp("#/es/admin/overview");
    activeHistory = mounted.history;
    expect(i18n.language).toBe("es");
    expect(window.location.hash).toBe("#/es/admin/overview");
    expect(screen.getByTestId("page-title")).toHaveTextContent("Resumen");
    mounted.unmount();
    activeHistory.destroy();

    // Chinese (case-insensitive normalization zh-cn -> zh-CN)
    mounted = mountApp("#/zh-cn/admin/overview");
    activeHistory = mounted.history;
    expect(i18n.language).toBe("zh-CN");
    expect(window.location.hash).toBe("#/zh-CN/admin/overview");
    expect(screen.getByTestId("page-title")).toHaveTextContent("概览");
    mounted.unmount();
    activeHistory.destroy();

    // Arabic (RTL)
    mounted = mountApp("#/ar/admin/overview");
    activeHistory = mounted.history;
    expect(i18n.language).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(window.location.hash).toBe("#/ar/admin/overview");
    expect(screen.getByTestId("page-title")).toHaveTextContent("نظرة عامة");
  });

  test("switching languages updates URL prefix and translations without remounting or losing state/query/hash", async () => {
    const mounted = mountApp("#/en/admin/overview?tab=2#details");
    activeHistory = mounted.history;

    // Mutate local component state to prove no remount occurs on language switch
    fireEvent.click(screen.getByTestId("inc-btn"));
    fireEvent.click(screen.getByTestId("inc-btn"));
    expect(screen.getByTestId("local-state")).toHaveTextContent("2");

    // Switch EN -> ES
    await act(async () => {
      await i18n.changeLanguage("es");
    });
    expect(window.location.hash).toBe("#/es/admin/overview?tab=2#details");
    expect(screen.getByTestId("page-title")).toHaveTextContent("Resumen");
    expect(screen.getByTestId("local-state")).toHaveTextContent("2");
    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/admin/overview");
    expect(screen.getByTestId("location-search")).toHaveTextContent("?tab=2");
    expect(screen.getByTestId("location-hash")).toHaveTextContent("#details");

    // Switch ES -> zh-CN -> ar -> en
    await act(async () => {
      await i18n.changeLanguage("zh-CN");
    });
    expect(window.location.hash).toBe("#/zh-CN/admin/overview?tab=2#details");
    expect(screen.getByTestId("page-title")).toHaveTextContent("概览");
    expect(screen.getByTestId("local-state")).toHaveTextContent("2");

    await act(async () => {
      await i18n.changeLanguage("ar");
    });
    expect(window.location.hash).toBe("#/ar/admin/overview?tab=2#details");
    expect(document.documentElement.dir).toBe("rtl");
    expect(screen.getByTestId("local-state")).toHaveTextContent("2");

    await act(async () => {
      await i18n.changeLanguage("en");
    });
    expect(window.location.hash).toBe("#/en/admin/overview?tab=2#details");
    expect(document.documentElement.dir).toBe("ltr");
    expect(screen.getByTestId("page-title")).toHaveTextContent("Overview");
    expect(screen.getByTestId("local-state")).toHaveTextContent("2");
  });

  test("internal navigation (Link, NavLink, history.push) preserves language and prevents duplicate prefixes", async () => {
    const mounted = mountApp("#/es/admin/overview");
    activeHistory = mounted.history;

    expect(screen.getByTestId("link-reports").getAttribute("href")).toBe(
      "#/es/helical-report?dir=sales"
    );

    // Click Link
    fireEvent.click(screen.getByTestId("link-reports"));
    expect(window.location.hash).toBe("#/es/helical-report?dir=sales");
    expect(screen.getByTestId("reports-page")).toHaveTextContent("Crear informe");

    // Programmatic push to nested route
    fireEvent.click(screen.getByTestId("push-nested"));
    expect(window.location.hash).toBe("#/es/admin/usermanagement/roles");
    expect(screen.getByTestId("nested-roles")).toBeInTheDocument();

    // Pushing a path that already has "/en/" while in "es" must NOT duplicate prefix
    fireEvent.click(screen.getByTestId("push-dup"));
    expect(window.location.hash).toBe("#/es/admin/overview");
  });

  test("browser back/forward (popstate/hashchange) restores both route and language", async () => {
    const mounted = mountApp("#/en/admin/overview");
    activeHistory = mounted.history;

    // Simulate external browser navigation to Spanish nested route
    await act(async () => {
      window.history.pushState(null, "", "#/es/admin/usermanagement/roles");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(i18n.language).toBe("es");
    expect(screen.getByTestId("nested-roles")).toBeInTheDocument();

    // Simulate browser back to English overview
    await act(async () => {
      window.history.replaceState(null, "", "#/en/admin/overview");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(i18n.language).toBe("en");
    expect(screen.getByTestId("page-title")).toHaveTextContent("Overview");
  });

  test("handles legacy unprefixed URLs, /hi route, invalid locale prefixes, dynamic params, and protected redirects", () => {
    // Legacy unprefixed URL -> defaults to en, preserves query params
    let mounted = mountApp("#/admin/overview?legacy=1");
    activeHistory = mounted.history;
    expect(i18n.language).toBe("en");
    expect(window.location.hash).toBe("#/en/admin/overview?legacy=1");
    expect(screen.getByTestId("location-search")).toHaveTextContent("?legacy=1");
    mounted.unmount();
    activeHistory.destroy();

    // "/hi" is a valid app route, NOT Hindi
    mounted = mountApp("#/hi");
    activeHistory = mounted.history;
    expect(i18n.language).toBe("en");
    expect(window.location.hash).toBe("#/en/hi");
    expect(screen.getByTestId("hi-route")).toBeInTheDocument();
    mounted.unmount();
    activeHistory.destroy();

    // Unsupported locale "/fr/admin/overview" falls back to "en"
    mounted = mountApp("#/fr/admin/overview?x=9");
    activeHistory = mounted.history;
    expect(i18n.language).toBe("en");
    expect(window.location.hash).toBe("#/en/admin/overview?x=9");
    expect(screen.getByTestId("page-title")).toHaveTextContent("Overview");
    mounted.unmount();
    activeHistory.destroy();

    // Dynamic route param in zh-CN
    mounted = mountApp("#/zh-CN/users/42");
    activeHistory = mounted.history;
    expect(i18n.language).toBe("zh-CN");
    expect(screen.getByTestId("dynamic-user")).toHaveTextContent("用户:42");
    mounted.unmount();
    activeHistory.destroy();

    // Protected route redirect preserves language prefix
    mounted = mountApp("#/es/protected", false);
    activeHistory = mounted.history;
    expect(i18n.language).toBe("es");
    expect(window.location.hash).toBe("#/es/login");
    expect(screen.getByTestId("login-page")).toBeInTheDocument();
  });

  test("page refresh preserves language, route, and query params", () => {
    const firstMount = mountApp("#/zh-CN/admin/overview?page=3");
    expect(i18n.language).toBe("zh-CN");
    expect(window.location.hash).toBe("#/zh-CN/admin/overview?page=3");
    firstMount.unmount();
    firstMount.history.destroy();

    // Simulate full refresh on the same window.location.hash
    const secondHistory = createLanguageHashHistory(i18n);
    activeHistory = secondHistory;
    render(
      <Router history={secondHistory}>
        <TestApp history={secondHistory} />
      </Router>
    );
    expect(i18n.language).toBe("zh-CN");
    expect(window.location.hash).toBe("#/zh-CN/admin/overview?page=3");
    expect(screen.getByTestId("page-title")).toHaveTextContent("概览");
    expect(screen.getByTestId("location-search")).toHaveTextContent("?page=3");
  });

  test("preserves active/persisted language on unprefixed URLs and handles external hashchange", async () => {
    // Unprefixed URL preserves current active i18n language (simulating persisted i18nextLng before HIRouter mounts)
    await i18n.changeLanguage("es");
    let mounted = mountApp("#/admin/overview?tab=7");
    activeHistory = mounted.history;
    expect(i18n.language).toBe("es");
    expect(window.location.hash).toBe("#/es/admin/overview?tab=7");
    expect(screen.getByTestId("page-title")).toHaveTextContent("Resumen");

    // External hashchange to an unprefixed hash keeps active language instead of resetting to English
    window.history.replaceState(null, "", "#/users/99?from=ext");
    act(() => {
      window.dispatchEvent(new Event("hashchange"));
    });
    expect(i18n.language).toBe("es");
    expect(window.location.hash).toBe("#/es/users/99?from=ext");
    expect(screen.getByTestId("dynamic-user")).toHaveTextContent("Usuarios:99");

    mounted.unmount();
    activeHistory.destroy();
    activeHistory = null;
  });
});

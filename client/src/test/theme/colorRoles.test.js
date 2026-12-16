import postcss from "postcss";
import colorRoles from "../../theme/colorRoles";

const themeTokensPlugin = require("../../../config/postcss-theme-tokens");

const { classifyColor, rewriteDeclarationValue, parseColor, contrastRatio, themeColor } = colorRoles;

const run = (css, from = "/app/src/components/x/x.scss") =>
  postcss([themeTokensPlugin()]).process(css, { from }).css;

describe("theme color roles", () => {
  test("parses hex, rgb(a), named colors and designer {r,g,b,a} objects", () => {
    expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("#1890ff")).toEqual({ r: 24, g: 144, b: 255, a: 1 });
    expect(parseColor("rgba(0, 0, 0, 0.45)")).toEqual({ r: 0, g: 0, b: 0, a: 0.45 });
    expect(parseColor("white")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor({ r: 10, g: 20, b: 30, a: 50 })).toEqual({ r: 10, g: 20, b: 30, a: 0.5 });
    expect(parseColor("not-a-color")).toBeNull();
    expect(parseColor("#12")).toBeNull();
  });

  test("classifies colors by role", () => {
    expect(classifyColor("bg", "#ffffff")).toBe("bg-surface");
    expect(classifyColor("bg", "#fafafa")).toBe("bg-subtle");
    expect(classifyColor("bg", "#ebebeb")).toBe("bg-muted");
    expect(classifyColor("bg", "#e2f2fb")).toBe("bg-panel");
    expect(classifyColor("bg", "#e2f1fc")).toBe("bg-panel");
    expect(classifyColor("fg", "#e2f2fb")).not.toBe("bg-panel");
    // Pale blues stay blue; real cyan stays cyan.
    expect(classifyColor("bg", "#d9edf7")).toBe("bg-tint-blue");
    expect(classifyColor("bg", "#e6f7ff")).toBe("bg-tint-blue");
    expect(classifyColor("bg", "#e6fffb")).toBe("bg-tint-cyan");
    expect(classifyColor("bg", "#1890ff")).toBe("primary-color");
    expect(classifyColor("bg", "#262626")).toBeNull();
    expect(classifyColor("bg", "rgba(0,0,0,0.06)")).toBeNull();
    expect(classifyColor("fg", "#333")).toBe("text-primary");
    expect(classifyColor("fg", "#8c8c8c")).toBe("text-secondary");
    expect(classifyColor("fg", "#fff")).toBeNull();
    expect(classifyColor("fg", "#f5222d")).toBeNull();
    expect(classifyColor("bd", "#d9d9d9")).toBe("border-color");
    // Dark slate text reads as ordinary text; status colors keep their hue.
    expect(classifyColor("fg", "#3e4557")).toBe("text-primary");
    expect(classifyColor("fg", "#5a6478")).toBe("text-secondary");
    expect(classifyColor("fg", "#cf1322")).toBeNull();
    expect(classifyColor("fg", "#722ed1")).toBeNull();
  });

  test("rewrites declaration values and keeps the original as fallback", () => {
    expect(rewriteDeclarationValue("background", "#fff")).toBe("var(--hi-bg-surface, #fff)");
    expect(rewriteDeclarationValue("border", "1px solid #d9d9d9")).toBe("1px solid var(--hi-border-color, #d9d9d9)");
    expect(rewriteDeclarationValue("color", "var(--x)")).toBe("var(--x)");
    expect(rewriteDeclarationValue("background", "url(white.png) no-repeat")).toBe("url(white.png) no-repeat");
    expect(rewriteDeclarationValue("width", "10px")).toBe("10px");
    expect(themeColor("bg", "#fff")).toBe("var(--hi-bg-surface, #fff)");
  });

  test("computes WCAG contrast", () => {
    expect(Math.round(contrastRatio("#000000", "#ffffff"))).toBe(21);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});

describe("postcss-theme-tokens", () => {
  test("uses the panel color for areas and the selection color for highlighted items", () => {
    const token = (selector) => run(`${selector}{background:#e2f2fb}`).match(/--hi-[a-z-]+/)[0];
    [".sidebar", ".mode-button-not-active", ".item:not(.active)", ".active .panel", ".item:hover, .panel"].forEach((s) =>
      expect(token(s)).toBe("--hi-bg-panel")
    );
    [".item:hover", ".filter__btn--active", ".highlight-ds-item", ".tree-node-selected"].forEach((s) =>
      expect(token(s)).toBe("--hi-bg-selected")
    );
  });

  test("wraps app colors in theme variables", () => {
    const out = run(".panel{background:#fff;color:#595959;border:1px solid #d9d9d9}");
    expect(out).toContain("background:var(--hi-bg-surface, #fff)");
    expect(out).toContain("color:var(--hi-text-secondary, #595959)");
    expect(out).toContain("border:1px solid var(--hi-border-color, #d9d9d9)");
  });

  test("keeps !important, ignores custom properties and existing variables", () => {
    const out = run(".a{background:#fff !important;--x:#fff;color:var(--y, #333)}");
    expect(out).toContain("background:var(--hi-bg-surface, #fff) !important");
    expect(out).toContain("--x:#fff");
    expect(out).toContain("color:var(--y, #333)");
  });

  test("skips node_modules, print sheets, @media print, theme styles and theme:ignore rules", () => {
    const css = ".a{background:#fff}";
    expect(run(css, "/app/node_modules/some-lib/dist/lib.css")).toBe(css);
    expect(run(css, "/app/src/components/hi-reports/hi-reports-print.scss")).toBe(css);
    expect(run(css, "/app/src/theme/styles/theme.scss")).toBe(css);
    expect(run(css, "/app/src/components/hi-canned-reports/hcrCanvas/advanceComponents/table/t.scss")).toBe(css);
    expect(run("@media print{.a{background:#fff}}")).toBe("@media print{.a{background:#fff}}");
    expect(run(".a{/* theme:ignore */background:#fff}")).toContain("background:#fff");
  });
});

describe("postcss-theme-tokens: component library stylesheets", () => {
  test("keeps antd's original solid separators, except where they were transparent", () => {
    const from = "/app/node_modules/antd/dist/antd.variable.css";
    expect(run(".ant-tabs-nav::before{border-bottom:1px solid rgba(0, 0, 0, 0.06)}", from)).toContain("var(--hi-border-color, #f0f0f0)");
    expect(run(".ant-divider{border-top:1px solid rgba(0, 0, 0, 0.06)}", from)).not.toContain("#f0f0f0");
    expect(run(".ant-card-grid{box-shadow:1px 0 0 0 rgba(0, 0, 0, 0.06)}", from)).toContain("1px 0 0 0 var(--hi-divider-color, #f0f0f0)");
  });

  test("themes the plain search button, whose selector only excludes the primary one", () => {
    const from = "/app/node_modules/antd/dist/antd.variable.css";
    const search = run(".ant-input-search-button:not(.ant-btn-primary){color:rgba(0,0,0,.45)}", from);
    expect(search).toContain("var(--hi-text-secondary, rgba(0,0,0,.45))");
    expect(run(".ant-btn-primary{color:rgba(0,0,0,.45)}", from)).not.toContain("--hi-");
  });

  const antd = "/app/node_modules/antd/dist/antd.variable.css";

  test("tokenizes antd colors so components without a theme rule still follow the theme", () => {
    const out = run(".ant-menu-item a{color:rgba(0, 0, 0, 0.85)}.ant-input{background-color:#fff;border:1px solid #d9d9d9}", antd);
    expect(out).toContain("color:var(--hi-text-primary, rgba(0, 0, 0, 0.85))");
    expect(out).toContain("background-color:var(--hi-bg-surface, #fff)");
    expect(out).toContain("border:1px solid var(--hi-border-color, #d9d9d9)");
    expect(run(".ql-snow .ql-stroke{stroke:#444}", "/app/node_modules/react-quill/dist/quill.snow.css")).toContain("var(--hi-text-primary, #444)");
  });

  test("keeps knobs and antd's own dark variants unchanged", () => {
    const css = ".ant-switch-handle::before{background-color:#fff}.ant-menu-dark .ant-menu-item{color:#fff;background:#001529}.ant-slider-handle{background-color:#fff}";
    expect(run(css, antd)).toBe(css);
  });
});

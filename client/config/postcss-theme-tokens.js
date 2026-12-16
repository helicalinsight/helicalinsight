'use strict';

/**
 * postcss-theme-tokens
 * --------------------
 * Wraps hard-coded colors in the application's own stylesheets with semantic
 * theme variables, keeping the original color as the fallback:
 *
 *   .panel { background: #fff; color: #595959; border: 1px solid #d9d9d9; }
 *   =>
 *   .panel {
 *     background: var(--hi-bg-surface, #fff);
 *     color: var(--hi-text-secondary, #595959);
 *     border: 1px solid var(--hi-border-color, #d9d9d9);
 *   }
 *
 * The Light theme never defines the --hi-* variables, so every rule resolves
 * to its original color and the default appearance is unchanged. Dark and
 * custom themes define the variables on <html> (see src/theme/applyTheme.js).
 *
 * The classification rules live in src/theme/colorRoles.js so the runtime and
 * the build share one definition.
 *
 * Skipped automatically:
 *   - files inside node_modules, except the component library stylesheets
 *     listed in LIBRARY_INCLUDE (antd, Quill, S2, flowchart, grid layout):
 *     their hard-coded text/border/background colors get the same treatment,
 *     so components without a hand-written rule in src/theme/styles still
 *     follow the theme. Knob-like parts that stay white in every theme
 *     (switch/slider handles, ...) are listed in LIBRARY_KEEP_SELECTORS.
 *   - the theme's own stylesheets (src/theme/**)
 *   - print stylesheets (*print.scss / *print.css) and @media print blocks
 *   - canned report canvas items (hcrCanvas/advanceComponents, hcrCrossTab, hcrCharts)
 *   - @font-face / @keyframes contents
 *   - custom property declarations (--foo: ...)
 *   - rules containing a  /* theme:ignore *\/  comment
 */

const postcss = require('postcss');
const { rewriteDeclarationValue } = require('../src/theme/colorRoles');

// Canned report canvas items (tables, crosstabs, charts) render on the report
// "paper" whose content colors come from the report itself, so they keep their
// authored white page in every theme.
const DEFAULT_EXCLUDE = /node_modules|\/src\/theme\/|print\.s?css$|\/hi-canned-reports\/hcrCanvas\/(advanceComponents|hcrCrossTab|hcrCharts)\//i;
// Third-party stylesheets rendered inside the application UI. Rewriting them
// is safe for the Light theme: it defines no --hi-* variables, so every value
// resolves to its original color.
const LIBRARY_INCLUDE = /node_modules\/(antd\/dist\/antd(\.variable)?\.css|react-quill\/dist\/quill\.snow\.css|@antv\/s2-react\/dist\/style(\.min)?\.css|@ant-design\/flowchart\/dist\/index\.css|react-grid-layout\/css\/styles\.css)$/i;
// Library parts drawn white on a colored track in every theme, and antd's
// own dark variants.
const LIBRARY_KEEP_SELECTORS = /ant-switch-handle|ant-slider-handle|ant-slider-dot|ant-anchor-ink-ball|ant-menu-dark|ant-layout-sider-dark|ant-btn-primary|ant-tooltip|ant-badge|ant-tag-has-color|ant-steps-item-icon|-dot\b/i;
// antd.variable.css writes these two greys as transparent black. antd.css, which
// the application used before, has solid ones (except in ANTD_TRANSPARENT); they
// differ on colored panels, so the original greys are put back.
const ANTD_VARIABLE = /antd\.variable\.css$/i;
const ANTD_TRANSPARENT = /ant-divider|ant-segmented|ant-picker-cell-disabled|ant-popover-arrow|ant-table-thead.*(::before|:hover)|ant-table-filter-trigger/;
const antdOriginalGreys = (value) =>
  value.replace(/rgba\(0, 0, 0, 0\.06\)/g, '#f0f0f0').replace(/rgba\(0, 0, 0, 0\.04\)/g, '#f5f5f5');
// Hover and selected states, judged by the element the rule styles.
const HIGHLIGHT_RE = /:hover|:focus|(^|[-_.])(active|selected|highlight)(?![a-z])/i;
const withoutNot = (selector) => String(selector || '').replace(/:not\([^()]*\)/g, '');
const isHighlight = (selector) =>
  withoutNot(selector)
    .split(',')
    .every((part) => {
      const target = part.trim().split(/[\s>+~]+/).pop().replace(/not-active/gi, '');
      return HIGHLIGHT_RE.test(target);
    });
const SKIP_ATRULES = /^(-[a-z]+-)?keyframes$|^font-face$|^page$/i;
const IGNORE_COMMENT_RE = /theme\s*:\s*ignore/i;

function insideSkippedAtRule(node) {
  let parent = node.parent;
  while (parent) {
    if (parent.type === 'atrule') {
      if (SKIP_ATRULES.test(parent.name)) return true;
      if (parent.name === 'media' && /\bprint\b/i.test(parent.params || '')) return true;
    }
    parent = parent.parent;
  }
  return false;
}

function ruleIsIgnored(rule) {
  let ignored = false;
  if (rule && typeof rule.each === 'function') {
    rule.each((n) => {
      if (n.type === 'comment' && IGNORE_COMMENT_RE.test(n.text)) ignored = true;
    });
  }
  return ignored;
}

module.exports = postcss.plugin('postcss-theme-tokens', (options = {}) => {
  const exclude = options.exclude || DEFAULT_EXCLUDE;

  return (root) => {
    const file = ((root.source && root.source.input && root.source.input.file) || '').replace(/\\/g, '/');
    const library = Boolean(file) && LIBRARY_INCLUDE.test(file);
    if (file && !library && exclude.test(file)) return;

    const ignoredRules = new Set();
    root.walkRules((rule) => {
      if (ruleIsIgnored(rule)) ignoredRules.add(rule);
    });

    root.walkDecls((decl) => {
      if (!decl.prop || decl.prop.startsWith('--')) return;
      if (ignoredRules.has(decl.parent)) return;
      if (library && LIBRARY_KEEP_SELECTORS.test(withoutNot(decl.parent.selector))) return;
      if (insideSkippedAtRule(decl)) return;
      const highlight = isHighlight(decl.parent.selector);
      if (ANTD_VARIABLE.test(file) && !ANTD_TRANSPARENT.test(decl.parent.selector)) {
        const original = antdOriginalGreys(decl.value);
        if (original !== decl.value) {
          const themed = rewriteDeclarationValue(decl.prop, original, highlight);
          // Shadows and strokes drawn as separators have no color role.
          decl.value = themed !== original ? themed : original.replace(/#f0f0f0|#f5f5f5/g, 'var(--hi-divider-color, $&)');
          return;
        }
      }
      const next = rewriteDeclarationValue(decl.prop, decl.value, highlight);
      if (next !== decl.value) decl.value = next;
    });
  };
});

module.exports.DEFAULT_EXCLUDE = DEFAULT_EXCLUDE;
module.exports.LIBRARY_INCLUDE = LIBRARY_INCLUDE;

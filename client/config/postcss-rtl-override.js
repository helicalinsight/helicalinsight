'use strict';

/**
 * postcss-rtl-override
 * --------------------
 * Generates RTL mirror overrides for the application's own stylesheets.
 *
 * For every rule that uses physical left/right properties, an extra rule
 * scoped to `[dir="rtl"]` is appended right after it, containing the mirrored
 * declarations. The original rule is NEVER modified, so LTR rendering is
 * byte-for-byte unchanged; RTL rendering gets the mirrored layout.
 *
 *   .a { margin-left: 8px; float: left; }
 *   =>
 *   .a { margin-left: 8px; float: left; }
 *   [dir="rtl"] .a { margin-left: unset; margin-right: 8px; float: right; }
 *
 * Skipped automatically:
 *   - files inside node_modules (antd etc. ship their own RTL styles)
 *   - rules whose selector already targets a direction ([dir], *-rtl, hi-rtl, hi-ltr)
 *   - @keyframes / @font-face contents
 *   - rules containing a  /* rtl:ignore *\/  comment
 *   - left/right flipping for rules centred with 50% / translate()
 */

const postcss = require('postcss');

const SIDES = ['top', 'right', 'bottom', 'left'];
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];

const RTL_SELECTOR_RE = /\[dir|(^|[\s.:-])rtl\b|-rtl\b|hi-rtl|hi-ltr/i;
const IGNORE_COMMENT_RE = /rtl\s*:\s*ignore/i;
const SKIP_ATRULES = /^(-[a-z]+-)?keyframes$|^font-face$|^page$/i;

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

// Split a value on whitespace that is not inside parentheses.
function splitValue(value) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of value.trim()) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (current) parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current) parts.push(current);
  return parts;
}

// Expand a 1-4 value box shorthand into [top, right, bottom, left].
function expandBox(value) {
  const p = splitValue(value);
  if (p.length === 1) return [p[0], p[0], p[0], p[0]];
  if (p.length === 2) return [p[0], p[1], p[0], p[1]];
  if (p.length === 3) return [p[0], p[1], p[2], p[1]];
  if (p.length === 4) return p;
  return null;
}

// Expand a 1-4 value border-radius shorthand into [tl, tr, br, bl].
function expandRadius(value) {
  const p = splitValue(value);
  if (p.length === 1) return [p[0], p[0], p[0], p[0]];
  if (p.length === 2) return [p[0], p[1], p[0], p[1]];
  if (p.length === 3) return [p[0], p[1], p[2], p[1]];
  if (p.length === 4) return p;
  return null;
}

const flipWord = (v) => v.replace(/\b(left|right)\b/gi, (m) => (m.toLowerCase() === 'left' ? 'right' : 'left'));
const swapLR = (prop) =>
  prop.replace(/(left|right)/, (m) => (m === 'left' ? 'right' : 'left'));

/**
 * Describe a declaration:
 *   touches: physical longhands it sets
 *   mirror : function returning the mirrored declaration {prop, value} or null if unsupported
 */
function describe(prop, value, opts) {
  const p = prop.toLowerCase();

  // margin / padding shorthand
  if (p === 'margin' || p === 'padding') {
    const box = expandBox(value);
    if (!box) return null;
    return {
      touches: SIDES.map((s) => `${p}-${s}`),
      mirror: () => {
        const [t, r, b, l] = box;
        if (r === l) return { prop, value };
        return { prop, value: `${t} ${l} ${b} ${r}` };
      },
    };
  }

  // margin-left / padding-right / border-left / border-left-width ...
  let m = p.match(/^(margin|padding)-(top|right|bottom|left)$/);
  if (m) {
    return { touches: [p], mirror: () => ({ prop: swapLR(prop), value }) };
  }

  if (p === 'border') {
    return {
      touches: SIDES.flatMap((s) => ['width', 'style', 'color'].map((k) => `border-${s}-${k}`)),
      mirror: () => ({ prop, value }),
    };
  }

  m = p.match(/^border-(width|style|color)$/);
  if (m) {
    const box = expandBox(value);
    if (!box) return null;
    return {
      touches: SIDES.map((s) => `border-${s}-${m[1]}`),
      mirror: () => {
        const [t, r, b, l] = box;
        if (r === l) return { prop, value };
        return { prop, value: `${t} ${l} ${b} ${r}` };
      },
    };
  }

  m = p.match(/^border-(top|right|bottom|left)$/);
  if (m) {
    return {
      touches: ['width', 'style', 'color'].map((k) => `${p}-${k}`),
      mirror: () => ({ prop: swapLR(prop), value }),
    };
  }

  m = p.match(/^border-(top|right|bottom|left)-(width|style|color)$/);
  if (m) {
    return { touches: [p], mirror: () => ({ prop: swapLR(prop), value }) };
  }

  if (p === 'border-radius') {
    if (value.includes('/')) return null; // elliptical radii: leave alone
    const r = expandRadius(value);
    if (!r) return null;
    return {
      touches: CORNERS.map((c) => `border-${c}-radius`),
      mirror: () => {
        const [tl, tr, br, bl] = r;
        if (tl === tr && br === bl) return { prop, value };
        return { prop, value: `${tr} ${tl} ${bl} ${br}` };
      },
    };
  }

  m = p.match(/^border-(top|bottom)-(left|right)-radius$/);
  if (m) {
    return { touches: [p], mirror: () => ({ prop: swapLR(prop), value }) };
  }

  if ((p === 'left' || p === 'right') && !opts.skipOffsets) {
    return { touches: [p], mirror: () => ({ prop: swapLR(prop), value }) };
  }

  if ((p === 'float' || p === 'clear' || p === 'text-align') && /\b(left|right)\b/i.test(value)) {
    return { touches: [], valueFlip: true, mirror: () => ({ prop, value: flipWord(value) }) };
  }

  return null;
}

function mirrorKey(key) {
  if (/(^|-)left(-|$)/.test(key)) return key.replace(/left/, 'right');
  if (/(^|-)right(-|$)/.test(key)) return key.replace(/right/, 'left');
  return key;
}

function prefixSelector(sel) {
  const s = sel.trim();
  if (/^html\b/i.test(s)) return s.replace(/^html/i, 'html[dir="rtl"]');
  if (/^:root\b/i.test(s)) return s.replace(/^:root/i, ':root[dir="rtl"]');
  return `[dir="rtl"] ${s}`;
}

function insideSkippedAtRule(node) {
  let parent = node.parent;
  while (parent && parent.type !== 'root') {
    if (parent.type === 'atrule' && SKIP_ATRULES.test(parent.name)) return true;
    parent = parent.parent;
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* plugin                                                              */
/* ------------------------------------------------------------------ */

module.exports = postcss.plugin('postcss-rtl-override', (options = {}) => {
  const exclude = options.exclude || /node_modules/;

  return (root) => {
    const file = (root.source && root.source.input && root.source.input.file) || '';
    if (file && exclude.test(file.replace(/\\/g, '/'))) return;

    const rules = [];
    root.walkRules((rule) => rules.push(rule));

    rules.forEach((rule) => {
      if (!rule.selector || insideSkippedAtRule(rule)) return;
      if (rule.selectors.some((s) => RTL_SELECTOR_RE.test(s))) return;

      let ignored = false;
      rule.each((n) => {
        if (n.type === 'comment' && IGNORE_COMMENT_RE.test(n.text)) ignored = true;
      });
      const prev = rule.prev();
      if (prev && prev.type === 'comment' && IGNORE_COMMENT_RE.test(prev.text)) ignored = true;
      if (ignored) return;

      const decls = rule.nodes.filter((n) => n.type === 'decl');
      if (!decls.length) return;

      // Rules centred via 50% / translate() must keep their left/right untouched.
      const skipOffsets = decls.some(
        (d) =>
          ((d.prop === 'left' || d.prop === 'right') && /50%/.test(d.value)) ||
          (/^(-[a-z]+-)?transform$/i.test(d.prop) && /translate/i.test(d.value))
      );

      // Compute final physical values (and importance) set by the original rule.
      const finalValues = {};
      const described = [];
      let hasValueFlip = false;

      decls.forEach((d) => {
        if (d.value.includes('#{') || d.value.includes('$')) return; // uncompiled leftovers
        const info = describe(d.prop, d.value, { skipOffsets });
        if (!info) return;
        described.push({ decl: d, info });
        if (info.valueFlip) hasValueFlip = true;
        if (info.touches.length) {
          // Approximate per-longhand values for asymmetry detection.
          const mirrored = info.mirror();
          info.touches.forEach((k) => {
            finalValues[k] = { value: `${d.prop}:${d.value}`, important: d.important, mirroredFrom: mirrored };
          });
        }
      });

      if (!described.length) return;

      // Longhands touched by original vs. by mirror.
      const touched = Object.keys(finalValues);
      const mirroredTouched = new Set(touched.map(mirrorKey));

      // Is there any real asymmetry? (left/right longhands present, or asymmetric shorthands)
      const asymmetric =
        hasValueFlip ||
        described.some(({ decl, info }) => {
          if (info.valueFlip) return false;
          const mirrored = info.mirror();
          return mirrored.prop !== decl.prop || mirrored.value !== decl.value;
        });
      if (!asymmetric) return;

      const out = [];

      // 1. Reset longhands the original set but the mirror does not cover.
      touched.forEach((k) => {
        if (!mirroredTouched.has(k)) {
          out.push(postcss.decl({ prop: k, value: 'unset', important: finalValues[k].important }));
        }
      });

      // 2. Mirrored declarations in original order (preserves intra-rule cascade).
      described.forEach(({ decl, info }) => {
        const mirrored = info.mirror();
        out.push(postcss.decl({ prop: mirrored.prop, value: mirrored.value, important: decl.important }));
      });

      if (!out.length) return;

      const override = postcss.rule({
        selectors: rule.selectors.map(prefixSelector),
      });
      out.forEach((d) => override.append(d));
      override.raws = { ...override.raws, before: '\n' };
      rule.after(override);
    });
  };
});

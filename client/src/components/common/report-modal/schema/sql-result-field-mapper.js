/**
 * Dynamically maps SQL Viewer backend result metadata, SQL SELECT output aliases,
 * and HReport fields into canonical `data.fields` and visualization `encodings`
 * without performing any frontend MQL-to-SQL conversion.
 */

import { AGGREGATE_KEY_TO_SHORT, isPlainObject } from './unified-report-schema';

export const MARK_ENCODING_CHANNELS = [
  'color',
  'size',
  'label',
  'tooltip',
  'shape',
  'detail',
];

const SQL_NON_ALIAS_KEYWORDS = new Set([
  'ALL',
  'AND',
  'AS',
  'ASC',
  'CASE',
  'DESC',
  'DISTINCT',
  'ELSE',
  'END',
  'FALSE',
  'FETCH',
  'FROM',
  'GROUP',
  'HAVING',
  'IN',
  'IS',
  'LIMIT',
  'NOT',
  'NULL',
  'OFFSET',
  'ON',
  'OR',
  'ORDER',
  'THEN',
  'TRUE',
  'UNION',
  'WHEN',
  'WHERE',
]);

const getFieldDisplayAlias = (field = {}) =>
  String(
    field?.alias ||
      field?.autogen_alias ||
      field?.label ||
      '',
  ).trim();

const unquoteSqlIdentifier = (token = '') => {
  const trimmed = String(token || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return trimmed.slice(1, -1).replace(/""/g, '"').trim();
  }
  if (trimmed.startsWith('`') && trimmed.endsWith('`') && trimmed.length >= 2) {
    return trimmed.slice(1, -1).replace(/``/g, '`').trim();
  }
  if (trimmed.startsWith('[') && trimmed.endsWith(']') && trimmed.length >= 2) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
};

const getShortIdentifier = (value = '') => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (!raw.includes('.')) return unquoteSqlIdentifier(raw);
  const parts = [];
  let current = '';
  let quoteChar = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (quoteChar) {
      current += ch;
      if (ch === quoteChar) {
        if (raw[i + 1] === quoteChar) {
          current += raw[i + 1];
          i += 1;
        } else {
          quoteChar = '';
        }
      }
      continue;
    }
    if (ch === '"' || ch === '`' || ch === '[') {
      quoteChar = ch === '[' ? ']' : ch;
      current += ch;
      continue;
    }
    if (ch === '.') {
      parts.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  parts.push(current);
  return unquoteSqlIdentifier(parts[parts.length - 1] || '');
};

const getTableAndColumnParts = (columnRef = '') => {
  const cleaned = String(columnRef || '').trim();
  if (!cleaned || !cleaned.includes('.')) {
    return {
      table: '',
      column: getShortIdentifier(cleaned),
    };
  }
  const rawParts = cleaned.split('.').map((p) => unquoteSqlIdentifier(p)).filter(Boolean);
  if (rawParts.length >= 2) {
    return {
      table: rawParts[rawParts.length - 2],
      column: rawParts[rawParts.length - 1],
    };
  }
  return {
    table: '',
    column: rawParts[0] || '',
  };
};

/**
 * Normalizes backend SQL result types and field/MQL metadata types to canonical schema types.
 */
export const normalizeBackendResultType = (
  rawType = '',
  fallbackField = null,
  fallbackV2Entry = null,
) => {
  const dt = String(
    rawType ||
      fallbackField?.type?.dataType ||
      fallbackField?.dataType ||
      (isPlainObject(fallbackV2Entry) ? fallbackV2Entry.dataType : '') ||
      '',
  )
    .trim()
    .toLowerCase();

  if (dt.includes('datetime') || dt.includes('timestamp')) return 'dateTime';
  if (dt === 'date') return 'date';
  if (dt === 'time') return 'time';
  if (dt.includes('int')) return 'integer';
  if (
    dt.includes('num') ||
    dt.includes('dec') ||
    dt.includes('float') ||
    dt.includes('double') ||
    dt.includes('real') ||
    dt === 'number' ||
    fallbackField?.floatingType === 'continous'
  ) {
    return 'decimal';
  }
  if (dt.includes('bool') || dt === 'bit') return 'boolean';

  if (isPlainObject(fallbackV2Entry) && fallbackV2Entry.aggregation) {
    const agg = Array.isArray(fallbackV2Entry.aggregation)
      ? fallbackV2Entry.aggregation[0]
      : fallbackV2Entry.aggregation;
    return String(agg || '').toLowerCase() === 'count' ? 'integer' : 'decimal';
  }

  return 'string';
};

/**
 * Extracts ordered output columns `[{ name, rawType }]` from Helical Insight backend
 * result metadata (`[{ "1": { name, type }, "2": { name, type } }]` or array of `{ name, type }`).
 */
export const extractBackendMetadataColumns = (metadata) => {
  if (!Array.isArray(metadata) || !metadata.length) return [];

  // Variant A: array of `{ name, type }` objects
  if (
    metadata.length > 1 ||
    (isPlainObject(metadata[0]) && typeof metadata[0].name === 'string')
  ) {
    return metadata
      .filter((item) => isPlainObject(item) && typeof item.name === 'string' && item.name.trim())
      .map((item) => ({
        name: String(item.name).trim(),
        rawType: String(item.type || item.dataType || '').trim(),
      }));
  }

  // Variant B: Helical Insight `{ "1": { name, type }, ... }` inside `metadata[0]`
  const first = metadata[0];
  if (!isPlainObject(first)) return [];
  const entries = Object.entries(first);
  if (!entries.length) return [];

  entries.sort(([keyA], [keyB]) => {
    const numA = Number(keyA);
    const numB = Number(keyB);
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
      return numA - numB;
    }
    return String(keyA).localeCompare(String(keyB));
  });

  return entries
    .map(([, info]) => info)
    .filter((info) => isPlainObject(info) && typeof info.name === 'string' && info.name.trim())
    .map((info) => ({
      name: String(info.name).trim(),
      rawType: String(info.type || info.dataType || '').trim(),
    }));
};

const tokenizeSqlTopLevel = (sql = '') => {
  const tokens = [];
  let i = 0;
  let depth = 0;
  const len = sql.length;

  while (i < len) {
    const ch = sql[i];

    // Whitespace
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    // Line comment `-- ...`
    if (ch === '-' && sql[i + 1] === '-') {
      i += 2;
      while (i < len && sql[i] !== '\n') i += 1;
      continue;
    }

    // Block comment `/* ... */`
    if (ch === '/' && sql[i + 1] === '*') {
      i += 2;
      while (i < len && !(sql[i] === '*' && sql[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }

    // Single-quoted string literal
    if (ch === "'") {
      const start = i;
      i += 1;
      while (i < len) {
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            i += 2;
            continue;
          }
          i += 1;
          break;
        }
        i += 1;
      }
      tokens.push({ type: 'string', value: sql.slice(start, i), depth });
      continue;
    }

    // Quoted identifiers (`"..."`, `` `...` ``, `[...]`)
    if (ch === '"' || ch === '`' || ch === '[') {
      const closeCh = ch === '[' ? ']' : ch;
      const start = i;
      i += 1;
      while (i < len) {
        if (sql[i] === closeCh) {
          if (closeCh !== ']' && sql[i + 1] === closeCh) {
            i += 2;
            continue;
          }
          i += 1;
          break;
        }
        i += 1;
      }
      tokens.push({ type: 'quoted_id', value: sql.slice(start, i), depth });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'paren_open', value: '(', depth });
      depth += 1;
      i += 1;
      continue;
    }

    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      tokens.push({ type: 'paren_close', value: ')', depth });
      i += 1;
      continue;
    }

    if (ch === ',' || ch === '.' || ch === ';') {
      tokens.push({ type: 'punct', value: ch, depth });
      i += 1;
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < len && /[A-Za-z0-9_$]/.test(sql[i])) i += 1;
      const value = sql.slice(start, i);
      tokens.push({
        type: 'word',
        value,
        upper: value.toUpperCase(),
        depth,
      });
      continue;
    }

    if (/[0-9]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < len && /[0-9.]/.test(sql[i])) i += 1;
      tokens.push({ type: 'number', value: sql.slice(start, i), depth });
      continue;
    }

    // Two-char operators like ||
    if ((ch === '|' && sql[i + 1] === '|') || (ch === '<' && (sql[i + 1] === '>' || sql[i + 1] === '=')) || (ch === '>' && sql[i + 1] === '=') || (ch === '!' && sql[i + 1] === '=')) {
      tokens.push({ type: 'op', value: sql.slice(i, i + 2), depth });
      i += 2;
      continue;
    }

    tokens.push({ type: 'op', value: ch, depth });
    i += 1;
  }

  return tokens;
};

const isIdentifierToken = (tok) =>
  Boolean(
    tok &&
      (tok.type === 'quoted_id' ||
        (tok.type === 'word' && !SQL_NON_ALIAS_KEYWORDS.has(tok.upper))),
  );

/**
 * Extracts ordered output aliases/column identifiers from the top-level SQL SELECT list.
 * Intended strictly as a secondary fallback when backend result metadata is not available.
 */
export const extractSqlSelectOutputAliases = (sqlString = '') => {
  if (typeof sqlString !== 'string' || !sqlString.trim()) return [];
  const tokens = tokenizeSqlTopLevel(sqlString);
  if (!tokens.length) return [];

  // Find the main top-level SELECT (supports CTEs: WITH x AS (...) SELECT ...)
  let selectIdx = -1;
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].depth === 0 && tokens[i].type === 'word' && tokens[i].upper === 'SELECT') {
      selectIdx = i;
      break;
    }
  }
  if (selectIdx === -1) return [];

  let cursor = selectIdx + 1;
  while (
    cursor < tokens.length &&
    tokens[cursor].depth === 0 &&
    tokens[cursor].type === 'word' &&
    (tokens[cursor].upper === 'DISTINCT' || tokens[cursor].upper === 'ALL')
  ) {
    cursor += 1;
  }

  // Collect tokens belonging to the top-level projection until top-level FROM / clause / end
  const stopWords = new Set(['FROM', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'FETCH', 'UNION', 'INTERSECT', 'EXCEPT']);
  const projections = [];
  let currentExpr = [];

  for (let i = cursor; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.depth === 0 && ((tok.type === 'punct' && tok.value === ';') || (tok.type === 'word' && stopWords.has(tok.upper)))) {
      break;
    }
    if (tok.depth === 0 && tok.type === 'punct' && tok.value === ',') {
      projections.push(currentExpr);
      currentExpr = [];
      continue;
    }
    currentExpr.push(tok);
  }
  if (currentExpr.length) {
    projections.push(currentExpr);
  }

  return projections.map((exprTokens) => {
    if (!exprTokens.length) return '';

    // 1. Explicit top-level `AS <alias>` (take last top-level AS in case CASE/CAST appears inside depth > 0)
    for (let i = exprTokens.length - 2; i >= 0; i -= 1) {
      const tok = exprTokens[i];
      const next = exprTokens[i + 1];
      if (tok.depth === 0 && tok.type === 'word' && tok.upper === 'AS' && isIdentifierToken(next) && i + 1 === exprTokens.length - 1) {
        return unquoteSqlIdentifier(next.value);
      }
    }

    // 2. Plain column reference (`col`, `table.col`, `"HIUSER"."travel_details"."destination"`)
    const isQualifiedColumnRef = exprTokens.every(
      (t, idx) =>
        (idx % 2 === 0 && (t.type === 'quoted_id' || t.type === 'word')) ||
        (idx % 2 === 1 && t.type === 'punct' && t.value === '.'),
    );
    if (isQualifiedColumnRef) {
      const last = exprTokens[exprTokens.length - 1];
      return last?.value === '*' ? '*' : unquoteSqlIdentifier(last.value);
    }

    // 3. Implicit alias after an expression (e.g. `SUM(x) total_x` or `"table"."col" alias_col`)
    if (exprTokens.length >= 2) {
      const last = exprTokens[exprTokens.length - 1];
      const prev = exprTokens[exprTokens.length - 2];
      const isValidPrecedingBoundary =
        prev.type === 'paren_close' ||
        prev.type === 'string' ||
        prev.type === 'number' ||
        isIdentifierToken(prev) ||
        (prev.type === 'word' && prev.upper === 'END');
      const isOperatorBefore = prev.type === 'punct' && prev.value === '.';
      if (!isOperatorBefore && isIdentifierToken(last) && isValidPrecedingBoundary) {
        return unquoteSqlIdentifier(last.value);
      }
    }

    // 4. Unaliased function/arithmetic expression (e.g. `SUM(revenue)` without AS)
    return '';
  });
};

/**
 * Computes the ordered list of fields actually selected in SQL by `base.js#generateReport`
 * and `ReportQuery.select`, plus a lookup map for cloned mark fields sharing the same alias.
 */
const getSqlSelectedActiveFields = (activeReport = {}) => {
  const rawFields = Array.isArray(activeReport?.fields)
    ? activeReport.fields.filter(Boolean)
    : [];

  const nonMeasures = rawFields.filter(
    (f) => f.addedAs !== 'measure_field' && !f.custom_frontend_field,
  );
  const measures = rawFields.filter(
    (f) => f.addedAs === 'measure_field' && !f.custom_frontend_field,
  );
  const orderedCandidates = [...nonMeasures, ...measures].filter(
    (f) => f.addedAs !== 'drillthrough_field' && !(f.hidden && !f.hiddenIncludeInResultSet),
  );

  const selectedFields = [];
  const primaryFieldByAlias = new Map();
  const fieldToCanonicalFieldId = new Map();

  orderedCandidates.forEach((field) => {
    const alias = getFieldDisplayAlias(field);
    const dedupKey = alias || (field.id ? `__id:${field.id}` : '');
    if (alias && primaryFieldByAlias.has(alias)) {
      const canonical = primaryFieldByAlias.get(alias);
      if (field.id && canonical?.id) {
        fieldToCanonicalFieldId.set(field.id, canonical.id);
      }
      return;
    }
    if (dedupKey) {
      if (alias) primaryFieldByAlias.set(alias, field);
      if (field.id) fieldToCanonicalFieldId.set(field.id, field.id);
    }
    selectedFields.push(field);
  });

  // Also map non-selected hidden fields or duplicate mark clones by alias when possible
  rawFields.forEach((field) => {
    if (!field?.id || fieldToCanonicalFieldId.has(field.id)) return;
    const alias = getFieldDisplayAlias(field);
    if (alias && primaryFieldByAlias.has(alias)) {
      fieldToCanonicalFieldId.set(field.id, primaryFieldByAlias.get(alias).id);
    }
  });

  return {
    allFields: rawFields,
    selectedFields,
    fieldToCanonicalFieldId,
  };
};

const getV2EntryRawRef = (entry) => {
  if (typeof entry === 'string') return entry.trim();
  if (!isPlainObject(entry)) return '';
  return String(
    entry.as || entry.name || entry.alias || entry.field || '',
  ).trim();
};

const getV2EntrySourceRef = (entry) => {
  if (typeof entry === 'string') return entry.trim();
  if (!isPlainObject(entry)) return '';
  return String(entry.field || entry.column || entry.expression || '').trim();
};

const getV2EntryAggShort = (entry) => {
  if (!isPlainObject(entry) || !entry.aggregation) return '';
  const first = Array.isArray(entry.aggregation)
    ? entry.aggregation[0]
    : entry.aggregation;
  return String(first || '').trim().toLowerCase();
};

const collectV2Entries = (v2 = {}) => {
  const out = [];
  const pushList = (arr) => {
    if (!Array.isArray(arr)) return;
    arr.forEach((item) => {
      if (item !== undefined && item !== null) out.push(item);
    });
  };
  pushList(v2.columns);
  pushList(v2.rows);
  pushList(v2.measures?.items);

  const pushBucket = (enc) => {
    if (!isPlainObject(enc)) return;
    MARK_ENCODING_CHANNELS.forEach((ch) => {
      const val = enc[ch];
      if (Array.isArray(val)) pushList(val);
      else if (val !== undefined && val !== null) out.push(val);
    });
  };
  pushBucket(v2.visualization?.encodings);
  if (Array.isArray(v2.visualization?.series)) {
    v2.visualization.series.forEach((s) => {
      if (isPlainObject(s)) pushBucket(s.encodings);
    });
  }
  return out;
};

const isMetadataConsistentWithSelectedFields = (metaCols = [], selectedFields = [], sqlAliases = []) => {
  if (!metaCols.length) return false;
  if (!selectedFields.length) return true;
  if (metaCols.length === selectedFields.length) return true;

  const knownTokens = new Set();
  selectedFields.forEach((f) => {
    const alias = getFieldDisplayAlias(f);
    if (alias) knownTokens.add(alias);
    const { table, column } = getTableAndColumnParts(f.column || '');
    if (column) knownTokens.add(column);
    if (table && column) knownTokens.add(`${table}_${column}`);
  });
  sqlAliases.forEach((a) => {
    if (a) knownTokens.add(a);
  });

  return metaCols.every((c) => knownTokens.has(c.name));
};

const resolveAliasForField = ({
  field,
  index,
  authoritativeColumns,
  totalSelected,
  matchedIndices,
}) => {
  const displayAlias = getFieldDisplayAlias(field);
  const { table, column: shortCol } = getTableAndColumnParts(field?.column || '');
  const isAggOrCustom = Boolean(
    field?.custom ||
      field?.genre === 'custom-formula' ||
      (Array.isArray(field?.aggregate) && field.aggregate.length) ||
      field?.functionsDefinition ||
      (isPlainObject(field?.databaseFunction) && Object.keys(field.databaseFunction).length),
  );

  if (Array.isArray(authoritativeColumns) && authoritativeColumns.length) {
    // 1. Exact display alias match in authoritative result columns
    if (displayAlias) {
      const exactIdx = authoritativeColumns.findIndex((c) => c.name === displayAlias);
      if (exactIdx !== -1 && authoritativeColumns[exactIdx].name) {
        matchedIndices.add(exactIdx);
        return authoritativeColumns[exactIdx].name;
      }
    }

    // 2. Positional match when backend result column count matches SQL SELECT count
    if (
      authoritativeColumns.length === totalSelected &&
      index >= 0 &&
      index < authoritativeColumns.length &&
      authoritativeColumns[index]?.name
    ) {
      matchedIndices.add(index);
      return authoritativeColumns[index].name;
    }

    // 3. Table-prefixed alias match (`${tableAlias || table}_${shortCol}`) for plain columns
    if (!isAggOrCustom && shortCol) {
      const tbl = String(field?.tableAlias || table || '').trim();
      if (tbl) {
        const prefixed = `${tbl}_${shortCol}`;
        const prefIdx = authoritativeColumns.findIndex((c) => c.name === prefixed);
        if (prefIdx !== -1) {
          matchedIndices.add(prefIdx);
          return authoritativeColumns[prefIdx].name;
        }
      }
    }

    // 4. Unmatched short column match (only when unambiguous in authoritative columns)
    if (!isAggOrCustom && shortCol) {
      const shortMatches = authoritativeColumns
        .map((c, idx) => ({ name: c.name, idx }))
        .filter((x) => x.name === shortCol && !matchedIndices.has(x.idx));
      if (shortMatches.length === 1) {
        matchedIndices.add(shortMatches[0].idx);
        return shortMatches[0].name;
      }
    }
  }

  return displayAlias || shortCol || '';
};

/**
 * Builds the authoritative mapping context between SQL Viewer outputs, HReport fields,
 * `data.fields`, and visualization `encodings`.
 */
export const buildSqlFieldMappingContext = (v2 = {}, activeReport = {}) => {
  const { allFields, selectedFields, fieldToCanonicalFieldId } =
    getSqlSelectedActiveFields(activeReport);

  const sqlAliasesRaw = extractSqlSelectOutputAliases(activeReport?.sqlString || '');
  const sqlMetaCols = extractBackendMetadataColumns(activeReport?.sqlMetadata);
  const reportDataMetaCols = extractBackendMetadataColumns(activeReport?.reportData?.metadata);

  // Prefer fresh SQL Viewer metadata (`sqlMetadata`); only reuse `reportData.metadata`
  // when consistent with the current fields.
  const backendMetaCols = sqlMetaCols.length
    ? sqlMetaCols
    : isMetadataConsistentWithSelectedFields(reportDataMetaCols, selectedFields, sqlAliasesRaw)
    ? reportDataMetaCols
    : [];

  const sqlAliasCols = sqlAliasesRaw.map((name) => ({ name, rawType: '' }));
  const authoritativeColumns = backendMetaCols.length
    ? backendMetaCols
    : sqlAliasCols.some((c) => c.name)
    ? sqlAliasCols
    : [];

  const matchedIndices = new Set();
  const fieldIdToAlias = new Map();
  const fieldAliasLookup = new Map();

  selectedFields.forEach((field, index) => {
    const resolved = resolveAliasForField({
      field,
      index,
      authoritativeColumns,
      totalSelected: selectedFields.length,
      matchedIndices,
    });
    if (field.id) fieldIdToAlias.set(field.id, resolved);
    const display = getFieldDisplayAlias(field);
    if (display && !fieldAliasLookup.has(display)) {
      fieldAliasLookup.set(display, resolved);
    }
  });

  // Propagate resolved SQL aliases to duplicate/mark field clones sharing the same canonical field ID
  allFields.forEach((field) => {
    if (!field?.id || fieldIdToAlias.has(field.id)) return;
    const canonicalId = fieldToCanonicalFieldId.get(field.id);
    if (canonicalId && fieldIdToAlias.has(canonicalId)) {
      fieldIdToAlias.set(field.id, fieldIdToAlias.get(canonicalId));
      return;
    }
    const display = getFieldDisplayAlias(field);
    if (display && fieldAliasLookup.has(display)) {
      fieldIdToAlias.set(field.id, fieldAliasLookup.get(display));
      return;
    }
    if (display) {
      fieldIdToAlias.set(field.id, display);
    } else if (field.column) {
      fieldIdToAlias.set(field.id, getShortIdentifier(field.column));
    }
  });

  const v2Entries = collectV2Entries(v2);

  const findMatchingV2Entry = (name, field = null) => {
    const fieldDisplay = getFieldDisplayAlias(field);
    const shortCol = getShortIdentifier(field?.column || '');
    return (
      v2Entries.find((entry) => {
        if (isPlainObject(entry) && entry.kind) return false;
        const explicit = isPlainObject(entry)
          ? String(entry.as || entry.name || '').trim()
          : '';
        const src = getV2EntrySourceRef(entry);
        return (
          explicit === name ||
          (fieldDisplay && explicit === fieldDisplay) ||
          src === name ||
          (field?.column && src === field.column) ||
          (shortCol && getShortIdentifier(src) === shortCol)
        );
      }) || null
    );
  };

  const findMatchingActiveField = (name, index = -1) => {
    // 1. Exact resolved alias match
    for (let i = 0; i < selectedFields.length; i += 1) {
      const f = selectedFields[i];
      if ((f.id && fieldIdToAlias.get(f.id) === name) || getFieldDisplayAlias(f) === name) {
        return f;
      }
    }
    // 2. Positional match when lengths align
    if (
      selectedFields.length > 0 &&
      backendMetaCols.length === selectedFields.length &&
      index >= 0 &&
      index < selectedFields.length
    ) {
      return selectedFields[index];
    }
    // 3. Fallback by table_column or short column name
    return (
      selectedFields.find((f) => {
        const { table, column } = getTableAndColumnParts(f.column || '');
        return (table && column && `${table}_${column}` === name) || column === name;
      }) || null
    );
  };

  // Resolve any V2 entry (e.g. `"travel_details.travel_type"`, `{ field: "travel_details.travel_cost", aggregation: "sum" }`)
  // to its authoritative SQL output alias.
  const resolveV2EntryAlias = (entry) => {
    if (isPlainObject(entry) && entry.kind) {
      return String(entry.name || entry.as || '').trim();
    }
    const explicitAlias = isPlainObject(entry)
      ? String(entry.as || entry.name || '').trim()
      : '';
    const sourceRef = getV2EntrySourceRef(entry);
    const v2Agg = getV2EntryAggShort(entry);
    const prepend = Boolean(v2?.data?.options?.prependTableNameToAlias);

    // 1. Match explicit alias directly against resolved active fields or authoritative result columns
    if (explicitAlias) {
      if (fieldAliasLookup.has(explicitAlias)) {
        return fieldAliasLookup.get(explicitAlias);
      }
      if (authoritativeColumns.some((c) => c.name === explicitAlias)) {
        return explicitAlias;
      }
    }

    // 2. Match exact string entry in `fieldAliasLookup` (display alias)
    if (typeof entry === 'string' && fieldAliasLookup.has(sourceRef)) {
      return fieldAliasLookup.get(sourceRef);
    }

    // 3. Match against `selectedFields` by column reference + modifier consistency
    if (selectedFields.length && sourceRef) {
      const srcParts = getTableAndColumnParts(sourceRef);
      const candidates = selectedFields.filter((f) => {
        const fAggList = Array.isArray(f.aggregate) ? f.aggregate : [];
        const fAgg = fAggList.length
          ? AGGREGATE_KEY_TO_SHORT[fAggList[0]] || fAggList[0].split('.').pop()
          : '';
        if (typeof entry === 'string' && fAgg) {
          // Bare column ref shouldn't steal an aggregated measure if a matching non-agg exists
          return false;
        }
        if (v2Agg && fAgg && v2Agg !== fAgg) {
          return false;
        }
        const fParts = getTableAndColumnParts(f.column || '');
        if (f.column === sourceRef) return true;
        if (srcParts.table && fParts.table === srcParts.table && fParts.column === srcParts.column) {
          return true;
        }
        if (!srcParts.table && fParts.column && fParts.column === srcParts.column) {
          return true;
        }
        return false;
      });
      if (candidates.length === 1) {
        const match = candidates[0];
        return (
          (match.id && fieldIdToAlias.get(match.id)) ||
          getFieldDisplayAlias(match) ||
          srcParts.column
        );
      }
      if (candidates.length > 1) {
        const exactDisplay = candidates.find(
          (f) => getFieldDisplayAlias(f) === (explicitAlias || sourceRef),
        );
        if (exactDisplay) {
          return (
            (exactDisplay.id && fieldIdToAlias.get(exactDisplay.id)) ||
            getFieldDisplayAlias(exactDisplay)
          );
        }
      }
    }

    // 4. Match against authoritative backend metadata / SQL SELECT aliases
    if (authoritativeColumns.length && sourceRef) {
      const { table, column: shortCol } = getTableAndColumnParts(sourceRef);
      if (table && shortCol && !v2Agg) {
        const prefixed = `${table}_${shortCol}`;
        if (authoritativeColumns.some((c) => c.name === prefixed)) {
          return prefixed;
        }
      }
      if (v2Agg && shortCol) {
        const aggPrefixed = `${v2Agg}_${shortCol}`;
        if (authoritativeColumns.some((c) => c.name === aggPrefixed)) {
          return aggPrefixed;
        }
      }
      if (shortCol && authoritativeColumns.some((c) => c.name === shortCol)) {
        return shortCol;
      }
    }

    // 5. Fallback for standalone V2 models (never return `table.column` as an output alias when
    //    `as` wasn't specified — derive short column or `table_column` if prependTableNameToAlias)
    if (explicitAlias) return explicitAlias;
    if (sourceRef) {
      const { table, column: shortCol } = getTableAndColumnParts(sourceRef);
      if (prepend && table && shortCol && !v2Agg && !(isPlainObject(entry) && entry.function)) {
        return `${table}_${shortCol}`;
      }
      return shortCol || sourceRef;
    }
    return '';
  };

  // Build authoritative `data.fields`
  const dataFields = [];
  const seenFieldNames = new Set();
  const pushDataField = (name, type) => {
    const clean = String(name || '').trim();
    if (!clean || clean === '*' || seenFieldNames.has(clean)) return;
    seenFieldNames.add(clean);
    dataFields.push({ name: clean, type: type || 'string' });
  };

  if (backendMetaCols.length) {
    // Tier 1: Backend SQL result metadata (most reliable, includes every SELECT column/mark)
    backendMetaCols.forEach((col, idx) => {
      const matchedField = findMatchingActiveField(col.name, idx);
      const matchedV2 = findMatchingV2Entry(col.name, matchedField);
      const resolvedType = normalizeBackendResultType(
        col.rawType,
        matchedField,
        matchedV2,
      );
      pushDataField(col.name, resolvedType);
    });
  } else if (selectedFields.length) {
    // Tier 2/3 with live HReport fields (in exact SELECT order; includes mark fields like `color`)
    selectedFields.forEach((field) => {
      const alias =
        (field.id && fieldIdToAlias.get(field.id)) ||
        getFieldDisplayAlias(field) ||
        getShortIdentifier(field.column || '');
      const matchedV2 = findMatchingV2Entry(alias, field);
      const resolvedType = normalizeBackendResultType('', field, matchedV2);
      pushDataField(alias, resolvedType);
    });
  } else {
    // Standalone / pure V2 model (with optional backend SQL string & no activeReport.fields):
    // preserve every visible shelf/mark field while resolving against SQL aliases where present.
    v2Entries.forEach((entry) => {
      if (isPlainObject(entry) && (entry.kind || (entry.hidden && !entry.includeInResult))) {
        return;
      }
      const alias = resolveV2EntryAlias(entry);
      const matchedCol = authoritativeColumns.find((c) => c.name === alias);
      const resolvedType = normalizeBackendResultType(
        matchedCol?.rawType || '',
        null,
        entry,
      );
      pushDataField(alias, resolvedType);
    });
    authoritativeColumns.forEach((col) => {
      if (col.name && !seenFieldNames.has(col.name)) {
        pushDataField(col.name, normalizeBackendResultType(col.rawType, null, null));
      }
    });
  }

  const resolveColumnAliases = () => {
    if (allFields.length) {
      const cols = allFields
        .filter(
          (f) =>
            f &&
            f.addedAs === 'column' &&
            !f.custom_frontend_field &&
            !f.hidden &&
            !f.hiddenIncludeInResultSet,
        )
        .map(
          (f) =>
            (f.id && fieldIdToAlias.get(f.id)) ||
            getFieldDisplayAlias(f) ||
            getShortIdentifier(f.column || ''),
        )
        .filter(Boolean);
      if (cols.length) return cols;
    }
    return (Array.isArray(v2.columns) ? v2.columns : [])
      .filter((e) => !(isPlainObject(e) && (e.kind || e.hidden || e.hiddenIncludeInResultSet)))
      .map(resolveV2EntryAlias)
      .filter(Boolean);
  };

  const resolveRowAliases = () => {
    if (allFields.length) {
      const rows = allFields
        .filter(
          (f) =>
            f &&
            f.addedAs === 'row' &&
            !f.custom_frontend_field &&
            !f.hidden &&
            !f.hiddenIncludeInResultSet,
        )
        .map(
          (f) =>
            (f.id && fieldIdToAlias.get(f.id)) ||
            getFieldDisplayAlias(f) ||
            getShortIdentifier(f.column || ''),
        )
        .filter(Boolean);
      if (rows.length) return rows;
    }
    return (Array.isArray(v2.rows) ? v2.rows : [])
      .filter((e) => !(isPlainObject(e) && (e.kind || e.hidden || e.hiddenIncludeInResultSet)))
      .map(resolveV2EntryAlias)
      .filter(Boolean);
  };

  const resolveMarkEncodings = (rawEncodings = {}, markEntry = null) => {
    const out = {};
    const fieldsById = new Map(
      allFields.filter((f) => f && f.id).map((f) => [f.id, f]),
    );

    MARK_ENCODING_CHANNELS.forEach((channel) => {
      const bucketFields = Array.isArray(markEntry?.[channel]?.fields)
        ? markEntry[channel].fields
        : [];
      const resolvedList = [];
      const seen = new Set();
      const pushAlias = (val) => {
        const clean = String(val || '').trim();
        if (!clean || seen.has(clean)) return;
        seen.add(clean);
        resolvedList.push(clean);
      };

      if (bucketFields.length) {
        bucketFields.forEach((ref) => {
          const fid = typeof ref === 'string' ? ref : ref?.id;
          const field = fid ? fieldsById.get(fid) : null;
          if (!field || (field.hidden && !field.hiddenIncludeInResultSet)) return;
          const resolved =
            fieldIdToAlias.get(field.id) ||
            getFieldDisplayAlias(field) ||
            getShortIdentifier(field.column || '');
          pushAlias(resolved);
        });
      }

      if (!resolvedList.length && isPlainObject(rawEncodings) && rawEncodings[channel] !== undefined) {
        const rawVal = rawEncodings[channel];
        const items = Array.isArray(rawVal) ? rawVal : [rawVal];
        items.forEach((item) => {
          pushAlias(resolveV2EntryAlias(item));
        });
      }

      if (resolvedList.length) {
        const wasArray =
          bucketFields.length > 1 ||
          Array.isArray(rawEncodings?.[channel]);
        out[channel] =
          resolvedList.length === 1 && !wasArray
            ? resolvedList[0]
            : resolvedList;
      }
    });

    return out;
  };

  return {
    dataFields,
    resolveV2EntryAlias,
    resolveColumnAliases,
    resolveRowAliases,
    resolveMarkEncodings,
  };
};

/**
 * Restores detailed V2 encoding entries from `_preserve`'s `mqlSnapshot.encodings`
 * when canonical encoding strings still match the snapshot aliases.
 */
export const restoreV2EncodingsFromSnapshot = (
  canonicalEncodings = {},
  snapshotEncodings = {},
  resolveEntryAlias = getV2EntryRawRef,
) => {
  if (!isPlainObject(canonicalEncodings)) return {};
  if (!isPlainObject(snapshotEncodings)) return canonicalEncodings;

  const restored = {};
  Object.entries(canonicalEncodings).forEach(([channel, rawVal]) => {
    const snapVal = snapshotEncodings[channel];
    if (snapVal === undefined) {
      restored[channel] = rawVal;
      return;
    }
    const snapItems = Array.isArray(snapVal) ? snapVal : [snapVal];
    const canonItems = Array.isArray(rawVal) ? rawVal : [rawVal];

    const mapped = canonItems.map((canonItem) => {
      if (typeof canonItem !== 'string') return canonItem;
      const target = canonItem.trim();
      const match = snapItems.find((snapItem) => {
        if (typeof snapItem === 'string' && snapItem.trim() === target) return true;
        return resolveEntryAlias(snapItem) === target;
      });
      return match !== undefined ? match : canonItem;
    });

    const preserveSingle =
      mapped.length === 1 &&
      !Array.isArray(rawVal) &&
      !Array.isArray(snapVal);
    restored[channel] = preserveSingle ? mapped[0] : mapped;
  });

  return restored;
};

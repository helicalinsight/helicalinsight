import { cloneDeep, isEqual, omit } from 'lodash';
import {
  fetchReportSqlQuery,
  generateReport,
} from '../../../hi-reports/utils/base';
import {
  buildMetadataMismatchReportData,
  getReportJsonFetchDecision,
  mergeReportJsonIntoReport,
  normalizeReportForFetch,
  parseReportJsonText,
  serializeReportJson,
} from '../../../hi-reports/utils/hr-json-utils';
import {
  applyModelToEmptyReport,
  buildReportModelFromReport,
  getModelDataSourceRef,
  hasModelRemappedReferences,
  isLegacyReportModel,
  resolveReportModelDependencies,
  transformReportModelToSpec,
  validateReportModelAgainstMetadata,
} from '../../../hi-reports/utils/hr-report-model-utils';
import {
  loadReportData,
  setHReportLoading,
} from '../../../../redux/actions/hreport.actions';
import { normalizeReportModelInteractions } from '../../../hi-instant-bi/utils/report-model-interactions';
import {
  decodePreserveDelta,
  encodePreserveDelta,
  formatModelObject,
} from '../schema/report-model-serializer';
import {
  normalizeUnifiedModelInput,
  stripUndefinedDeep,
} from '../schema/report-model-normalizer';
import {
  PRIMARY_ELEMENT_SKIP_TYPES,
  REPORT_MODEL_SCHEMA_VERSION,
  hasMeaningfulConfigValue,
  isPlainObject,
  isSqlQueryString,
  isTableLikeVisualizationType,
  isUnifiedReportModel,
  validateUnifiedReportModel,
} from '../schema/unified-report-schema';
import {
  buildSqlFieldMappingContext,
  MARK_ENCODING_CHANNELS,
  restoreV2EncodingsFromSnapshot,
} from '../schema/sql-result-field-mapper';
import { registerReportAdapter } from './report-adapter-registry';

// HReport Report Modal only edits Ad-Hoc reports: model.type / model.profile cannot be changed.
const HREPORT_MODEL_TYPE = 'report';
const HREPORT_MODEL_PROFILE = 'minimal';

const VIZ_CLEANUP_KEYS = [
  'colors',
  'axes',
  'labels',
  'legend',
  'formatting',
  'options',
  'customChart',
  'referenceLines',
];

const pruneEmptyCanonicalValue = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (Array.isArray(value)) {
    const cleaned = value
      .map((item) =>
        isPlainObject(item) || Array.isArray(item)
          ? pruneEmptyCanonicalValue(item)
          : item,
      )
      .filter((item) => item !== undefined);
    return cleaned.length ? cleaned : undefined;
  }
  if (isPlainObject(value)) {
    const out = {};
    Object.entries(value).forEach(([k, v]) => {
      const cleaned = pruneEmptyCanonicalValue(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    });
    return Object.keys(out).length ? out : undefined;
  }
  return value;
};

const cleanVizElementOutput = (detailElement) => {
  if (!isPlainObject(detailElement)) return detailElement;
  VIZ_CLEANUP_KEYS.forEach((key) => {
    if (!(key in detailElement)) return;
    const cleaned = pruneEmptyCanonicalValue(detailElement[key]);
    if (cleaned === undefined) {
      delete detailElement[key];
    } else {
      detailElement[key] = cleaned;
    }
  });
  return detailElement;
};

const buildHeaderBandFromViz = (viz = {}) => {
  const elements = [];
  if (viz.title !== undefined) {
    if (typeof viz.title === 'string') {
      elements.push({
        id: 'report-title',
        type: 'text',
        value: viz.title,
      });
    } else if (isPlainObject(viz.title)) {
      const { value, ...style } = viz.title;
      elements.push({
        id: 'report-title',
        type: 'text',
        value: value ?? '',
        ...(Object.keys(style).length ? { style: cloneDeep(style) } : {}),
      });
    }
  }
  if (viz.subtitle !== undefined) {
    if (typeof viz.subtitle === 'string') {
      elements.push({
        id: 'report-subtitle',
        type: 'text',
        value: viz.subtitle,
      });
    } else if (isPlainObject(viz.subtitle)) {
      const { value, ...style } = viz.subtitle;
      elements.push({
        id: 'report-subtitle',
        type: 'text',
        value: value ?? '',
        ...(Object.keys(style).length ? { style: cloneDeep(style) } : {}),
      });
    }
  }
  if (!elements.length) return null;
  return {
    name: 'header',
    label: 'Report Header',
    elements,
  };
};

const KNOWN_CANONICAL_MODEL_KEYS = new Set([
  'version',
  // `id` is no longer emitted; listing it here drops a pasted legacy `id` on Apply
  // instead of preserving it in `_preserve` and re-emitting it.
  'id',
  'name',
  'type',
  'profile',
  'theme',
  'dependency',
  'data',
  'filters',
  'filterExpression',
  'bands',
  'groups',
  'advance',
  'advanced',
  'export',
  '_preserve',
  'extensions',
]);

const HREPORT_FILTER_TYPE_TO_CANONICAL = {
  multiSelect: 'multi-select',
  singleSelect: 'single-select',
  date: 'date',
  dateTime: 'date-time',
  dateRange: 'date-range',
  dateTimeRange: 'date-time-range',
  input: 'input',
};

/**
 * Converts the internal HReport v2 model produced by `buildReportModelFromReport`
 * into the finalized Isomorphic Report Schema (`model:` envelope, `profile: minimal`).
 * Note: `layout` is intentionally omitted from modal output per schema spec, while
 * `dependency`, `theme`, `export`, and any `_`/`__`/unknown properties are preserved.
 */
export const v2ToUnifiedHReportModel = (v2, activeReport = {}) => {
  if (!isPlainObject(v2) || Object.keys(v2).length === 0) {
    return {};
  }

  // Extract any preserved model extras (unknownTopLevel.__modelExtras) so theme, export,
  // and _/__ keys round-trip cleanly at root of `model` without polluting `_preserve`.
  const decodedPreserve = decodePreserveDelta(v2._preserve);
  let modelExtras = {};
  let basePreserveObj = isPlainObject(decodedPreserve)
    ? cloneDeep(decodedPreserve)
    : {};
  const rawExtras =
    decodedPreserve?.unknownTopLevel?.__modelExtras ||
    decodedPreserve?.__modelExtras;
  if (isPlainObject(rawExtras)) {
    modelExtras = cloneDeep(rawExtras);
    if (isPlainObject(basePreserveObj.unknownTopLevel)) {
      delete basePreserveObj.unknownTopLevel.__modelExtras;
      if (!Object.keys(basePreserveObj.unknownTopLevel).length) {
        delete basePreserveObj.unknownTopLevel;
      }
    }
    delete basePreserveObj.__modelExtras;
  }

  const reportName = v2.report?.name;
  const origColumns = Array.isArray(v2.columns) ? v2.columns : [];
  const origRows = Array.isArray(v2.rows) ? v2.rows : [];
  const origMeasures = isPlainObject(v2.measures) ? v2.measures : undefined;
  const hasMql = Boolean(
    origColumns.length ||
      origRows.length ||
      origMeasures ||
      isPlainObject(modelExtras.mqlExtras),
  );
  const sqlMapping = buildSqlFieldMappingContext(v2, activeReport);
  const derivedFields = sqlMapping.dataFields;

  const dependencyBlock = {};
  if (v2.data?.source) dependencyBlock.source = v2.data.source;
  if (v2.data?.location !== undefined && v2.data.location !== '') {
    dependencyBlock.location = v2.data.location;
  }
  if (v2.data?.type === 'cube') dependencyBlock.type = 'cube';

  const bands = [];
  const viz = isPlainObject(v2.visualization) ? v2.visualization : {};
  const headerBand = buildHeaderBandFromViz(viz);
  if (headerBand) bands.push(headerBand);

  let canonicalX = [];
  let canonicalY = [];
  const hasDetailContent = Boolean(Object.keys(viz).length || hasMql);
  if (hasDetailContent) {
    const vizType = viz.type || 'table';
    const restViz = omit(viz, [
      'type',
      'title',
      'subtitle',
      'x',
      'y',
      'x-axis',
      'y-axis',
    ]);
    const detailElement = {
      id: 'primary-viz',
      type: vizType,
      ...cloneDeep(restViz),
    };

    const colAliases = sqlMapping.resolveColumnAliases();
    const rowAliases = sqlMapping.resolveRowAliases();
    canonicalX = colAliases;
    canonicalY = rowAliases;
    const allMark = Array.isArray(activeReport?.marksList)
      ? activeReport.marksList.find((m) => m?.value === '_all_')
      : null;
    const normalizedMarkEncodings = sqlMapping.resolveMarkEncodings(
      detailElement.encodings,
      allMark,
    );

    if (!isTableLikeVisualizationType(vizType)) {
      const existingEncodings = isPlainObject(detailElement.encodings)
        ? cloneDeep(detailElement.encodings)
        : {};
      const customChannels = omit(existingEncodings, [
        'x-axis',
        'y-axis',
        'x',
        'y',
        ...MARK_ENCODING_CHANNELS,
      ]);
      const gogEncodings = {};
      const fallbackX =
        existingEncodings['x-axis'] !== undefined
          ? existingEncodings['x-axis']
          : existingEncodings.x !== undefined
          ? existingEncodings.x
          : viz['x-axis'] !== undefined
          ? viz['x-axis']
          : viz.x;
      const fallbackY =
        existingEncodings['y-axis'] !== undefined
          ? existingEncodings['y-axis']
          : existingEncodings.y !== undefined
          ? existingEncodings.y
          : viz['y-axis'] !== undefined
          ? viz['y-axis']
          : viz.y;
      if (colAliases.length) {
        gogEncodings['x-axis'] =
          colAliases.length === 1 ? colAliases[0] : colAliases;
      } else if (fallbackX !== undefined) {
        gogEncodings['x-axis'] = cloneDeep(fallbackX);
      }
      if (rowAliases.length) {
        gogEncodings['y-axis'] =
          rowAliases.length === 1 ? rowAliases[0] : rowAliases;
      } else if (fallbackY !== undefined) {
        gogEncodings['y-axis'] = cloneDeep(fallbackY);
      }
      const mergedEncodings = {
        ...gogEncodings,
        ...normalizedMarkEncodings,
        ...customChannels,
      };
      if (Object.keys(mergedEncodings).length) {
        detailElement.encodings = mergedEncodings;
      } else {
        delete detailElement.encodings;
      }
    } else if (Object.keys(normalizedMarkEncodings).length) {
      const customChannels = omit(detailElement.encodings || {}, [
        'x-axis',
        'y-axis',
        'x',
        'y',
        ...MARK_ENCODING_CHANNELS,
      ]);
      detailElement.encodings = {
        ...normalizedMarkEncodings,
        ...customChannels,
      };
    }

    if (Array.isArray(detailElement.series)) {
      const activeMarks = Array.isArray(activeReport?.marksList)
        ? activeReport.marksList
        : [];
      detailElement.series = detailElement.series.map((seriesItem) => {
        if (!isPlainObject(seriesItem)) return seriesItem;
        const nextSeries = cloneDeep(seriesItem);
        const rawField = seriesItem.field;
        if (rawField) {
          nextSeries.field =
            sqlMapping.resolveV2EntryAlias(rawField) || rawField;
        }
        const matchingMark = activeMarks.find(
          (m) =>
            m &&
            m.value !== '_all_' &&
            (m.value === nextSeries.field || m.value === rawField),
        );
        const seriesMarkEnc = sqlMapping.resolveMarkEncodings(
          seriesItem.encodings,
          matchingMark,
        );
        const existingSeriesEnc = isPlainObject(seriesItem.encodings)
          ? seriesItem.encodings
          : {};
        const seriesX =
          existingSeriesEnc['x-axis'] !== undefined
            ? existingSeriesEnc['x-axis']
            : existingSeriesEnc.x;
        const seriesY =
          existingSeriesEnc['y-axis'] !== undefined
            ? existingSeriesEnc['y-axis']
            : existingSeriesEnc.y;
        const seriesCustomChannels = omit(existingSeriesEnc, [
          'x-axis',
          'y-axis',
          'x',
          'y',
          ...MARK_ENCODING_CHANNELS,
        ]);
        const mergedSeriesEnc = {
          ...(seriesX !== undefined ? { 'x-axis': cloneDeep(seriesX) } : {}),
          ...(seriesY !== undefined ? { 'y-axis': cloneDeep(seriesY) } : {}),
          ...seriesMarkEnc,
          ...cloneDeep(seriesCustomChannels),
        };
        if (Object.keys(mergedSeriesEnc).length) {
          nextSeries.encodings = mergedSeriesEnc;
        } else {
          delete nextSeries.encodings;
        }
        return nextSeries;
      });
    }

    cleanVizElementOutput(detailElement);

    bands.push({
      name: 'Minimal',
      label: 'Analysis Body',
      elements: [detailElement],
    });
  }

  const dataBlock = {};
  const backendSql =
    typeof activeReport?.sqlString === 'string' && activeReport.sqlString.trim()
      ? activeReport.sqlString
      : '';
  if (backendSql) {
    dataBlock.query = backendSql;
  }
  if (derivedFields.length) {
    dataBlock.fields = derivedFields;
  }

  // Persist internal MQL shelf, hidden data execution options/limit, & raw encoding snapshot inside _preserve without frontend SQL conversion
  const hasDataLimit = v2.data?.limit !== undefined;
  const hasDataOptions =
    isPlainObject(v2.data?.options) && Object.keys(v2.data.options).length > 0;
  if (hasMql || hasDataLimit || hasDataOptions) {
    const rawSeriesEncodings = Array.isArray(viz.series)
      ? viz.series
          .filter(
            (s) =>
              isPlainObject(s) &&
              isPlainObject(s.encodings) &&
              Object.keys(s.encodings).length,
          )
          .map((s) => ({
            field: s.field,
            encodings: cloneDeep(s.encodings),
          }))
      : [];
    basePreserveObj.unknownTopLevel = {
      ...(isPlainObject(basePreserveObj.unknownTopLevel)
        ? basePreserveObj.unknownTopLevel
        : {}),
      __modelExtras: {
        mqlSnapshot: {
          columns: cloneDeep(origColumns),
          rows: cloneDeep(origRows),
          ...(origMeasures ? { measures: cloneDeep(origMeasures) } : {}),
          ...(hasDataLimit ? { limit: v2.data.limit } : {}),
          ...(hasDataOptions ? { options: cloneDeep(v2.data.options) } : {}),
          ...(canonicalX.length ? { canonicalX: cloneDeep(canonicalX) } : {}),
          ...(canonicalY.length ? { canonicalY: cloneDeep(canonicalY) } : {}),
          ...(derivedFields.length
            ? { canonicalFields: derivedFields.map((f) => f.name) }
            : {}),
          ...(isPlainObject(viz.encodings) && Object.keys(viz.encodings).length
            ? { encodings: cloneDeep(viz.encodings) }
            : {}),
          ...(rawSeriesEncodings.length
            ? { seriesEncodings: rawSeriesEncodings }
            : {}),
          ...(isPlainObject(modelExtras.mqlExtras)
            ? { mqlExtras: cloneDeep(modelExtras.mqlExtras) }
            : {}),
        },
      },
    };
  }

  const rootExtras = isPlainObject(modelExtras.rootExtras)
    ? cloneDeep(modelExtras.rootExtras)
    : {};
  // Also carry forward any extra top-level keys directly attached on v2 (e.g. theme, export, __meta)
  Object.entries(v2).forEach(([k, v]) => {
    if (
      ![
        'report',
        'data',
        'columns',
        'rows',
        'measures',
        'filters',
        'filterExpression',
        'visualization',
        'advanced',
        '_preserve',
      ].includes(k) &&
      v !== undefined
    ) {
      rootExtras[k] = cloneDeep(v);
    }
  });

  // Resolve root-level `theme` and `export` (lifting from unknownTopLevel or activeReport if present,
  // otherwise emitting explicit `null` placeholders without inventing defaults).
  let resolvedTheme = rootExtras.theme;
  if (
    resolvedTheme === undefined &&
    basePreserveObj.unknownTopLevel?.theme !== undefined
  ) {
    resolvedTheme = cloneDeep(basePreserveObj.unknownTopLevel.theme);
  }
  if (resolvedTheme === undefined && activeReport?.theme !== undefined) {
    resolvedTheme = cloneDeep(activeReport.theme);
  }

  let resolvedExport = rootExtras.export;
  if (
    resolvedExport === undefined &&
    basePreserveObj.unknownTopLevel?.export !== undefined
  ) {
    resolvedExport = cloneDeep(basePreserveObj.unknownTopLevel.export);
  }
  if (resolvedExport === undefined && activeReport?.export !== undefined) {
    resolvedExport = cloneDeep(activeReport.export);
  }

  if (isPlainObject(basePreserveObj.unknownTopLevel)) {
    delete basePreserveObj.unknownTopLevel.theme;
    delete basePreserveObj.unknownTopLevel.export;
    if (!Object.keys(basePreserveObj.unknownTopLevel).length) {
      delete basePreserveObj.unknownTopLevel;
    }
  }

  const cleanPreserveStr = Object.keys(basePreserveObj).length
    ? encodePreserveDelta(basePreserveObj)
    : undefined;

  const activeFilters = Array.isArray(activeReport?.filters)
    ? activeReport.filters
    : [];
  const normalizedFilters = Array.isArray(v2.filters)
    ? v2.filters.map((flt, idx) => {
        if (!isPlainObject(flt) || flt.expression !== undefined) {
          return cloneDeep(flt);
        }
        const nextFlt = cloneDeep(flt);
        if (
          typeof nextFlt.filterType === 'string' &&
          HREPORT_FILTER_TYPE_TO_CANONICAL[nextFlt.filterType]
        ) {
          const canonicalType =
            HREPORT_FILTER_TYPE_TO_CANONICAL[nextFlt.filterType];
          if (nextFlt.type === undefined) {
            nextFlt.type = canonicalType;
          }
          if (nextFlt.type === canonicalType) {
            delete nextFlt.filterType;
          }
        }
        const srcFlt = activeFilters[idx];
        if (
          srcFlt &&
          !srcFlt.custom &&
          typeof srcFlt.column === 'string' &&
          srcFlt.column.includes('.')
        ) {
          nextFlt.field = srcFlt.column.trim();
        }
        return nextFlt;
      })
    : [];

  const model = {
    version: REPORT_MODEL_SCHEMA_VERSION,
    ...(reportName ? { name: reportName } : {}),
    type: HREPORT_MODEL_TYPE,
    profile: HREPORT_MODEL_PROFILE,
    ...(hasMeaningfulConfigValue(resolvedTheme)
      ? { theme: resolvedTheme }
      : {}),
    ...(Object.keys(dependencyBlock).length
      ? { dependency: dependencyBlock }
      : {}),
    ...(Object.keys(dataBlock).length ? { data: dataBlock } : {}),
    ...(normalizedFilters.length ? { filters: normalizedFilters } : {}),
    ...(Array.isArray(v2.filterExpression) && v2.filterExpression.length
      ? { filterExpression: cloneDeep(v2.filterExpression) }
      : {}),
    ...(bands.length ? { bands } : {}),
    ...(isPlainObject(v2.advanced) && Object.keys(v2.advanced).length
      ? { advance: cloneDeep(v2.advanced) }
      : {}),
    ...(hasMeaningfulConfigValue(resolvedExport)
      ? { export: resolvedExport }
      : {}),
    ...omit(rootExtras, ['theme', 'export', 'layout']),
    ...(cleanPreserveStr ? { _preserve: cleanPreserveStr } : {}),
  };

  return stripUndefinedDeep({ model }) || {};
};

const normalizeUnifiedFilterForHReport = (flt) => {
  if (!isPlainObject(flt)) return flt;
  const next = cloneDeep(flt);
  if (next.values === undefined && next.value !== undefined) {
    next.values = Array.isArray(next.value) ? next.value : [next.value];
  }
  if (!next.operator) {
    if (next.type === 'multi-select') next.operator = 'in';
    else if (next.type === 'date-range' || next.type === 'date-time-range')
      next.operator = 'between';
    else if (next.type === 'select' || next.type === 'single-select')
      next.operator = 'equals';
  }
  if (!next.field && next.id) {
    next.field = next.id;
  }
  if (next.type && !next.filterType) {
    const typeMap = {
      'multi-select': 'multiSelect',
      'single-select': 'singleSelect',
      select: 'singleSelect',
      date: 'date',
      'date-time': 'dateTime',
      'date-range': 'dateRange',
      'date-time-range': 'dateTimeRange',
      input: 'input',
    };
    if (typeMap[next.type]) next.filterType = typeMap[next.type];
  }
  return next;
};

const extractTitleFromBandElement = (el) => {
  if (!isPlainObject(el)) return undefined;
  const style = isPlainObject(el.style) ? el.style : {};
  if (!Object.keys(style).length) {
    return el.value ?? '';
  }
  return {
    value: el.value ?? '',
    ...cloneDeep(style),
  };
};

/**
 * Converts a parsed Isomorphic Report Model (`{ model: ... }`) into the HReport v2
 * intermediate object expected by `transformReportModelToSpec`, while passing legacy
 * Instant BI and unwrapped HReport v2 inputs through unchanged.
 */
export const unifiedHReportModelToV2 = (parsedInput) => {
  if (!isPlainObject(parsedInput)) return parsedInput;
  if (isLegacyReportModel(parsedInput)) return parsedInput;

  const normalized = normalizeUnifiedModelInput(
    parsedInput,
    HREPORT_MODEL_PROFILE,
  );
  if (normalized.format !== 'unified') {
    return parsedInput;
  }

  const m = normalized.model?.model || {};
  const dep = isPlainObject(m.dependency) ? m.dependency : {};
  const data = isPlainObject(m.data) ? m.data : {};
  const mql = isPlainObject(data.mql)
    ? data.mql
    : isPlainObject(data.query)
    ? data.query
    : null;
  const decodedPreserve = decodePreserveDelta(m._preserve);
  const mqlSnapshot =
    decodedPreserve?.unknownTopLevel?.__modelExtras?.mqlSnapshot ||
    decodedPreserve?.__modelExtras?.mqlSnapshot ||
    null;
  const bands = Array.isArray(m.bands) ? m.bands : [];

  const headerBand = bands.find((b) => b?.name === 'header');
  const detailBand =
    bands.find((b) => b?.name === 'Minimal' || b?.name === 'detail') ||
    bands[0];
  const detailElements = Array.isArray(detailBand?.elements)
    ? detailBand.elements
    : [];

  // Primary element: prefer first chart/table/card element over plain text
  const primaryEl =
    detailElements.find(
      (el) => el && el.type && !PRIMARY_ELEMENT_SKIP_TYPES.includes(el.type),
    ) ||
    detailElements[0] ||
    null;

  const resolvedDataOptions = isPlainObject(data.options)
    ? data.options
    : isPlainObject(mqlSnapshot?.options)
    ? mqlSnapshot.options
    : undefined;

  // Build visualization block
  const snapshotMapping = mqlSnapshot
    ? buildSqlFieldMappingContext(
        {
          columns: Array.isArray(mqlSnapshot.columns)
            ? mqlSnapshot.columns
            : [],
          rows: Array.isArray(mqlSnapshot.rows) ? mqlSnapshot.rows : [],
          measures: isPlainObject(mqlSnapshot.measures)
            ? mqlSnapshot.measures
            : undefined,
          data: {
            options: resolvedDataOptions,
          },
          visualization: {
            encodings: isPlainObject(mqlSnapshot.encodings)
              ? mqlSnapshot.encodings
              : undefined,
          },
        },
        {
          sqlString: typeof data.query === 'string' ? data.query : '',
          sqlMetadata: Array.isArray(data.fields)
            ? data.fields
                .filter((f) => f && f.name)
                .map((f) => ({ name: f.name, type: f.type }))
            : undefined,
        },
      )
    : null;
  const vizBlock = {};
  if (primaryEl) {
    // Pass every visualization key through losslessly; only drop element-level
    // identity/binding keys that are re-derived from data/query on the HReport side.
    const ELEMENT_ONLY_KEYS = new Set([
      'id',
      'x',
      'y',
      'x-axis',
      'y-axis',
      'columns',
      'position',
      'label',
    ]);
    Object.entries(primaryEl).forEach(([k, v]) => {
      if (ELEMENT_ONLY_KEYS.has(k) || v === undefined) return;
      if (k === 'encodings' && isPlainObject(v)) {
        const markEncodings = omit(v, ['x-axis', 'y-axis', 'x', 'y']);
        const restoredEncodings =
          snapshotMapping && isPlainObject(mqlSnapshot?.encodings)
            ? restoreV2EncodingsFromSnapshot(
                markEncodings,
                mqlSnapshot.encodings,
                snapshotMapping.resolveV2EntryAlias,
              )
            : markEncodings;
        if (Object.keys(restoredEncodings).length) {
          vizBlock.encodings = cloneDeep(restoredEncodings);
        }
        return;
      }
      if (k === 'series' && Array.isArray(v)) {
        vizBlock.series = v.map((s) => {
          if (!isPlainObject(s)) return cloneDeep(s);
          const next = cloneDeep(s);
          const snapSeries = Array.isArray(mqlSnapshot?.seriesEncodings)
            ? mqlSnapshot.seriesEncodings.find(
                (se) =>
                  se &&
                  (se.field === next.field ||
                    (snapshotMapping &&
                      snapshotMapping.resolveV2EntryAlias(se.field) ===
                        next.field)),
              )
            : null;
          if (snapSeries) {
            if (snapSeries.field) next.field = snapSeries.field;
            if (
              isPlainObject(next.encodings) &&
              isPlainObject(snapSeries.encodings) &&
              snapshotMapping
            ) {
              next.encodings = cloneDeep(
                restoreV2EncodingsFromSnapshot(
                  next.encodings,
                  snapSeries.encodings,
                  snapshotMapping.resolveV2EntryAlias,
                ),
              );
            }
          }
          return next;
        });
        return;
      }
      vizBlock[k] = cloneDeep(v);
    });
  }

  if (headerBand && Array.isArray(headerBand.elements)) {
    const titleEl =
      headerBand.elements.find((e) => e?.id === 'report-title') ||
      headerBand.elements.find((e) => e?.type === 'text');
    const subTitleEl = headerBand.elements.find(
      (e) => e?.id === 'report-subtitle',
    );
    if (titleEl && vizBlock.title === undefined) {
      vizBlock.title = extractTitleFromBandElement(titleEl);
    }
    if (subTitleEl && vizBlock.subtitle === undefined) {
      vizBlock.subtitle = extractTitleFromBandElement(subTitleEl);
    }
  }

  // Reconcile explicit canonical YAML/JSON field edits (`x-axis`, `y-axis`, `columns`,
  // `data.fields`) against `_preserve.mqlSnapshot` so user edits always take priority
  // over stale snapshot fields while untouched entries retain full MQL metadata.
  const toArray = (v) => (Array.isArray(v) ? v : v ? [v] : []);
  const arraysEqual = (a = [], b = []) =>
    a.length === b.length && a.every((item, idx) => item === b[idx]);
  const isHiddenOrSpecialV2Entry = (entry) =>
    isPlainObject(entry) &&
    Boolean(entry.kind || entry.hidden || entry.hiddenIncludeInResultSet);
  const extractEntryFallbackAlias = (entry) => {
    if (typeof entry === 'string') return entry.trim();
    if (!isPlainObject(entry)) return '';
    return String(
      entry.as ||
        entry.name ||
        entry.alias ||
        entry.field ||
        entry.column ||
        '',
    )
      .split('.')
      .pop()
      .trim();
  };

  let columns = [];
  let rows = [];
  let measures;
  let hasExplicitShelfEdits = false;
  const colMetaRemap = new Map();
  const rowMetaRemap = new Map();

  if (mql) {
    columns = Array.isArray(mql.columns) ? cloneDeep(mql.columns) : [];
    rows = Array.isArray(mql.rows) ? cloneDeep(mql.rows) : [];
    measures = isPlainObject(mql.measures)
      ? cloneDeep(mql.measures)
      : undefined;
  } else if (
    mqlSnapshot &&
    (mqlSnapshot.columns?.length ||
      mqlSnapshot.rows?.length ||
      mqlSnapshot.measures)
  ) {
    const snapCols = Array.isArray(mqlSnapshot.columns)
      ? mqlSnapshot.columns
      : [];
    const snapRows = Array.isArray(mqlSnapshot.rows) ? mqlSnapshot.rows : [];
    const snapVisibleCols = [];
    let visColCounter = 0;
    snapCols.forEach((entry, origIdx) => {
      if (isHiddenOrSpecialV2Entry(entry)) return;
      const alias =
        (Array.isArray(mqlSnapshot.canonicalX) &&
          mqlSnapshot.canonicalX[visColCounter]) ||
        (snapshotMapping ? snapshotMapping.resolveV2EntryAlias(entry) : '') ||
        extractEntryFallbackAlias(entry);
      snapVisibleCols.push({ origIdx, shelf: 'col', entry, alias });
      visColCounter += 1;
    });

    const snapVisibleRows = [];
    let visRowCounter = 0;
    snapRows.forEach((entry, origIdx) => {
      if (isHiddenOrSpecialV2Entry(entry)) return;
      const alias =
        (Array.isArray(mqlSnapshot.canonicalY) &&
          mqlSnapshot.canonicalY[visRowCounter]) ||
        (snapshotMapping ? snapshotMapping.resolveV2EntryAlias(entry) : '') ||
        extractEntryFallbackAlias(entry);
      snapVisibleRows.push({ origIdx, shelf: 'row', entry, alias });
      visRowCounter += 1;
    });

    const xSource = primaryEl
      ? primaryEl.encodings?.['x-axis'] ??
        primaryEl.encodings?.x ??
        primaryEl['x-axis'] ??
        primaryEl.x
      : undefined;
    const ySource = primaryEl
      ? primaryEl.encodings?.['y-axis'] ??
        primaryEl.encodings?.y ??
        primaryEl['y-axis'] ??
        primaryEl.y
      : undefined;
    const hasAxisEncodings = xSource !== undefined || ySource !== undefined;
    const actualFields = Array.isArray(data.fields)
      ? data.fields
          .map((f) => (typeof f === 'string' ? f : f?.name))
          .filter(Boolean)
      : [];
    const expectedFields =
      Array.isArray(mqlSnapshot.canonicalFields) &&
      mqlSnapshot.canonicalFields.length
        ? mqlSnapshot.canonicalFields
        : null;

    if (hasAxisEncodings) {
      const editedX = xSource !== undefined ? toArray(xSource) : [];
      const editedY = ySource !== undefined ? toArray(ySource) : [];
      const expectedX = snapVisibleCols.map((s) => s.alias);
      const expectedY = snapVisibleRows.map((s) => s.alias);
      const axisChanged =
        (xSource !== undefined && !arraysEqual(editedX, expectedX)) ||
        (ySource !== undefined && !arraysEqual(editedY, expectedY));

      if (axisChanged) {
        hasExplicitShelfEdits = true;
        const usedSnapItems = new Set();
        const consumeSnapshotMatch = (item, preferredShelf) => {
          if (typeof item !== 'string') return null;
          const target = item.trim();
          const pools =
            preferredShelf === 'col'
              ? [snapVisibleCols, snapVisibleRows]
              : [snapVisibleRows, snapVisibleCols];
          for (const pool of pools) {
            const match = pool.find(
              (s) => !usedSnapItems.has(s) && s.alias === target,
            );
            if (match) {
              usedSnapItems.add(match);
              return match;
            }
          }
          return null;
        };

        if (xSource !== undefined) {
          editedX.forEach((item, newIdx) => {
            const match = consumeSnapshotMatch(item, 'col');
            if (match) {
              columns.push(cloneDeep(match.entry));
              if (match.shelf === 'col')
                colMetaRemap.set(newIdx, match.origIdx);
            } else {
              columns.push(cloneDeep(item));
            }
          });
          snapCols.forEach((entry, origIdx) => {
            if (isHiddenOrSpecialV2Entry(entry)) {
              const newIdx = columns.length;
              columns.push(cloneDeep(entry));
              colMetaRemap.set(newIdx, origIdx);
            }
          });
        } else {
          columns = cloneDeep(snapCols);
          snapCols.forEach((_, origIdx) => colMetaRemap.set(origIdx, origIdx));
        }

        if (ySource !== undefined) {
          editedY.forEach((item, newIdx) => {
            const match = consumeSnapshotMatch(item, 'row');
            if (match) {
              rows.push(cloneDeep(match.entry));
              if (match.shelf === 'row')
                rowMetaRemap.set(newIdx, match.origIdx);
            } else {
              rows.push(cloneDeep(item));
            }
          });
          snapRows.forEach((entry, origIdx) => {
            if (isHiddenOrSpecialV2Entry(entry)) {
              const newIdx = rows.length;
              rows.push(cloneDeep(entry));
              rowMetaRemap.set(newIdx, origIdx);
            }
          });
        } else {
          rows = cloneDeep(snapRows);
          snapRows.forEach((_, origIdx) => rowMetaRemap.set(origIdx, origIdx));
        }
      } else if (
        expectedFields &&
        actualFields.length &&
        !arraysEqual(actualFields, expectedFields)
      ) {
        // User edited `data.fields` on a chart without modifying `x-axis`/`y-axis`
        hasExplicitShelfEdits = true;
        const renameMap = new Map();
        if (expectedFields.length === actualFields.length) {
          expectedFields.forEach((oldName, idx) => {
            if (oldName !== actualFields[idx]) {
              renameMap.set(oldName, actualFields[idx]);
            }
          });
        }
        const actualSet = new Set(actualFields);
        const visColAliasByOrig = new Map(
          snapVisibleCols.map((s) => [s.origIdx, s.alias]),
        );
        const visRowAliasByOrig = new Map(
          snapVisibleRows.map((s) => [s.origIdx, s.alias]),
        );

        snapCols.forEach((entry, origIdx) => {
          if (isHiddenOrSpecialV2Entry(entry)) {
            colMetaRemap.set(columns.length, origIdx);
            columns.push(cloneDeep(entry));
            return;
          }
          const alias = visColAliasByOrig.get(origIdx) || '';
          if (renameMap.has(alias)) {
            columns.push(renameMap.get(alias));
          } else if (actualSet.has(alias)) {
            colMetaRemap.set(columns.length, origIdx);
            columns.push(cloneDeep(entry));
          }
        });

        snapRows.forEach((entry, origIdx) => {
          if (isHiddenOrSpecialV2Entry(entry)) {
            rowMetaRemap.set(rows.length, origIdx);
            rows.push(cloneDeep(entry));
            return;
          }
          const alias = visRowAliasByOrig.get(origIdx) || '';
          if (renameMap.has(alias)) {
            rows.push(renameMap.get(alias));
          } else if (actualSet.has(alias)) {
            rowMetaRemap.set(rows.length, origIdx);
            rows.push(cloneDeep(entry));
          }
        });

        // Propagate `data.fields` renames into chart mark encodings / series if unchanged
        if (renameMap.size) {
          if (isPlainObject(vizBlock.encodings)) {
            Object.entries(vizBlock.encodings).forEach(([ch, val]) => {
              if (typeof val === 'string' && renameMap.has(val)) {
                vizBlock.encodings[ch] = renameMap.get(val);
              } else if (Array.isArray(val)) {
                vizBlock.encodings[ch] = val.map((item) =>
                  typeof item === 'string' && renameMap.has(item)
                    ? renameMap.get(item)
                    : item,
                );
              }
            });
          }
          if (Array.isArray(vizBlock.series)) {
            vizBlock.series = vizBlock.series.map((s) =>
              isPlainObject(s) &&
              typeof s.field === 'string' &&
              renameMap.has(s.field)
                ? { ...s, field: renameMap.get(s.field) }
                : s,
            );
          }
        }

        // Append any brand-new non-mark fields added to `data.fields`
        const markReferencedAliases = new Set();
        if (isPlainObject(vizBlock.encodings)) {
          Object.values(vizBlock.encodings).forEach((v) => {
            toArray(v).forEach((item) => {
              if (typeof item === 'string') markReferencedAliases.add(item);
            });
          });
        }
        const expectedSet = new Set(expectedFields);
        actualFields.forEach((fname) => {
          if (!expectedSet.has(fname) && !markReferencedAliases.has(fname)) {
            columns.push(fname);
          }
        });
      } else {
        columns = cloneDeep(snapCols);
        rows = cloneDeep(snapRows);
      }
    } else {
      // Table / GridTable / Pivot (no x-axis/y-axis): compare element.columns or data.fields
      const tableCols = Array.isArray(primaryEl?.columns)
        ? primaryEl.columns
            .map((c) => (typeof c === 'string' ? c : c?.field))
            .filter(Boolean)
        : [];
      const editedTableFields = tableCols.length ? tableCols : actualFields;
      const expectedTableFields = expectedFields || [
        ...snapVisibleCols.map((s) => s.alias),
        ...snapVisibleRows.map((s) => s.alias),
      ];

      if (
        editedTableFields.length &&
        !arraysEqual(editedTableFields, expectedTableFields)
      ) {
        hasExplicitShelfEdits = true;
        const allVisibleSnap = [
          ...snapCols
            .filter((e) => !isHiddenOrSpecialV2Entry(e))
            .map((entry, idx) => {
              const vis = snapVisibleCols.find((s) => s.entry === entry);
              return (
                vis || {
                  origIdx: idx,
                  shelf: 'col',
                  entry,
                  alias: extractEntryFallbackAlias(entry),
                }
              );
            }),
          ...snapRows
            .filter((e) => !isHiddenOrSpecialV2Entry(e))
            .map((entry, idx) => {
              const vis = snapVisibleRows.find((s) => s.entry === entry);
              return (
                vis || {
                  origIdx: idx,
                  shelf: 'row',
                  entry,
                  alias: extractEntryFallbackAlias(entry),
                }
              );
            }),
        ];
        const shelfByExpectedIndex = new Map();
        const combinedSnapOrder = [...snapVisibleCols, ...snapVisibleRows];
        expectedTableFields.forEach((fname, idx) => {
          const snapMatch =
            combinedSnapOrder.find((s) => s.alias === fname) ||
            combinedSnapOrder[idx];
          if (snapMatch) shelfByExpectedIndex.set(idx, snapMatch.shelf);
        });

        const editedSet = new Set(editedTableFields);
        const usedSnapItems = new Set();
        editedTableFields.forEach((fname, idx) => {
          const exactSnap = allVisibleSnap.find(
            (s) => !usedSnapItems.has(s) && s.alias === fname,
          );
          if (exactSnap) {
            usedSnapItems.add(exactSnap);
            if (exactSnap.shelf === 'row') {
              rowMetaRemap.set(rows.length, exactSnap.origIdx);
              rows.push(cloneDeep(exactSnap.entry));
            } else {
              colMetaRemap.set(columns.length, exactSnap.origIdx);
              columns.push(cloneDeep(exactSnap.entry));
            }
            return;
          }
          // Unmatched name (positional replacement like created_date -> created_time, or new field)
          const targetShelf =
            editedTableFields.length === expectedTableFields.length
              ? shelfByExpectedIndex.get(idx) || 'col'
              : 'col';
          if (targetShelf === 'row') {
            rows.push(fname);
          } else {
            columns.push(fname);
          }
        });

        snapCols.forEach((entry, origIdx) => {
          if (isHiddenOrSpecialV2Entry(entry)) {
            colMetaRemap.set(columns.length, origIdx);
            columns.push(cloneDeep(entry));
          } else if (
            editedSet.size === 0 &&
            allVisibleSnap.every((s) => s.origIdx !== origIdx)
          ) {
            columns.push(cloneDeep(entry));
          }
        });
        snapRows.forEach((entry, origIdx) => {
          if (isHiddenOrSpecialV2Entry(entry)) {
            rowMetaRemap.set(rows.length, origIdx);
            rows.push(cloneDeep(entry));
          }
        });
      } else {
        columns = cloneDeep(snapCols);
        rows = cloneDeep(snapRows);
      }
    }

    measures = isPlainObject(mqlSnapshot.measures)
      ? cloneDeep(mqlSnapshot.measures)
      : undefined;
  } else if (primaryEl) {
    const xSource =
      primaryEl.encodings?.['x-axis'] ??
      primaryEl.encodings?.x ??
      primaryEl['x-axis'] ??
      primaryEl.x;
    const ySource =
      primaryEl.encodings?.['y-axis'] ??
      primaryEl.encodings?.y ??
      primaryEl['y-axis'] ??
      primaryEl.y;
    if (xSource || ySource) {
      columns = toArray(xSource);
      rows = toArray(ySource);
    } else if (Array.isArray(primaryEl.columns)) {
      columns = primaryEl.columns
        .map((c) => (typeof c === 'string' ? c : c?.field))
        .filter(Boolean);
    }
  }
  if (
    !columns.length &&
    !rows.length &&
    Array.isArray(data.fields) &&
    data.fields.length
  ) {
    columns = data.fields.map((f) => f?.name).filter(Boolean);
  }

  const v2Data = {};
  const resolvedSource =
    dep.source ||
    data.source ||
    data.datasource ||
    (typeof data.query === 'string' &&
    !isSqlQueryString(data.query) &&
    data.mode !== 'sql' &&
    data.mode !== 'mql'
      ? data.query
      : undefined);
  if (resolvedSource) v2Data.source = resolvedSource;
  const resolvedLocation =
    dep.location !== undefined ? dep.location : data.location;
  if (resolvedLocation !== undefined) v2Data.location = resolvedLocation;
  if (
    dep.type === 'cube' ||
    data.sourceType === 'cube' ||
    data.type === 'cube'
  ) {
    v2Data.type = 'cube';
  }
  if (data.limit !== undefined) {
    v2Data.limit = data.limit;
  } else if (mqlSnapshot?.limit !== undefined) {
    v2Data.limit = mqlSnapshot.limit;
  }
  if (resolvedDataOptions) {
    v2Data.options = cloneDeep(resolvedDataOptions);
  }

  // Preserve non-empty theme, export, hidden layout, dynamic mql extras, and unknown _ / __ root keys
  const rootExtras = {};
  if (hasMeaningfulConfigValue(m.theme)) {
    rootExtras.theme = cloneDeep(m.theme);
  }
  if (hasMeaningfulConfigValue(m.export)) {
    rootExtras.export = cloneDeep(m.export);
  }
  Object.entries(m).forEach(([k, v]) => {
    if (!KNOWN_CANONICAL_MODEL_KEYS.has(k) && v !== undefined) {
      rootExtras[k] = cloneDeep(v);
    }
  });
  const mqlExtras = isPlainObject(mqlSnapshot?.mqlExtras)
    ? cloneDeep(mqlSnapshot.mqlExtras)
    : {};
  if (mql) {
    Object.entries(mql).forEach(([k, v]) => {
      if (!['columns', 'rows', 'measures'].includes(k) && v !== undefined) {
        mqlExtras[k] = cloneDeep(v);
      }
    });
  }

  // Consume mqlSnapshot from _preserve cleanly; only keep rootExtras/mqlExtras if present.
  let cleanBasePreserve = decodedPreserve ? cloneDeep(decodedPreserve) : null;
  if (isPlainObject(cleanBasePreserve)) {
    if (isPlainObject(cleanBasePreserve.unknownTopLevel?.__modelExtras)) {
      delete cleanBasePreserve.unknownTopLevel.__modelExtras.mqlSnapshot;
      if (
        !Object.keys(cleanBasePreserve.unknownTopLevel.__modelExtras).length
      ) {
        delete cleanBasePreserve.unknownTopLevel.__modelExtras;
      }
      if (!Object.keys(cleanBasePreserve.unknownTopLevel).length) {
        delete cleanBasePreserve.unknownTopLevel;
      }
    }
    if (isPlainObject(cleanBasePreserve.__modelExtras)) {
      delete cleanBasePreserve.__modelExtras.mqlSnapshot;
      if (!Object.keys(cleanBasePreserve.__modelExtras).length) {
        delete cleanBasePreserve.__modelExtras;
      }
    }
  }

  // Remap / prune stale positional `fieldMeta` when shelf/mark fields were explicitly edited
  if (isPlainObject(cleanBasePreserve?.fieldMeta)) {
    const nextFieldMeta = { ...cleanBasePreserve.fieldMeta };
    if (hasExplicitShelfEdits) {
      Object.keys(nextFieldMeta).forEach((slotKey) => {
        if (slotKey.startsWith('col:') || slotKey.startsWith('row:')) {
          delete nextFieldMeta[slotKey];
        }
      });
      colMetaRemap.forEach((origIdx, newIdx) => {
        const metaEntry = cleanBasePreserve.fieldMeta[`col:${origIdx}`];
        if (metaEntry) nextFieldMeta[`col:${newIdx}`] = cloneDeep(metaEntry);
      });
      rowMetaRemap.forEach((origIdx, newIdx) => {
        const metaEntry = cleanBasePreserve.fieldMeta[`row:${origIdx}`];
        if (metaEntry) nextFieldMeta[`row:${newIdx}`] = cloneDeep(metaEntry);
      });
    }
    if (
      isPlainObject(mqlSnapshot?.encodings) &&
      isPlainObject(vizBlock.encodings)
    ) {
      MARK_ENCODING_CHANNELS.forEach((channel) => {
        if (
          !isEqual(vizBlock.encodings[channel], mqlSnapshot.encodings[channel])
        ) {
          Object.keys(nextFieldMeta).forEach((slotKey) => {
            if (slotKey.startsWith(`mark:${channel}:`)) {
              delete nextFieldMeta[slotKey];
            }
          });
        }
      });
    }
    if (Object.keys(nextFieldMeta).length) {
      cleanBasePreserve.fieldMeta = nextFieldMeta;
    } else {
      delete cleanBasePreserve.fieldMeta;
    }
  }

  let finalPreserve =
    isPlainObject(cleanBasePreserve) && Object.keys(cleanBasePreserve).length
      ? encodePreserveDelta(cleanBasePreserve)
      : undefined;
  if (Object.keys(rootExtras).length || Object.keys(mqlExtras).length) {
    const basePreserve = cleanBasePreserve || {};
    basePreserve.unknownTopLevel = {
      ...(isPlainObject(basePreserve.unknownTopLevel)
        ? basePreserve.unknownTopLevel
        : {}),
      __modelExtras: {
        ...(isPlainObject(basePreserve.unknownTopLevel?.__modelExtras)
          ? basePreserve.unknownTopLevel.__modelExtras
          : {}),
        ...(Object.keys(rootExtras).length ? { rootExtras } : {}),
        ...(Object.keys(mqlExtras).length ? { mqlExtras } : {}),
      },
    };
    finalPreserve = encodePreserveDelta(basePreserve);
  }

  const advanceBlock = isPlainObject(m.advance) ? m.advance : m.advanced;
  const v2 = {
    ...(m.name ? { report: { name: m.name } } : {}),
    ...(Object.keys(v2Data).length ? { data: v2Data } : {}),
    ...(columns.length ? { columns } : {}),
    ...(rows.length ? { rows } : {}),
    ...(measures ? { measures } : {}),
    ...(Array.isArray(m.filters) && m.filters.length
      ? { filters: m.filters.map(normalizeUnifiedFilterForHReport) }
      : {}),
    ...(Array.isArray(m.filterExpression) && m.filterExpression.length
      ? { filterExpression: cloneDeep(m.filterExpression) }
      : {}),
    ...(Object.keys(vizBlock).length ? { visualization: vizBlock } : {}),
    ...(isPlainObject(advanceBlock) && Object.keys(advanceBlock).length
      ? { advanced: cloneDeep(advanceBlock) }
      : {}),
    ...(finalPreserve ? { _preserve: finalPreserve } : {}),
  };

  return stripUndefinedDeep(v2) || {};
};

const getStoredInstantBiReportModel = (activeReport = {}) => {
  const stored = activeReport?.instantSemantic?.reportModel;
  if (!isPlainObject(stored) || !Object.keys(stored).length) {
    return null;
  }
  if (isLegacyReportModel(stored) || !isPlainObject(stored.model)) {
    return cloneDeep(stored);
  }
  return null;
};

/**
 * Formats the stored Instant BI JSON `report_model` for the JSON view ('' when none exists).
 */
const formatStoredInstantBiJson = (activeReport) => {
  const stored = getStoredInstantBiReportModel(activeReport);
  return stored ? formatModelObject(stored, 'json') : '';
};

/**
 * Fields that drive backend SQL generation (excludes measure and frontend-only custom fields).
 */
const getQueryFields = (activeReport = {}) =>
  (Array.isArray(activeReport.fields) ? activeReport.fields : []).filter(
    (f) => f && f.addedAs !== 'measure_field' && !f.custom_frontend_field,
  );

/**
 * Loads the report with a metadata-mismatch placeholder and shows the mismatch warning.
 * With `requireReport`, the report load is skipped when no report is available.
 */
const dispatchMetadataMismatch = ({
  dispatch,
  notifyFrontend,
  report,
  message,
  undoRedoAction = false,
  requireReport = false,
}) => {
  if (!requireReport || report) {
    dispatch(
      loadReportData({
        ...report,
        reportData: buildMetadataMismatchReportData(message),
        loadState: true,
        ...(undoRedoAction ? { undoRedoAction: true } : {}),
      }),
    );
  }
  notifyFrontend(dispatch, 'warning', message);
};

/**
 * Fetch decisions that must not hit the backend: a broken spec (`metadata-mismatch`) or a
 * table hidden by metadata security (`restricted-table`). Both show the table/column warning.
 */
const isBlockedFetchDecision = (fetchDecision) =>
  fetchDecision?.reason === 'metadata-mismatch' ||
  fetchDecision?.reason === 'restricted-table';

const applyInstantBiInteractionsToSpec = (parsedModel, spec) => {
  if (
    !isLegacyReportModel(parsedModel) ||
    !isPlainObject(parsedModel.interactions) ||
    !isPlainObject(spec)
  ) {
    return spec;
  }
  const normalizedInteractions = normalizeReportModelInteractions(
    parsedModel.interactions,
  );
  const chart = isPlainObject(parsedModel.viz_model?.chart)
    ? parsedModel.viz_model.chart
    : {};
  let nextSpec = spec;
  if (
    !chart.mark &&
    normalizedInteractions.selectedType &&
    !nextSpec.selectedType
  ) {
    nextSpec = {
      ...nextSpec,
      selectedType: normalizedInteractions.selectedType,
    };
  }
  if (!chart.viz && normalizedInteractions.subVizType) {
    const marksList = Array.isArray(nextSpec.marksList)
      ? nextSpec.marksList
      : [];
    nextSpec = {
      ...nextSpec,
      marksList: marksList.map((m) =>
        m?.value === '_all_' && !m.subVizType
          ? { ...m, subVizType: normalizedInteractions.subVizType }
          : m,
      ),
    };
  }
  if (
    chart.dualaxis === undefined &&
    normalizedInteractions.dualaxis &&
    !nextSpec.combine
  ) {
    nextSpec = {
      ...nextSpec,
      combine: true,
      ...(nextSpec.selectedType ? {} : { selectedType: 'GridChart' }),
    };
  }
  return nextSpec;
};

/**
 * Resolves the stored base model as HReport v2 (canonical models are converted, legacy pass through).
 */
const getBaseV2Model = (activeReport) => {
  const rawBaseModel = activeReport?.instantSemantic?.reportModel;
  return rawBaseModel?.model
    ? unifiedHReportModelToV2(rawBaseModel)
    : rawBaseModel;
};

const buildHReportV2Model = (activeReport) =>
  buildReportModelFromReport(activeReport, getBaseV2Model(activeReport));

const formatAppliedModelText = ({
  activeFormat,
  parsedModel,
  canonicalUnified,
  fallbackReport,
}) => {
  if (activeFormat === 'json') {
    if (isLegacyReportModel(parsedModel)) {
      return formatModelObject(parsedModel, 'json');
    }
    return formatStoredInstantBiJson(fallbackReport);
  }
  return formatModelObject(canonicalUnified, activeFormat);
};

/**
 * Rebuilds the canonical model from an applied spec and formats it for the active editor format.
 */
const buildAppliedCanonicalModel = ({
  transformedSpec,
  v2Model,
  activeFormat,
  parsedModel,
  fallbackReport,
}) => {
  const canonicalV2 = buildReportModelFromReport(transformedSpec, v2Model);
  const canonicalUnified = v2ToUnifiedHReportModel(
    canonicalV2,
    transformedSpec,
  );
  return {
    canonicalUnified,
    canonicalModelText: formatAppliedModelText({
      activeFormat,
      parsedModel,
      canonicalUnified,
      fallbackReport,
    }),
  };
};

const scheduleGenerateReport = ({
  fetchPayload,
  reportId,
  dispatch,
  getApi,
  t,
  notifyFrontend,
}) => {
  window.setTimeout(() => {
    try {
      const result = generateReport(fetchPayload, dispatch, getApi);
      if (result?.then) {
        result.catch(() => {
          dispatch(
            setHReportLoading({
              reportId,
              loading: false,
            }),
          );
        });
      }
    } catch (error) {
      dispatch(setHReportLoading({ reportId, loading: false }));
      notifyFrontend(
        dispatch,
        'error',
        t('reportTranslation:FAILED_FETCH_REPORT_DATA', {
          message: error.message,
        }),
      );
    }
  }, 0);
};

const hreportAdapter = {
  reportType: 'hreport',
  defaultProfile: HREPORT_MODEL_PROFILE,

  getDrawerConfig: (t) => ({
    specLabel: t('reportTranslation:REPORT_SPEC'),
    modelLabel: t('reportTranslation:REPORT_MODEL'),
    applySpecLabel: t('reportTranslation:APPLY_JSON'),
    applyModelLabel: t('reportTranslation:APPLY_REPORT_MODEL'),
    copiedSpecMessage: t('reportTranslation:COPIED_JSON_CLIPBOARD'),
    copyFailedMessage: t('reportTranslation:FAILED_COPY_JSON'),
    invalidSpecMessage: (error) =>
      t('reportTranslation:INVALID_JSON', { message: error.message }),
    invalidModelMessage: (error) =>
      t('reportTranslation:INVALID_REPORT_MODEL', { message: error.message }),
    fetchSqlFailedMessage: t('reportTranslation:FAILED_FETCH_REPORT_SQL'),
    defaultTestIds: {
      closeIcon: 'hi-hr-json-editor-close-icon',
      drawerBody: 'hi-hr-json-editor-drawer-body',
      modeToggle: 'hi-hr-json-report-model-toggle',
      formatToggle: 'hi-hr-report-model-format-toggle',
    },
  }),

  getActiveProfile: () => HREPORT_MODEL_PROFILE,

  hasJsonReportModel: (activeReport) =>
    Boolean(getStoredInstantBiReportModel(activeReport)),

  getJsonUnavailableMessage: (t) =>
    t('reportTranslation:INSTANT_BI_JSON_UNAVAILABLE'),

  getQueryFingerprint: (activeReport = {}) => {
    if (!activeReport?.metadata) return '';
    const fields = getQueryFields(activeReport);
    if (!fields.length) return '';
    try {
      const effectiveTablePageSize =
        activeReport.selectedType === 'Table'
          ? activeReport.pageSize ||
            activeReport.reportData?.pageSize ||
            activeReport.tableRecordsPerPage ||
            activeReport.reportData?.properties?.table?.recordsPerPage ||
            activeReport.properties?.table?.recordsPerPage ||
            10
          : activeReport.reportData?.pageSize;
      const effectiveTableProperties =
        activeReport.reportData?.properties?.table ||
        activeReport.properties?.table;
      return JSON.stringify({
        id: activeReport.id,
        metaName: activeReport.metadata?.metadataName,
        metaDir: activeReport.metadata?.metadataDir,
        selectedType: activeReport.selectedType,
        fields,
        filters: activeReport.filters,
        options: activeReport.options,
        tableLimitBy: activeReport.tableLimitBy,
        offset: activeReport.offset,
        pageSize: activeReport.pageSize,
        tableRecordsPerPage: activeReport.tableRecordsPerPage,
        tableProperties: effectiveTableProperties,
        reportDataPageSize: effectiveTablePageSize,
        customChartApplied: Boolean(activeReport.customChart?.applied),
        databaseFunctions: activeReport.databaseFunctions,
        scripts: Array.isArray(activeReport.scripts)
          ? activeReport.scripts
          : [],
        analytics: Array.isArray(activeReport.analytics)
          ? activeReport.analytics
          : [],
        measures: activeReport.measures,
      });
    } catch {
      return '';
    }
  },

  fetchBackendQuery: async ({
    activeReport,
    adapterContext = {},
    dispatch,
  }) => {
    if (!activeReport?.metadata) {
      return { skipped: true, query: '' };
    }
    const fields = getQueryFields(activeReport);
    if (!fields.length || typeof fetchReportSqlQuery !== 'function') {
      return { skipped: true, query: '' };
    }
    const { getApi, user } = adapterContext;
    // Match SQL Viewer's exact generateReport({ ...activeReport, generateQuery: true, user }) payload
    const queryPayload = {
      ...activeReport,
      user,
      fields: Array.isArray(activeReport.fields) ? activeReport.fields : [],
      filters: Array.isArray(activeReport.filters) ? activeReport.filters : [],
      options:
        activeReport.options && typeof activeReport.options === 'object'
          ? activeReport.options
          : { sample: 'sample', limitBy: 50, prependTableNameToAlias: false },
    };
    return fetchReportSqlQuery(queryPayload, dispatch, getApi);
  },

  toRawSpec: (activeReport) => serializeReportJson(activeReport),

  toUnifiedModel: (activeReport, _context, format = 'yaml') => {
    if (format === 'json') {
      return formatStoredInstantBiJson(activeReport);
    }
    const v2 = buildHReportV2Model(activeReport);
    const unified = v2ToUnifiedHReportModel(v2, activeReport);
    return formatModelObject(unified, format);
  },

  convertModelFormat: ({ parsedModel, toFormat, activeReport } = {}) => {
    if (!isPlainObject(parsedModel) || !Object.keys(parsedModel).length) {
      return '';
    }
    if (toFormat === 'json') {
      if (isLegacyReportModel(parsedModel)) {
        return formatModelObject(parsedModel, 'json');
      }
      return formatStoredInstantBiJson(activeReport);
    }
    if (isUnifiedReportModel(parsedModel)) {
      return formatModelObject(parsedModel, 'yaml');
    }
    if (isLegacyReportModel(parsedModel)) {
      const baseV2 = buildReportModelFromReport(activeReport || {});
      const baseInstant = getStoredInstantBiReportModel(activeReport) || {};
      const fieldsOrFiltersChanged = !isEqual(
        {
          cols: parsedModel.viz_model?.data?.columns,
          rows: parsedModel.viz_model?.data?.rows,
          detailed: parsedModel.data_model?.columns,
          filters: parsedModel.data_model?.filters,
        },
        {
          cols: baseInstant.viz_model?.data?.columns,
          rows: baseInstant.viz_model?.data?.rows,
          detailed: baseInstant.data_model?.columns,
          filters: baseInstant.data_model?.filters,
        },
      );
      let previewReport = activeReport || {};
      try {
        previewReport = applyInstantBiInteractionsToSpec(
          parsedModel,
          transformReportModelToSpec(parsedModel, activeReport || {}, {}),
        );
      } catch {
        // Keep base report if mid-edit Instant BI JSON cannot transform yet
      }
      const legacySql =
        typeof parsedModel.data_model?.sql === 'string'
          ? parsedModel.data_model.sql.trim()
          : '';
      const effectiveForUnified = fieldsOrFiltersChanged
        ? previewReport
        : {
            ...previewReport,
            ...(activeReport?.sqlString || legacySql
              ? { sqlString: activeReport?.sqlString || legacySql }
              : {}),
            ...(Array.isArray(activeReport?.sqlMetadata) &&
            activeReport.sqlMetadata.length
              ? { sqlMetadata: activeReport.sqlMetadata }
              : {}),
          };
      const v2 = buildReportModelFromReport(effectiveForUnified, baseV2);
      const unified = v2ToUnifiedHReportModel(v2, effectiveForUnified);
      return formatModelObject(unified, 'yaml');
    }
    const currentV2 = activeReport ? buildHReportV2Model(activeReport) : null;
    const fieldsUnchanged = Boolean(
      currentV2 &&
        isEqual(parsedModel.columns, currentV2.columns) &&
        isEqual(parsedModel.rows, currentV2.rows) &&
        isEqual(parsedModel.measures, currentV2.measures) &&
        isEqual(
          parsedModel.visualization?.encodings,
          currentV2.visualization?.encodings,
        ),
    );
    const filtersUnchanged = Boolean(
      currentV2 && isEqual(parsedModel.filters, currentV2.filters),
    );
    const effectiveForUnified = fieldsUnchanged
      ? {
          ...activeReport,
          ...(filtersUnchanged ? {} : { filters: [] }),
        }
      : {};
    const unified = v2ToUnifiedHReportModel(parsedModel, effectiveForUnified);
    return formatModelObject(unified, 'yaml');
  },

  applyRawSpec: ({
    rawText,
    activeReport,
    adapterContext = {},
    dispatch,
    t,
    notifyFrontend,
    modelFormat = 'yaml',
  }) => {
    const { getApi, user } = adapterContext;
    const parsedReportState = parseReportJsonText(rawText);
    const mergedReport = mergeReportJsonIntoReport(
      activeReport,
      parsedReportState,
    );

    let nextModelText;
    try {
      const rawBaseModel = activeReport?.instantSemantic?.reportModel;
      const v2 = buildReportModelFromReport(
        mergedReport,
        getBaseV2Model(activeReport),
      );
      const unified = v2ToUnifiedHReportModel(v2, mergedReport);
      if (activeReport?.instantSemantic) {
        mergedReport.instantSemantic = {
          ...activeReport.instantSemantic,
          reportModel: isLegacyReportModel(rawBaseModel)
            ? cloneDeep(rawBaseModel)
            : unified,
        };
      }
      nextModelText =
        modelFormat === 'json'
          ? formatStoredInstantBiJson({
              instantSemantic: activeReport?.instantSemantic,
            })
          : formatModelObject(unified, modelFormat);
    } catch {
      // Keep Report Spec Apply isolated so Report Model sync errors never block it.
    }

    const nextSpecText = serializeReportJson(mergedReport);
    const fetchDecision = getReportJsonFetchDecision(mergedReport);

    if (isBlockedFetchDecision(fetchDecision)) {
      dispatchMetadataMismatch({
        dispatch,
        notifyFrontend,
        report: mergedReport,
        message: fetchDecision.message,
        undoRedoAction: true,
      });
      return { handled: true, nextSpecText, nextModelText };
    }

    dispatch(
      loadReportData({
        ...mergedReport,
        loadState: true,
        undoRedoAction: true,
      }),
    );

    if (!fetchDecision.shouldFetch) {
      notifyFrontend(dispatch, 'success', fetchDecision.message);
      return { handled: true, nextSpecText, nextModelText };
    }

    const reportForFetch = normalizeReportForFetch(mergedReport, user);
    scheduleGenerateReport({
      fetchPayload: reportForFetch,
      reportId: reportForFetch.id,
      dispatch,
      getApi,
      t,
      notifyFrontend,
    });

    notifyFrontend(
      dispatch,
      'success',
      t('reportTranslation:JSON_APPLIED_SUCCESS'),
    );
    return { handled: true, nextSpecText, nextModelText };
  },

  applyUnifiedModel: async ({
    rawText,
    parsedModel,
    activeFormat,
    activeReport,
    adapterContext = {},
    dispatch,
    t,
    notifyFrontend,
    setApplyingLock,
  }) => {
    const { reportId, getApi, user } = adapterContext;
    // Canonical (non-legacy) input edited in JSON view always refreshes to the canonical text.
    const isCanonicalJsonInput =
      activeFormat === 'json' && !isLegacyReportModel(parsedModel);

    // Schema validation for canonical Isomorphic inputs
    if (
      isUnifiedReportModel(parsedModel) &&
      !isLegacyReportModel(parsedModel)
    ) {
      const schemaResult = validateUnifiedReportModel(parsedModel, {
        defaultProfile: HREPORT_MODEL_PROFILE,
        allowedTypes: [HREPORT_MODEL_TYPE],
        allowedProfiles: [HREPORT_MODEL_PROFILE],
      });
      if (!schemaResult.valid) {
        return {
          handled: false,
          validationError: schemaResult.errors.join(' '),
        };
      }
    }

    // Convert Isomorphic model -> HReport v2 intermediate (legacy inputs pass through as-is)
    const v2Model = unifiedHReportModelToV2(parsedModel);

    const validation = validateReportModelAgainstMetadata(
      v2Model,
      activeReport,
    );
    if (validation.reason === 'metadata-mismatch') {
      dispatchMetadataMismatch({
        dispatch,
        notifyFrontend,
        report: activeReport,
        message: validation.message,
        undoRedoAction: true,
        requireReport: true,
      });
      return { handled: true, keepDirty: false };
    }
    if (validation.reason === 'no-metadata') {
      notifyFrontend(dispatch, 'warning', validation.message);
      return { handled: true, keepDirty: false };
    }
    if (validation.reason === 'no-fields') {
      let targetEmptyReport = activeReport;
      const sourceRef = getModelDataSourceRef(v2Model);
      const hasDataModelSource = Boolean(
        sourceRef.hasExplicitLocation &&
          (sourceRef.metadataFileName || sourceRef.fileName),
      );
      if (hasDataModelSource || !activeReport?.metadata) {
        setApplyingLock?.(true);
        try {
          const depResult = await resolveReportModelDependencies({
            parsedModel: v2Model,
            activeReport,
            dispatch,
            reportId,
          });
          if (depResult?.error) {
            notifyFrontend(
              dispatch,
              'error',
              depResult.errorMessage ||
                t('reportTranslation:FAILED_APPLY_REPORT_MODEL'),
            );
            return { handled: false, keepDirty: true };
          }
          targetEmptyReport = depResult.report || activeReport;
        } finally {
          setApplyingLock?.(false);
        }
      }

      if (targetEmptyReport) {
        const mergedEmpty = applyModelToEmptyReport(targetEmptyReport, v2Model);
        const nextEmptyV2 = buildReportModelFromReport(mergedEmpty, v2Model);
        const nextEmptyUnified = v2ToUnifiedHReportModel(
          nextEmptyV2,
          mergedEmpty,
        );
        if (targetEmptyReport.instantSemantic) {
          mergedEmpty.instantSemantic = {
            ...targetEmptyReport.instantSemantic,
            reportModel: isLegacyReportModel(parsedModel)
              ? parsedModel
              : nextEmptyUnified,
          };
        }
        dispatch(loadReportData({ ...mergedEmpty, loadState: true }));
        const nextSpecText = serializeReportJson(mergedEmpty);
        const canonicalEmptyText = formatAppliedModelText({
          activeFormat,
          parsedModel,
          canonicalUnified: nextEmptyUnified,
          fallbackReport: mergedEmpty,
        });
        notifyFrontend(dispatch, 'success', validation.message);
        return {
          handled: true,
          nextSpecText,
          canonicalModelText: canonicalEmptyText,
          nextModelText: isCanonicalJsonInput ? canonicalEmptyText : rawText,
        };
      }
      notifyFrontend(dispatch, 'success', validation.message);
      return { handled: true };
    }

    setApplyingLock?.(true);
    try {
      const depResult = await resolveReportModelDependencies({
        parsedModel: v2Model,
        activeReport,
        dispatch,
        reportId,
      });
      if (depResult?.error) {
        notifyFrontend(
          dispatch,
          'error',
          depResult.errorMessage ||
            t('reportTranslation:FAILED_APPLY_REPORT_MODEL'),
        );
        return { handled: false, keepDirty: true };
      }

      const resolvedBaseReport = depResult.report || activeReport;
      if (depResult.metadataSwitched || !activeReport?.metadata) {
        const postValidation = validateReportModelAgainstMetadata(
          v2Model,
          resolvedBaseReport,
        );
        if (postValidation.reason === 'metadata-mismatch') {
          dispatchMetadataMismatch({
            dispatch,
            notifyFrontend,
            report: resolvedBaseReport,
            message: postValidation.message,
          });
          return { handled: true };
        }
      }

      const transformedSpec = applyInstantBiInteractionsToSpec(
        parsedModel,
        transformReportModelToSpec(v2Model, resolvedBaseReport, {
          parseDbFunc: depResult.parseDbFunc,
          relativeDateHelpers: depResult.relativeDateHelpers,
          metadataSwitched: depResult.metadataSwitched,
          switchedFromDifferentMetadata:
            depResult.switchedFromDifferentMetadata,
        }),
      );

      if (
        isLegacyReportModel(parsedModel) &&
        Array.isArray(transformedSpec?.fields)
      ) {
        const unhydratedMeasureIndices = [];
        transformedSpec.fields.forEach((field, idx) => {
          if (
            field &&
            field.addedAs === 'measure_field' &&
            !field.custom_frontend_field &&
            (!field.tableAlias || !field.databaseName || !field.type?.dataType)
          ) {
            unhydratedMeasureIndices.push(idx);
          }
        });
        if (unhydratedMeasureIndices.length) {
          const convertedMeasures = unhydratedMeasureIndices.map((idx) => {
            const lf = transformedSpec.fields[idx];
            const item = lf.custom
              ? {
                  name: lf.alias || lf.label || lf.column || '',
                  expression: lf.column || '',
                  ...(lf.columnID ? { _columnID: lf.columnID } : {}),
                  ...(lf.type?.dataType ? { dataType: lf.type.dataType } : {}),
                }
              : {
                  field: lf.column || lf.alias || '',
                  ...(lf.alias && lf.alias !== lf.column
                    ? { as: lf.alias }
                    : {}),
                  ...(lf.columnID ? { _columnID: lf.columnID } : {}),
                };
            if (Array.isArray(lf.aggregate) && lf.aggregate.length) {
              item.aggregation =
                lf.aggregate.length === 1
                  ? lf.aggregate[0]
                  : cloneDeep(lf.aggregate);
            }
            if (Array.isArray(lf.groupBy) && lf.groupBy.length) {
              item.groupBy = true;
            }
            if (
              typeof lf.functionsDefinition === 'string' &&
              lf.functionsDefinition.trim()
            ) {
              item.function = lf.functionsDefinition.trim();
            }
            if (
              isPlainObject(lf.databaseFunction) &&
              Object.keys(lf.databaseFunction).length
            ) {
              item._databaseFunctionObj = cloneDeep(lf.databaseFunction);
            }
            if (lf.applyBeforeAggregate) item.applyBeforeAggregate = true;
            if (Array.isArray(lf.orderBy) && lf.orderBy[0]) {
              item.sort = lf.orderBy[0];
            }
            if (lf.orderByColumn === true) item.orderByColumn = true;
            if (lf.showOrderByColumn === true) item.showOrderByColumn = true;
            if (lf.hiddenIncludeInResultSet) {
              item.hidden = true;
              item.includeInResult = true;
            } else if (lf.hidden) {
              item.hidden = true;
            }
            if (lf.floatingType !== undefined && lf.floatingType !== '') {
              item.floatingType = lf.floatingType;
            }
            if (lf.geographicType) item.geo = lf.geographicType;
            if (lf.databaseName) item._databaseName = lf.databaseName;
            if (lf.type?.backendDataType) {
              item._backendDataType = lf.type.backendDataType;
            }
            return item;
          });

          const hydratedMeasuresSpec = transformReportModelToSpec(
            {
              measures: { enabled: true, items: convertedMeasures },
              visualization: { type: transformedSpec.selectedType || 'Table' },
            },
            resolvedBaseReport,
            {
              parseDbFunc: depResult.parseDbFunc,
              relativeDateHelpers: depResult.relativeDateHelpers,
              metadataSwitched: true,
              switchedFromDifferentMetadata: false,
            },
          );
          const hydratedMeasures = Array.isArray(hydratedMeasuresSpec?.fields)
            ? hydratedMeasuresSpec.fields.filter(
                (hf) => hf?.addedAs === 'measure_field',
              )
            : [];
          if (hydratedMeasures.length === unhydratedMeasureIndices.length) {
            const nextFields = [...transformedSpec.fields];
            unhydratedMeasureIndices.forEach((fieldIdx, mIdx) => {
              const origId = nextFields[fieldIdx]?.id;
              nextFields[fieldIdx] = origId
                ? { ...hydratedMeasures[mIdx], id: origId }
                : hydratedMeasures[mIdx];
            });
            transformedSpec.fields = nextFields;
          }
        }
      }

      if (
        isLegacyReportModel(parsedModel) &&
        Array.isArray(parsedModel?.data_model?.columns) &&
        Array.isArray(transformedSpec?.fields)
      ) {
        const legacyCols = parsedModel.data_model.columns;
        transformedSpec.fields = transformedSpec.fields.map((field) => {
          if (!field) return field;
          const matchedCol = legacyCols.find(
            (c) => isPlainObject(c) && c.alias === field.alias,
          );
          let nextField = field;
          if (!field.columnID && matchedCol) {
            const restoredColId = String(
              matchedCol.columnId || matchedCol.columnID || '',
            ).trim();
            if (restoredColId) {
              nextField = { ...nextField, columnID: restoredColId };
            }
          }
          if (
            !nextField.functionsDefinition &&
            isPlainObject(nextField.databaseFunction)
          ) {
            const restoredDef =
              (typeof matchedCol?.functionsDefinition === 'string' &&
                matchedCol.functionsDefinition.trim()) ||
              (typeof nextField.databaseFunction.value === 'string' &&
              nextField.databaseFunction.value.includes('(')
                ? nextField.databaseFunction.value.trim()
                : '');
            if (restoredDef) {
              nextField = { ...nextField, functionsDefinition: restoredDef };
            }
          }
          return nextField;
        });
      }

      if (resolvedBaseReport?.instantSemantic) {
        transformedSpec.instantSemantic = {
          ...resolvedBaseReport.instantSemantic,
          reportModel: parsedModel,
        };
      }

      const nextSpecText = serializeReportJson(transformedSpec);
      const remapped = hasModelRemappedReferences(v2Model, transformedSpec);
      const useCanonicalModelText = remapped || isCanonicalJsonInput;

      const fetchDecision = getReportJsonFetchDecision(transformedSpec);
      if (isBlockedFetchDecision(fetchDecision) || !fetchDecision.shouldFetch) {
        const { canonicalModelText } = buildAppliedCanonicalModel({
          transformedSpec,
          v2Model,
          activeFormat,
          parsedModel,
          fallbackReport: resolvedBaseReport,
        });
        if (isBlockedFetchDecision(fetchDecision)) {
          dispatchMetadataMismatch({
            dispatch,
            notifyFrontend,
            report: transformedSpec,
            message: fetchDecision.message,
          });
        } else {
          dispatch(loadReportData({ ...transformedSpec, loadState: true }));
          notifyFrontend(dispatch, 'success', fetchDecision.message);
        }
        return {
          handled: true,
          nextSpecText,
          canonicalModelText,
          nextModelText: useCanonicalModelText ? canonicalModelText : rawText,
        };
      }

      // Reuse the existing SQL Viewer backend API (`adhoc/report/generateQuery`)
      // with zero frontend SQL conversion fallback.
      const reportForFetch = normalizeReportForFetch(transformedSpec, user);
      const fetchPayload = {
        ...reportForFetch,
        reportData: undefined,
      };
      if (typeof fetchReportSqlQuery === 'function') {
        const sqlResult = await fetchReportSqlQuery(
          fetchPayload,
          dispatch,
          getApi,
        );
        if (sqlResult?.error) {
          const errMsg =
            sqlResult.message ||
            t('reportTranslation:FAILED_APPLY_REPORT_MODEL');
          return {
            handled: false,
            keepDirty: true,
            validationError: errMsg,
          };
        }
        if (typeof sqlResult?.query === 'string' && sqlResult.query.trim()) {
          transformedSpec.sqlString = sqlResult.query;
          fetchPayload.sqlString = sqlResult.query;
        }
        if (Array.isArray(sqlResult?.metadata) && sqlResult.metadata.length) {
          transformedSpec.sqlMetadata = sqlResult.metadata;
        }
      } else if (
        typeof parsedModel?.model?.data?.query === 'string' &&
        isSqlQueryString(parsedModel.model.data.query)
      ) {
        transformedSpec.sqlString = parsedModel.model.data.query;
        fetchPayload.sqlString = transformedSpec.sqlString;
      }

      const finalSpecText = serializeReportJson(transformedSpec);
      const { canonicalUnified, canonicalModelText } =
        buildAppliedCanonicalModel({
          transformedSpec,
          v2Model,
          activeFormat,
          parsedModel,
          fallbackReport: resolvedBaseReport,
        });
      const storedBaseInstant =
        getStoredInstantBiReportModel(resolvedBaseReport);

      if (resolvedBaseReport?.instantSemantic) {
        const wasLegacyStored = isLegacyReportModel(
          resolvedBaseReport.instantSemantic.reportModel,
        );
        transformedSpec.instantSemantic = {
          ...resolvedBaseReport.instantSemantic,
          reportModel: isLegacyReportModel(parsedModel)
            ? cloneDeep(parsedModel)
            : wasLegacyStored && storedBaseInstant
            ? storedBaseInstant
            : canonicalUnified,
        };
      }

      dispatch(loadReportData({ ...transformedSpec, loadState: true }));

      scheduleGenerateReport({
        fetchPayload,
        reportId: reportForFetch.id,
        dispatch,
        getApi,
        t,
        notifyFrontend,
      });

      const isCanonicalInput = isPlainObject(parsedModel?.model);
      const identityMissing =
        activeFormat !== 'json' &&
        isCanonicalInput &&
        (parsedModel?.model?.type !== HREPORT_MODEL_TYPE ||
          parsedModel?.model?.profile !== HREPORT_MODEL_PROFILE);
      const sqlUpdated =
        activeFormat !== 'json' &&
        isCanonicalInput &&
        typeof transformedSpec.sqlString === 'string' &&
        transformedSpec.sqlString.length > 0 &&
        transformedSpec.sqlString !== parsedModel?.model?.data?.query;
      const preserveUpdated =
        activeFormat !== 'json' &&
        isCanonicalInput &&
        canonicalUnified?.model?._preserve !== parsedModel?.model?._preserve;
      const shouldRefreshToCanonical =
        useCanonicalModelText ||
        identityMissing ||
        sqlUpdated ||
        preserveUpdated;

      notifyFrontend(
        dispatch,
        'success',
        t('reportTranslation:REPORT_MODEL_APPLIED_SUCCESS'),
      );
      return {
        handled: true,
        nextSpecText: finalSpecText,
        canonicalModelText,
        nextModelText: shouldRefreshToCanonical ? canonicalModelText : rawText,
        queryFingerprint: hreportAdapter.getQueryFingerprint(transformedSpec),
        sqlString: transformedSpec.sqlString,
        sqlMetadata: transformedSpec.sqlMetadata,
      };
    } catch (error) {
      notifyFrontend(
        dispatch,
        'error',
        t('reportTranslation:FAILED_APPLY_REPORT_MODEL_REASON', {
          message: error.message,
        }),
      );
      return { handled: false, keepDirty: true };
    } finally {
      setApplyingLock?.(false);
    }
  },
};

registerReportAdapter('hreport', hreportAdapter);

export default hreportAdapter;

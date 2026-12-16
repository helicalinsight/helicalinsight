import { hcrTableBandsTypes } from "../../../hi-canned-reports/hcr-constants";
import { decodeStyleSpacing, encodeStyleSpacing } from "./style-codec";

const TABLE_HEADER_APPLIES_TO = "tableHeaderFooter";
const COLUMN_HEADER_APPLIES_TO = "columnAndGroupHeaderFooter";
const COLUMN_DATA_APPLIES_TO = "columnData";

const TABLE_HEADER_BANDS = [
  hcrTableBandsTypes.TABLE_HEADER,
  hcrTableBandsTypes.TABLE_FOOTER,
];

const COLUMN_HEADER_BANDS = [
  hcrTableBandsTypes.COLUMN_HEADER,
  hcrTableBandsTypes.GROUP_HEADER,
  hcrTableBandsTypes.GROUP_FOOTER,
  hcrTableBandsTypes.COLUMN_FOOTER,
];

const COLUMN_DATA_BANDS = [hcrTableBandsTypes.COLUMN_DATA];

const hasSameBands = (bands, expected) =>
  Array.isArray(bands) &&
  bands.length === expected.length &&
  expected.every((band) => bands.includes(band));

const getAppliesTo = (bands) => {
  if (hasSameBands(bands, TABLE_HEADER_BANDS)) {
    return TABLE_HEADER_APPLIES_TO;
  }
  if (hasSameBands(bands, COLUMN_HEADER_BANDS)) {
    return COLUMN_HEADER_APPLIES_TO;
  }
  if (hasSameBands(bands, COLUMN_DATA_BANDS)) {
    return COLUMN_DATA_APPLIES_TO;
  }
  return bands.length ? bands.join("|") : undefined;
};

const getBandsForAppliesTo = (appliesTo) => {
  if (appliesTo === TABLE_HEADER_APPLIES_TO) return [...TABLE_HEADER_BANDS];
  if (appliesTo === COLUMN_HEADER_APPLIES_TO) return [...COLUMN_HEADER_BANDS];
  if (appliesTo === COLUMN_DATA_APPLIES_TO) return [...COLUMN_DATA_BANDS];
  if (typeof appliesTo === "string") return appliesTo.split("|");
  if (Array.isArray(appliesTo)) return appliesTo;
  return undefined;
};

export const encodeTableStyle = (style = {}) => {
  const modelStyle = encodeStyleSpacing(style);
  delete modelStyle.isChanged;
  delete modelStyle.isConditionalStyleReq;
  if (Array.isArray(modelStyle.bandsApplicable)) {
    const appliesTo = getAppliesTo(modelStyle.bandsApplicable);
    if (appliesTo !== undefined) modelStyle.appliesTo = appliesTo;
  } else if (modelStyle.isTD) {
    modelStyle.appliesTo = COLUMN_DATA_APPLIES_TO;
  }
  delete modelStyle.bandsApplicable;
  return modelStyle;
};

export const decodeTableStyle = (style = {}) => {
  const stateStyle = decodeStyleSpacing(style);
  if (stateStyle.isChanged === undefined) stateStyle.isChanged = false;
  if (stateStyle.isConditionalStyleReq === undefined) {
    stateStyle.isConditionalStyleReq = true;
  }
  if (stateStyle.appliesTo !== undefined) {
    const bands = getBandsForAppliesTo(stateStyle.appliesTo);
    if (bands !== undefined) stateStyle.bandsApplicable = bands;
    delete stateStyle.appliesTo;
  }
  if (stateStyle.isTD && !Array.isArray(stateStyle.bandsApplicable)) {
    stateStyle.bandsApplicable = [hcrTableBandsTypes.COLUMN_DATA];
  }
  return stateStyle;
};

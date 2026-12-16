import { validateUnifiedReportModel } from "../schema/unified-report-schema";
import {
  HCR_MODEL_PROFILE,
  HCR_MODEL_TYPE,
  HCR_MODEL_VERSION,
} from "./constants";
import { isPlainObject } from "./utils";

const HCR_ELEMENT_TYPES = [
  "text",
  "image",
  "line",
  "pageBreak",
  "table",
  "crosstab",
  "chart",
];

export const validateHcrModel = (input = {}, options = {}) => {
  const source = isPlainObject(input?.model) ? input.model : input;
  if (!isPlainObject(source)) {
    return {
      valid: false,
      errors: ["HCR model must be an object."],
      warnings: [],
      profile: HCR_MODEL_PROFILE,
    };
  }

  const model = {
    ...source,
    version: source.version ?? HCR_MODEL_VERSION,
    type: source.type ?? HCR_MODEL_TYPE,
    profile: source.profile ?? HCR_MODEL_PROFILE,
  };
  if (model.profile !== HCR_MODEL_PROFILE) {
    return {
      valid: false,
      errors: [`HCR model profile must be "${HCR_MODEL_PROFILE}".`],
      warnings: [],
      profile: model.profile,
    };
  }

  const result = validateUnifiedReportModel(
    { model },
    { defaultProfile: HCR_MODEL_PROFILE, ...(options || {}) }
  );
  const errors = [...result.errors];
  if (!Array.isArray(model.data)) {
    errors.push("HCR model data must be an array.");
  }
  if (!Array.isArray(model.filters)) {
    errors.push("HCR model filters must be an array.");
  }
  if (!Array.isArray(model.bands)) {
    errors.push("HCR model bands must be an array.");
  }
  if (!isPlainObject(model.layout)) {
    errors.push("HCR model layout must be an object.");
  }
  const mainDatasetIds = [];
  if (Array.isArray(model.data)) {
    model.data.forEach((query, index) => {
      if (!isPlainObject(query) || !query.mainDataset) return;
      mainDatasetIds.push(String(query.id));
      if (query.subDataset) {
        errors.push(
          `model.data[${index}] cannot be both mainDataset and subDataset.`
        );
      }
    });
    if (mainDatasetIds.length > 1) {
      errors.push("HCR model can define only one mainDataset.");
    }
  }
  if (Array.isArray(model.bands)) {
    model.bands.forEach((band, bandIndex) => {
      if (!isPlainObject(band) || !Array.isArray(band.elements)) return;
      band.elements.forEach((element, elementIndex) => {
        if (
          isPlainObject(element) &&
          element.type !== undefined &&
          !HCR_ELEMENT_TYPES.includes(element.type)
        ) {
          errors.push(
            `model.bands[${bandIndex}].elements[${elementIndex}].type "${element.type}" is not supported by HCR.`
          );
        }
        if (
          isPlainObject(element) &&
          element.dataset !== undefined &&
          mainDatasetIds.includes(String(element.dataset))
        ) {
          errors.push(
            `model.bands[${bandIndex}].elements[${elementIndex}] references the mainDataset; use a subDataset for report elements.`
          );
        }
      });
    });
  }

  return {
    ...result,
    valid: errors.length === 0,
    errors,
    profile: HCR_MODEL_PROFILE,
  };
};

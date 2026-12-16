import { isEqual } from "lodash";
import { v4 as uuidv4 } from "uuid";
import {
  hcrDSParameter,
  hcrDSQuery,
  hcrParaQueryBasedDropdownList,
} from "../../../hi-canned-reports/hcr-constants";
import {
  fromModelControl,
  fromModelDatasource,
  isControlName,
  limitEnabled,
  toJavaType,
} from "./utils";
import {
  buildStateCalculation,
  createSubDataSetParameter,
  ensurePane,
} from "./state-defaults";

export const buildQueries = (modelData = [], reportState, idMap) => {
  const queryPane = ensurePane(reportState, "query", hcrDSQuery);
  const existingQueries = queryPane.menu || [];
  queryPane.menu = modelData.map((modelQuery, index) => {
    const existing =
      existingQueries.find(
        (query) => String(query.id) === String(modelQuery.id)
      ) ||
      existingQueries.find((query) => query.name === modelQuery.name) ||
      existingQueries[index];
    const id =
      modelQuery.id !== undefined
        ? existing && String(modelQuery.id).startsWith("q")
          ? existing.id
          : modelQuery.id
        : existing?.id ?? uuidv4();
    idMap.set(String(modelQuery.id ?? id), id);
    const fields = modelQuery.fields
      ? modelQuery.fields.map((field) => ({
          name: field.name,
          clazz: toJavaType(field.type),
        }))
      : existing?.executeQueryData?.field || [];
    const queryChanged =
      modelQuery.query !== undefined &&
      modelQuery.query !== existing?.config;
    const fieldsChanged =
      modelQuery.fields !== undefined &&
      !isEqual(
        fields,
        (existing?.executeQueryData?.field || []).map((field) => ({
          name: field.name,
          clazz: field.clazz,
        }))
      );
    return {
      ...(existing || {}),
      id,
      name: modelQuery.name || existing?.name || `Query${index + 1}`,
      config: modelQuery.query ?? existing?.config ?? "",
      connectionDetails: modelQuery.datasource
        ? fromModelDatasource(modelQuery.datasource, existing?.connectionDetails)
        : existing?.connectionDetails || null,
      executeQueryData: {
        ...(existing?.executeQueryData || {}),
        data:
          queryChanged || fieldsChanged
            ? []
            : existing?.executeQueryData?.data || [],
        field: fields,
      },
      enableLimit: limitEnabled(modelQuery.limit, existing?.enableLimit ?? true),
      parameterList: existing?.parameterList || [],
      isSaved: existing?.isSaved ?? false,
      isNameEditable: existing?.isNameEditable ?? true,
      temp_uuid: existing?.temp_uuid || uuidv4(),
    };
  });
  return queryPane.menu;
};

export const buildFilters = (model, reportState) => {
  const parameterPane = ensurePane(reportState, "parameter", hcrDSParameter);
  const existingFilters = parameterPane.menu || [];
  parameterPane.menu = (model.filters || []).map((filter, index) => {
    const existing =
      existingFilters.find(
        (item) => String(item.id) === String(filter.id)
      ) ||
      existingFilters.find((item) => item.name === filter.name) ||
      existingFilters[index];
    const canvasValues = existing?.canvasValues || {};
    const control = filter.control ?? filter.type;
    const dataType =
      filter.dataType ?? (isControlName(control) ? "String" : control);
    const filterType = control
      ? fromModelControl(control)
      : canvasValues.filterType || "Input";
    const queryFieldNames = (existing?.executeQueryData?.field || [])
      .map((field) => field.name)
      .filter(Boolean);
    const queryBasedDropdownDefaults =
      filterType === hcrParaQueryBasedDropdownList
        ? {
            display: canvasValues.display || queryFieldNames[0] || "",
            value: canvasValues.value || queryFieldNames[0] || "",
          }
        : {};
    return {
      ...(existing || {}),
      id: filter.id ?? existing?.id ?? index + 1,
      name: filter.name ?? existing?.name,
      type: toJavaType(dataType),
      config: filter.query ?? existing?.config ?? "",
      connectionDetails: filter.datasource
        ? fromModelDatasource(filter.datasource, existing?.connectionDetails)
        : existing?.connectionDetails || null,
      parameterList: filter.options || existing?.parameterList || [],
      canvasValues: {
        ...canvasValues,
        ...queryBasedDropdownDefaults,
        filterType,
        multipleType: filter.multiple ?? canvasValues.multipleType ?? false,
        disabled: filter.disabled ?? canvasValues.disabled ?? false,
        isChecked: canvasValues.isChecked ?? false,
        open: filter.delimiters?.open ?? canvasValues.open ?? "'",
        close: filter.delimiters?.close ?? canvasValues.close ?? "'",
        defaultValue: filter.defaultValue ?? canvasValues.defaultValue ?? "",
      },
      isSaved: existing?.isSaved ?? true,
      isNameEditable: existing?.isNameEditable ?? false,
    };
  });
  return parameterPane.menu;
};

export const buildSubDataSets = (model, reportState, queries, idMap) => {
  const modelData = model.data || [];
  const existingSubDataSets = reportState.subDataSets || [];
  const usedDatasetIds = new Set();
  (model.bands || []).forEach((band) => {
    (band.elements || []).forEach((element) => {
      if (element.dataset !== undefined && element.dataset !== null) {
        usedDatasetIds.add(String(element.dataset));
      }
    });
  });

  const mainQuery = modelData.find((modelQuery) => modelQuery.mainDataset);
  const subDataSets = [];
  modelData.forEach((modelQuery, index) => {
    if (
      mainQuery &&
      String(modelQuery.id) === String(mainQuery.id)
    ) {
      return;
    }
    const actualId = idMap.get(String(modelQuery.id));
    const existing = existingSubDataSets.find(
      (subDataSet) =>
        !subDataSet.isEmpty && String(subDataSet.id) === String(actualId)
    );
    const shouldCreate =
      modelQuery.subDataset === true ||
      usedDatasetIds.has(String(modelQuery.id)) ||
      modelQuery.groups?.length ||
      modelQuery.calculations?.length ||
      modelQuery.parameters?.length;
    if (!shouldCreate) return;

    const existingFields = existing?.fields || [];
    const fields = (
      modelQuery.fields !== undefined ? modelQuery.fields : existingFields
    ).map((field) => {
      const existingField = existingFields.find(
        (item) => item.name === field.name
      );
      return {
        name: field.name,
        clazz: toJavaType(field.type || existingField?.clazz),
        id: existingField?.id || uuidv4(),
      };
    });
    const groups = (modelQuery.groups || []).map((group) => {
      const existingGroup = (existing?.groups || []).find(
        (item) => item.name === group.name
      );
      return {
        id: existingGroup?.id || uuidv4(),
        expression: group.expression || `$F{${group.name}}`,
        name: group.name,
        isChecked: true,
      };
    });
    const calculations = (modelQuery.calculations || []).map((calculation) =>
      buildStateCalculation(calculation, existing?.calculations)
    );
    const parameters = (modelQuery.parameters || []).map((parameter) => {
      const existingParameter = (existing?.parameters || []).find(
        (item) => item.name === parameter.name
      );
      return {
        ...createSubDataSetParameter(parameter),
        ...(existingParameter || {}),
        mappingExpression:
          parameter.mappingExpression ||
          existingParameter?.mappingExpression ||
          "",
      };
    });
    (model.filters || []).forEach((filter) => {
      (filter.appliesTo || []).forEach((appliesTo) => {
        if (String(appliesTo.queryId) !== String(modelQuery.id)) return;
        const existingParameter =
          parameters.find((item) => item.name === filter.name) ||
          (existing?.parameters || []).find(
            (item) => item.name === filter.name
          );
        const mappingExpression =
          appliesTo.mappingExpression ||
          existingParameter?.mappingExpression ||
          `$P{${filter.name}}`;
        if (existingParameter) {
          existingParameter.mappingExpression = mappingExpression;
          return;
        }
        parameters.push({
          ...createSubDataSetParameter({
            name: filter.name,
            dataType: filter.dataType,
            mappingExpression,
          }),
          mappingExpression,
        });
      });
    });
    subDataSets.push({
      ...(existing || {}),
      id: actualId,
      name: queries[index]?.name || existing?.name || "",
      isEmpty: false,
      fields,
      calculations,
      groups,
      variables: existing?.variables || [],
      parameters,
      selectedFields: fields.map((field) => field.name),
      selectedGroupFields: groups.map((group) => group.name),
    });
  });

  (model.bands || []).forEach((band) => {
    (band.elements || []).forEach((element) => {
      if (!["table", "crosstab"].includes(element.type)) return;
      if (element.dataset !== undefined && element.dataset !== null) return;
      const emptyId = `EMPTY_${element.id}`;
      if (!subDataSets.some((subDataSet) => subDataSet.id === emptyId)) {
        subDataSets.push({
          id: emptyId,
          name: "",
          isEmpty: true,
          fields: [],
          calculations: [],
          groups: [],
          variables: [],
          parameters: [],
          selectedFields: [],
          selectedGroupFields: [],
        });
      }
    });
  });
  return subDataSets;
};

import { CopyOutlined, DeleteOutlined, EditOutlined, MoreOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Popover, Tooltip } from "antd";
import i18n from "../../../../i18n";
import { cloneDeep, isEmpty } from "lodash";
import moment from "moment";
import { copyColorPaletteToOtherReports, deleteCustomChartColorPalette } from "../../../../redux/actions/hreport.actions";
import { getIntialReportState, MEASURE_VALUE } from "../../../../redux/reducers/initialStates";
import { getCanvasFieldDataType } from "../../../../utils/filter-utils";
import { toCapitalize } from "../../../../utils/text-utils";
import { getFieldDisplayName } from "../../../../utils/utilities";
import { getTickValues } from "../../hi-viz-area/ant-charts/ant-utils";
import { defaultColorPaletteSchemes } from "../../hi-viz-area/ant-charts/constants";
import { checkMeasureFieldsExistInRowsColumns } from "../../hi-viz-area/table/table-utils";
import { isFloat } from "../../hi-viz-area/utils/utillities";
import { getCardIconValues } from "../components/properties/property-card-utils";
import { formatGroupOptions } from "./constants";

const numberItems = {
  thousandSperator: false,
  decimalPlace: 2,
  prefix: "",
  suffix: "",
  displayUnits: "None",
  percentage: false,
  numberCustom: "",
  apply: ["pane"],
  isApplyClicked: false,
  enableCustomFormatting: false
};

const numberItemsCreateMode = {
  thousandSperator: true,
  decimalPlace: 0,
  prefix: "",
  suffix: "",
  displayUnits: "None",
  percentage: false,
  numberCustom: "",
  apply: ["pane", "tooltip", "label", "axis", "actions", "legend"],
  isApplyClicked: true,
  autoFormatting: true,
  enableCustomFormatting: false
};

const dateItems = {
  day: "dayNumWithZero",
  week: "none",
  month: "monthNumWithZero",
  quarter: "none",
  year: "4digit",
  dateSeperator: "-",
  dateCustom: "",
  apply: ["pane"],
  enableCustomFormatting: false
};

const dateItemsCreateMode = {
  day: "dayNumWithZero",
  week: "none",
  month: "monthNumWithZero",
  quarter: "none",
  year: "4digit",
  dateSeperator: "-",
  dateCustom: "",
  apply: ["pane", "tooltip", "label", "axis", "actions", "legend"],
  autoFormatting: true,
  enableCustomFormatting: false
};

const timeItems = {
  hour: "24hr",
  minute: "mintuesNumber",
  second: "secondsNumber",
  milliSecond: "milliSecondsNumber",
  timeSeperator: ":",
  timeCustom: "",
  apply: ["pane"],
  enableCustomFormatting: false
};

const timeItemsCreateMode = {
  hour: "24hr",
  minute: "mintuesNumber",
  second: "secondsNumber",
  milliSecond: "milliSecondsNumber",
  timeSeperator: ":",
  timeCustom: "",
  apply: ["pane", "tooltip", "label", "axis", "actions", "legend",],
  autoFormatting: true,
  enableCustomFormatting: false
};

export const applyFormatProperties = (activeReport = {}) => {
  const tempReport = cloneDeep(activeReport);
  const { properties = {}, fields = [] } = tempReport || {};
  let tempProperties = cloneDeep(properties);
  if (!fields.length) return tempReport

  for (let field of fields) {
    let fieldType = getCanvasFieldDataType(field);
    if (!fieldType || fieldType === "text") continue;
    tempProperties.format.formatFields.push({
      id: field.id,
      values: getDefaultAFDataTypeValues(fieldType, "create"),
    })
  }
  tempReport.properties = tempProperties;
  return tempReport;
}

export const getPropertyAxisRange = (field, chartType) => {
  const { minRange, maxRange, dataType } = field?.data || {}
  let rangeData = {}
  let min;
  let max;
  if (dataType === "numeric" && (minRange || minRange === 0)) {
    if (isFloat(minRange.toString())) {
      min = parseFloat(minRange)
    } else {
      min = parseInt(minRange)
    }
  }
  if (dataType === "numeric" && (maxRange || maxRange === 0)) {
    if (isFloat(maxRange.toString())) {
      max = parseFloat(maxRange)
    } else {
      max = parseInt(maxRange)
    }
  }
  if ((min || min === 0) && (max || max === 0) && chartType === "antChart" && dataType === "numeric") {
    let diff = max - min
    if (diff > Math.round((min + max) / 2)) {
      rangeData.tickInterval = min
    }
  }
  if (dataType === "date" || dataType === "dateTime") {
    if (minRange) {
      min = moment(minRange).format('YYYY-MM-DD');
    }
    if (maxRange) {
      max = moment(maxRange).format('YYYY-MM-DD');
    }
    if (chartType === "antChart") {
      rangeData.type = "time"
    }
  }
  if (dataType === "dateTime" && chartType === "grid") {
    if (minRange) {
      min = moment(minRange).format('YYYY-MM-DD HH:mm:ss.SSS');
    }
    if (maxRange) {
      max = moment(maxRange).format('YYYY-MM-DD HH:mm:ss.SSS');
    }
  }
  if ((min || min === 0) || (max || max === 0)) {
    return { min, max, ...rangeData }
  }
  return null
}

const getAllData = (d1, d2) => {
  let data = []
  d1.forEach((row) => {
    let fieldData = d2?.map((item) => {
      return item[row]
    })
    data.push(fieldData)
  })
  data = data?.flat(Infinity)?.sort((a, b) => a - b)
  let avg = data?.reduce((a, b) => a + b)
  avg = parseInt(avg / data?.length)
  return { data, avg }
}

export const getClosestRoundNumber = (high) => {
  const magnitude = Math.floor(Math.log10(high));
  const nearestPowerOf10 = 10 ** magnitude;

  let multiple = 1;
  if (magnitude >= 1) {
    multiple = nearestPowerOf10;
  } else {
    while (high / multiple > 10) {
      multiple *= 10;
    }
  }

  const roundNumber = Math.round(high / multiple) * multiple;
  return roundNumber;
}

export const getSingleDimensionData = (data) => {
  if (data?.length) {
    let tempData = data?.map((item) => {
      if (Array.isArray(item)) {
        return item?.map((i) => {
          if (typeof i === 'object') return i?.getMembers()
          return i
        })
      }
      return item
    })
    return tempData?.flat(Infinity);
  }
  return data
}

export const checkIsCustomContinuousField = (field) => {
  return field?.custom && field?.floatingType === "continous";
}

export const getMinAndMaxRangeForSynchronize = (rows, columns, fields, actualData) => {
  let rangeData = {}
  let min;
  let max;
  let axis;
  rows = getSingleDimensionData(rows);
  columns = getSingleDimensionData(columns);
  if (rows?.length && rows?.length >= 2) {
    const filteredFields = fields.filter((field) => {
      return rows.includes(getFieldDisplayName(field))
    })
    if (filteredFields?.every((field) => (field?.type?.dataType === 'numeric' || checkIsCustomContinuousField(field)))) {
      let { data, avg } = getAllData(rows, actualData)
      min = data[0]
      max = getClosestRoundNumber(data[data.length - 1])
      axis = 'y'
      // rangeData.tickInterval = avg
    }
  }
  if (columns?.length && columns?.length >= 2) {
    const filteredFields = fields.filter((field) => {
      return columns.includes(getFieldDisplayName(field))
    })
    if (filteredFields?.every((field) => (field?.type?.dataType === 'numeric' || checkIsCustomContinuousField(field)))) {
      let { data, avg } = getAllData(columns, actualData)
      min = data[0]
      max = getClosestRoundNumber(data[data.length - 1])
      axis = 'x'
      // rangeData.tickInterval = avg
    }
  }
  return { min, max, axis, ...rangeData }
}


const getRangeLabel = (dataType, x) => {
  if (x === 1 && dataType === "numeric") {
    return "Min value"
  }
  if (x === 2 && dataType === "numeric") {
    return "Max value"
  }
  if (x === 1 && (dataType === "dateTime" || dataType === "date")) {
    return "Start Date"
  }
  if (x === 2 && (dataType === "dateTime" || dataType === "date")) {
    return "End Date"
  }
}

const getRangeElementType = (dataType) => {
  if (dataType === "numeric") {
    return "Input"
  }
  if (dataType === "dateTime" || dataType === "date") {
    return "DatePicker"
  }
  return ""
}

export const getRangeTooltipInfo = (dataType, index) => {
  if (dataType === "numeric" && index === 1) {
    return `Range/domain setting value lets you enter a value in an input box to define a range of chart. Give lower limit of the range in this input box (Percentage charts do not support range options).`
  }
  if (dataType === "numeric" && index === 2) {
    return `Range/domain setting value lets you enter a value in an input box to define a range of chart. Give upper limit of the range in this input box (Percentage charts do not support range options).`
  }
  if ((dataType === "dateTime" || dataType === "date") && index === 1) {
    return `Range/domain setting value lets you enter a value in an input box to define a range of chart. Give lower limit of the date range in this input box.`
  }
  if ((dataType === "dateTime" || dataType === "date") && index === 2) {
    return `Range/domain setting value lets you enter a value in an input box to define a range of chart. Give upper limit of the date range in this input box.`
  }
  return ""
}

const getCardPrefixElementType = (cardPrefixType) => {
  switch (cardPrefixType) {
    case "selectIcon":
      return "Select";
    case "svg":
      return "NormalTextArea"
    default:
      return "Input"
  }
}

export const getUpdatedProperties = (itemsData, groupKey, initialReport) => {
  const groupData = itemsData.filter((item) => item.groupId === groupKey);
  var updatedData = groupData.reduce(
    (obj, item) => Object.assign(obj, { [item.key]: item.value }),
    {}
  );
  return updatedData;
};

export const getUpdatedRangeProperties = (reportData, itemsData, groupKey, fieldsData = [], fieldId, axisRangeDataType, synchronize, metadata = []) => {
  const groupData = itemsData.filter((item) => item.groupId === groupKey);
  const dataField = groupData.find((data) => data.key === "applyRangeOn");
  const selectedField = fieldsData.find((field) => field.id === dataField.value);
  const convertedData = groupData.reduce(
    (obj, item) => Object.assign(obj, { [item.key]: item.value }),
    { ...selectedField?.values }
  );
  const selectedReportField = reportData?.fields?.find((field) => field.id === dataField.value);
  // delete convertedData.formatDataType;
  const updatedData = fieldsData.map((eachField) => {
    if (eachField.id === dataField.value) {
      const name = getFieldDisplayName(selectedReportField) || ""
      let dataType = getCanvasFieldDataType(selectedReportField)
      if (selectedReportField?.floatingType === "continous") dataType = "numeric"
      if (selectedReportField?.custom) {
        dataType = getCustomFieldDataType(metadata, selectedReportField)
      }
      return {
        id: convertedData.applyRangeOn,
        data: {
          ...convertedData,
          name,
          dataType
        },
      };
    }
    return eachField;
  });
  return {
    fields: updatedData,
    activeDatatype: axisRangeDataType,
    activeId: fieldId,
    gridLines: convertedData.gridLines || [],
    synchronize: synchronize,
    showAxisName: convertedData.showAxisName,
    showGridChartAxisName: convertedData.showGridChartAxisName
  };
};
export const applyColor = (obj, layer, formatColor, propertyColorField) => {
  if (formatColor?.showAll) {
    const singleFiledcolor = getFiledValueColor(obj, formatColor);
    if (singleFiledcolor) {
      return singleFiledcolor;
    }
    return getHTMLColorFormat({ r: 84, g: 108, b: 230, a: 1 });
  } else if (
    layer.options.xField === propertyColorField ||
    layer.options.yField === propertyColorField
  ) {
    return getHTMLColorFormat(formatColor.defaultColor);
  }
  return getHTMLColorFormat({ r: 84, g: 108, b: 230, a: 1 });
};


export const getFormatFields = (itemsData, groupKey, fieldsData, fieldId, showAllFormatFields) => {
  const groupData = itemsData.filter((item) => item.groupId === groupKey);
  const dataField = groupData.find((data) => data.key === "field");
  const selectedField = fieldsData.find((field) => field.id === dataField.value);
  const convertedData = groupData.reduce(
    (obj, item) => Object.assign(obj, { [item.key]: item.value }),
    { ...selectedField?.values }
  );
  delete convertedData.formatDataType;
  const updatedData = fieldsData.map((eachField) => {
    if (eachField.id === dataField.value) {
      return {
        id: convertedData.field,
        values: {
          ...convertedData,
          isApplyClicked: true,
          suffix: convertedData.suffix,
        },
      };
    }
    return eachField;
  });
  return {
    formatFields: updatedData,
    formatDatatype: convertedData.formatDatatype,
    activeFieldId: fieldId,
    showAll: showAllFormatFields,
  };
};

export const getUpdatedColorProperties = (
  itemsData,
  groupKey,
  showAllColorFields,
  formatColorField,
  formatColorStyle,
  report
) => {
  const groupData = itemsData.filter((item) => item.groupId === groupKey);
  var updatedData = groupData.reduce((prev, item) => {
    return [...prev, [item.key, item.value]]; //savingd data in array, array[0] is text, array[1] is color
  }, []);
  const defaultColor = updatedData.find((data) => data[0] === "defaultColor");
  const minimum = updatedData.find((data) => data[0] === "minimum");
  const maximum = updatedData.find((data) => data[0] === "maximum");
  const backgroundColor = updatedData.find((data) => data[0] === "backgroundColor")
  const enableSteps = updatedData.find((data) => data[0] === "enableSteps");
  const steps = updatedData.find((data) => data[0] === "steps");
  const enableReverse = updatedData.find((data) => data[0] === "enableReverse");
  const minValue = updatedData.find((data) => data[0] === "minValue");
  const maxValue = updatedData.find((data) => data[0] === "maxValue");
  const centerValue = updatedData.find((data) => data[0] === "centerValue");
  const enableAdvanceSteps = updatedData.find((data) => data[0] === "enableAdvanceSteps");

  return {
    defaultColor: defaultColor ? defaultColor[1] : report.properties.formatColor.defaultColor,
    minimum: minimum ? minimum[1] : report.properties.formatColor.minimum,
    maximum: maximum ? maximum[1] : report.properties.formatColor.maximum,
    showAll: showAllColorFields,
    dataColors: updatedData,
    formatColorField,
    formatColorStyle,
    backgroundColor: backgroundColor ? backgroundColor[1] : false,
    enableSteps: enableSteps ? enableSteps[1] : false,
    steps: steps ? steps[1] : null,
    enableReverse: enableReverse ? enableReverse[1] : false,
    minValue: minValue ? minValue[1] : null,
    maxValue: maxValue ? maxValue[1] : null,
    centerValue: centerValue ? centerValue[1] : null,
    enableAdvanceSteps: enableAdvanceSteps ? enableAdvanceSteps[1] : false
  };
};

export const getUpdatedCardProperties = (itemsData, groupKey) => {
  const groupData = itemsData.filter((item) => item.groupId === groupKey);
  const cardData = {};
  groupData.forEach((obj) => {
    if (obj.key === "cardTitle") {
      cardData["title"] = obj.value;
    } else {
      cardData[obj.key] = obj.value;
    }
  });
  return cardData
};

export const getDataTypeValues = (dataType) => {
  if (dataType === "numeric") {
    return numberItems;
  }
  if (dataType === "date") {
    return { ...dateItems, isApplyClicked: false };
  }
  if (dataType === "time") {
    return { ...timeItems, isApplyClicked: false };
  }
  if (dataType === "dateTime") {
    return { ...dateItems, ...timeItems, isApplyClicked: false };
  }
};

export const getDefaultAFDataTypeValues = (dataType) => {
  if (dataType === "numeric") {
    return numberItemsCreateMode;
  }
  if (dataType === "date") {
    return { ...dateItemsCreateMode, isApplyClicked: true };
  }
  if (dataType === "time") {
    return { ...timeItemsCreateMode, isApplyClicked: true };
  }
  if (dataType === "dateTime") {
    return { ...dateItemsCreateMode, ...timeItemsCreateMode, isApplyClicked: true };
  }
  return {};
};

export const getFields = (report, showAll, type, addTooltip = false) => {
  const dataFields = report.fields?.filter((field) => {
    let dataType = field ? getCanvasFieldDataType(field) : "";
    if (type === "axisRange") {
      return ["column", "row"].includes(field?.addedAs)
    }
    if (showAll) return true
    if (dataType === "text" && field?.floatingType === "continous" && ["format"].includes(type)) return true
    return dataType !== "text"
  }) || [];

  const rowsAndColums = dataFields.filter((field) => ["row", "column", "trend_field", ...(type === "format" ? ["measure_field"] : [])].includes(field.addedAs))
  const markLayers = dataFields.filter((field) => !["row", "column"].includes(field.addedAs))

  let finalFields = [...rowsAndColums]

  markLayers.forEach((mark) => {
    let isPresent = false
    isPresent = rowsAndColums.find((field) => field.column === mark.column) || finalFields.find((field) => field.column === mark.column)
    if (!isPresent) {
      finalFields.push(mark)
    }
  })

  const modifiedFields = finalFields.map((field) => {
    let tempField = {
      key: field.id, label: field.alias ? field.alias : field.autogen_alias,
    }
    if (addTooltip) {
      tempField.tooltip = ['trend_field'].includes(field.addedAs) ? 'This is Card Trend Field.' : (field?.alias ?? field?.autogen_alias)
    }
    return tempField;
  });

  return modifiedFields;
};

export const getFieldsForFormat = (fields = [], allFields = []) => {
  const measureValueKey = allFields.find((f) => f.column === MEASURE_VALUE)?.id || "";
  const nonMeasureFields = fields.filter((field) => {
    let actualField = allFields.find((f) => f.id === field.key);
    return MEASURE_VALUE !== actualField.column && !['measure_field'].includes(actualField.addedAs);
  })
  const measureFields = fields.filter((field) => {
    let actualField = allFields.find((f) => f.id === field.key);
    return MEASURE_VALUE === actualField.column || ['measure_field'].includes(actualField.addedAs);
  }).sort((a, b) => {
    if (a.key === measureValueKey) return -1;
    if (b.key === measureValueKey) return 1;
    return 0;
  }).map((field) => {
    let returnValue = { ...field }
    if (field.key !== measureValueKey) {
      returnValue.space = true;
      returnValue.tooltip = `${field.label}, note : This is measure field that is added under measures in marks.`;
    }
    return returnValue;
  })

  return [...measureFields, ...nonMeasureFields];
}

export const getFieldName = (formatColorField, report) => {
  const field = report.fields.find((field) => {
    return field.id === formatColorField;
  });
  let name = "";
  if (field) {
    name = getFieldDisplayName(field);
  }
  return name;
};

export const getDataIndex = (uniqueData, text, fieldType) => {
  let num = text
  if (fieldType === "numeric") {
    const isFloatType = isFloat(num?.toString())
    if (isFloatType) {
      num = parseFloat(num)
    } else {
      num = parseInt(num)
    }
  }
  uniqueData.sort((a, b) => a - b)
  const index = uniqueData.indexOf(num)
  return index
}

export const getColorField = (formatColor, text) => {
  const field = formatColor?.dataColors.find((eachData) => {
    if (typeof text === "number") {
      return eachData[0] === text.toString();
    }
    return eachData[0] === text;
  });
  return field;
};

export const getEachFieldColor = (formatColor, text) => {
  let color = "";
  const field = getColorField(formatColor, text);
  if (field?.length) {
    const colorValue = field[1];
    color = getHTMLColorFormat(colorValue);
  }
  return color;
};

export const getHTMLColorFormat = (colorValue = { a: 1, b: 0, g: 0, r: 0 }) => {
  return `rgba(${colorValue.r}, ${colorValue.g}, ${colorValue.b}, ${colorValue.a})`
}

export const generateColorRange = (startColor, endColor, N) => {
  let colors = [`rgba(${startColor.r}, ${startColor.g}, ${startColor.b}, ${startColor.a})`];
  for (var i = 1; i <= N - 2; i++) {
    let Ri = Math.round(startColor.r + ((endColor.r - startColor.r) * i) / N);
    let Gi = Math.round(startColor.g + ((endColor.g - startColor.g) * i) / N);
    let Bi = Math.round(startColor.b + ((endColor.b - startColor.b) * i) / N);
    let Ai = Math.round(startColor.a + ((endColor.a - startColor.a) * i) / N);
    colors.push(`rgba(${Ri}, ${Gi}, ${Bi}, ${Ai})`);
  }
  return [...colors, `rgba(${endColor.r}, ${endColor.g}, ${endColor.b}, ${endColor.a})`];
};

// export const generateColorRange = (startColor, endColor, N, step = null) => {
//   const colorCount = step || N;

//   let uniqueColors = [];

//   for (let i = 0; i < colorCount; i++) {
//     const ratio = colorCount === 1 ? 0 : i / (colorCount - 1);
//     const r = Math.round(startColor.r + (endColor.r - startColor.r) * ratio);
//     const g = Math.round(startColor.g + (endColor.g - startColor.g) * ratio);
//     const b = Math.round(startColor.b + (endColor.b - startColor.b) * ratio);
//     const a = startColor.a + (endColor.a - startColor.a) * ratio;

//     uniqueColors.push(`rgba(${r}, ${g}, ${b}, ${a})`);
//   }

//   let colors = [];
//   const itemsPerColor = N / colorCount;

//   for (let i = 0; i < N; i++) {
//     const colorIndex = Math.min(Math.floor(i / itemsPerColor), colorCount - 1);
//     colors.push(uniqueColors[colorIndex]);
//   }

//   return colors;
// };

export const getColorFromValue = (text, colorRanges = []) => {
  let num = text
  const isFloatType = isFloat(num?.toString())
  if (isFloatType) {
    num = parseFloat(num)
  } else {
    num = parseInt(num)
  }
  let colorRange = colorRanges.filter(({ min, max }) => num >= min && num <= max) || [];
  colorRange = colorRange?.[colorRange.length - 1] || { color: "#000" };
  return colorRange.color;
}

export const getMinMax = (data) => {
  let largestPositive = -Infinity;
  let largestAbsolute = -Infinity;

  for (const num of data) {
    const abs = Math.abs(num);
    if (num > 0 && num > largestPositive) largestPositive = num;
    if (abs > largestAbsolute) largestAbsolute = abs;
  }

  const hasNegatives = data.some(n => n < 0);

  if (hasNegatives) {
    const max = largestAbsolute;
    const min = -largestAbsolute;
    return { min, max };
  } else {
    const min = Math.min(...data);
    const max = Math.max(...data);
    return { min, max };
  }
}

export const generateColorRanges = (data = [], formatColor = {}) => {
  const { minimum: startColor, maximum: endColor, steps: step, enableAdvanceSteps } = formatColor || {}
  if (!step || !data?.length) return [];
  let minValue, maxValue, centerValue;
  const { min, max } = getMinMax(data);
  minValue = min;
  maxValue = max;
  centerValue = parseInt((min + max) / 2);

  if (enableAdvanceSteps) {
    minValue = formatColor?.minValue
    maxValue = formatColor?.maxValue
    centerValue = formatColor?.centerValue
  }

  const center = centerValue !== undefined ? centerValue : parseInt((minValue + maxValue) / 2);
  const isOddStep = step % 2 === 1;
  const colorsPerSide = Math.floor(step / 2);

  const generateColor = (ratio) => {
    const r = Math.round(startColor.r + (endColor.r - startColor.r) * ratio);
    const g = Math.round(startColor.g + (endColor.g - startColor.g) * ratio);
    const b = Math.round(startColor.b + (endColor.b - startColor.b) * ratio);
    const a = startColor.a + (endColor.a - startColor.a) * ratio;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  };

  const createRanges = (rangeMin, rangeMax, count, startIdx) => {
    const rangeSize = (rangeMax - rangeMin) / count;
    return Array.from({ length: count }, (_, i) => ({
      min: rangeMin + (i * rangeSize),
      max: rangeMin + ((i + 1) * rangeSize),
      color: generateColor((startIdx + i) / (step - 1))
    }));
  };

  let colorRanges = [];

  colorRanges.push(...createRanges(minValue, center, colorsPerSide, 0));

  if (isOddStep) {
    colorRanges.push({
      min: center,
      max: center,
      color: generateColor(colorsPerSide / (step - 1))
    });
  }

  const upperStartIdx = isOddStep ? colorsPerSide + 1 : colorsPerSide;
  colorRanges.push(...createRanges(center, maxValue, colorsPerSide, upperStartIdx));

  return colorRanges;
};

export const generateColorsFromRange = (data = [], formatColor) => {
  const colorRanges = generateColorRanges(data, formatColor);
  const sortedData = data.sort((a, b) => a - b);
  return sortedData.map((d) => getColorFromValue(d, colorRanges));
}

export const getDefaultValue = (report, formatColorField) => {
  const selectedField = report.fields.find((field) => field.id === formatColorField);
  const dataType = selectedField ? getCanvasFieldDataType(selectedField) : "";
  if (dataType === "text") return "fieldValue";
  return "gradient";
};
function isValidTimestamp(timestamp) {
  if (typeof timestamp !== "number") {
    return false;
  }
  if (isNaN(timestamp)) {
    return false;
  }
  const date = new Date(timestamp);
  return !isNaN(date);
}

export const getGradientColor = (obj, formatColor, data) => {
  const colors = generateColorRange(formatColor?.minimum, formatColor?.maximum, data.length);
  for (let key in obj) {
    let color = getHTMLColorFormat(formatColor.defaultColor);
    let value = obj[key];

    if (isValidTimestamp(value)) {
      value = moment(value).format("YYYY-MM-DD");
    }
    const fieldData = data.map((d) => d[key]);
    const index = fieldData.indexOf(value);
    // console.log({ index });
    if (index !== -1) {
      color = colors[index];
    }
    return color;
  }
};

export const getFiledValueColor = (obj, formatColor) => {
  let singleFiledcolor = null;
  for (let key in obj) {
    if (formatColor?.dataColors?.length) {
      let value = obj[key];

      if (isValidTimestamp(value)) {
        value = moment(value).format("YYYY-MM-DD");
      }
      singleFiledcolor = getEachFieldColor(formatColor, value);
    }
    if (singleFiledcolor) {
      return singleFiledcolor;
    }
  }
};

export const getFieldData = (data, fieldName) => {
  let fieldData = []
  if (data?.length && fieldName) {
    data.forEach((eachData) => {
      if (eachData[fieldName] && !fieldData.includes(eachData[fieldName])) {
        fieldData.push(eachData[fieldName]);
      }
    });
  }
  return fieldData
}

export const getGridChartColorFormatScheme = (formatColor, domainData, combine) => {
  const colorScheme = []
  if (combine) {
    if (domainData.length && formatColor?.dataColors.length) {
      domainData.forEach((eachData) => {
        if (formatColor?.showAll) {
          let colorData = formatColor.dataColors.find((eachColor) => {
            return eachColor[0] === eachData
          })
          if (colorData) {
            colorScheme.push(getHTMLColorFormat(colorData[1]))
          }
        } else {
          colorScheme.push(getHTMLColorFormat(formatColor.defaultColor))
        }
      })
    }
  } else {
    if (formatColor?.showAll) {
      if (domainData.length && formatColor?.dataColors.length > 5) {
        domainData.forEach((eachData) => {
          let colorData = formatColor.dataColors.find((eachColor) => {
            return eachColor[0] === eachData
          })
          if (colorData) {
            colorScheme.push(getHTMLColorFormat(colorData[1]))
          }
        })
        // formatColor?.dataColors.forEach((eachData, i) => {
        //   if (i > 4) {
        //     colorScheme.push(getHTMLColorFormat(eachData[1]))
        //   }
        // })
      }
    } else {
      domainData.forEach(() => {
        colorScheme.push(getHTMLColorFormat(formatColor.defaultColor))
      })
    }
  }
  return colorScheme
}

const getColorDataFields = (data, formatColor, report, showAllColorFields, formatColorField) => {
  let dataWithField = []
  let fieldName = getFieldName(formatColorField, report);

  if (fieldName) {
    dataWithField = getFieldData(data, fieldName);
  }

  dataWithField = [...new Set(dataWithField)];
  let colorFileds = [];
  if (showAllColorFields) {
    if (data?.length) {
      colorFileds = dataWithField.reduce((prev, current) => {
        let propertyField = {};
        let color = formatColor.defaultColor;
        if (formatColor?.dataColors.length) {
          const field = getColorField(formatColor, current);
          if (field) {
            color = field[1];
          }
        }
        propertyField = {
          key: `${current}`,
          label: `${current}`,
          value: color,
          elementType: "ColorPicker",
          groupId: "color",
        };
        return [...prev, propertyField];
      }, []);
    }
  }
  return colorFileds;
};

export const getPropertyItems = ({
  report: actualReport = {},
  formatDatatype = "",
  fields = {},
  fieldId = {},
  data = {},
  showAllColorFields = false,
  showAllFormatFields = false,
  formatColorField = "",
  formatColorStyle = "",
  formatColorSteps,
  formatColorEnableSteps,
  formatColorEnableReverse,
  formatMinColor,
  formatMaxColor,
  isPercentageEnabled = false,
  axisRangeId = "", axisRangeDataType = "", axisRangeFields = [],
  cardPrefixType = "None",
  cardSuffixType = "None",
  cardTitle = "",
  cardPrefix = "",
  cardSuffix = "",
  gridLines = [],
  showAxisName,
  showGridChartAxisName,
  cardPrefixColor = { a: 1, b: 0, g: 0, r: 0 },
  cardSuffixColor = { a: 1, b: 0, g: 0, r: 0 },
  showMoreCardIcons,
  synchronize = false,
  recordsPerPage,
  mapStyle,
  longitude,
  latitude,
  mapZoom,
  horizontalScroll = false,
  smooth = false,
  fetchAllRecords = false,
  disableDefaultOptions = false,
  onRemoveFormatColorField = () => { },
  progressTarget = 0,
  progressChartType = '',
  isProgressTargetStatic = true,
  // showTargetAndValue = false,
  statisticType = 'percentage',
  doughnutPrefixType = "",
  doughnutSuffixType = "",
  doughnutPrefix = "",
  doughnutSuffix = "",
  doughnutTitle = '',
  showDoughnutTitle = false,
  radarChartType = 'area',
  progressRange = 5,
  progressRangeColors = {},
  mapDefaultShape = 'circle',
  mapShowAllShapes = false,
  selectedMColor = '',
  setSelectedMColor = () => { },
  customColors,
  enableCustomColors,
  customColorPaletteName,
  onCustomColorPaletteAdd = () => { },
  chartColorPalette = {},
  setCustomColors = () => { },
  setEnableCustomColors = () => { },
  setCustomColorPaletteName = () => { },
  enablePagination = false,
  // treeMapChartType = '',
  relationChartType,
  dispatch,
  // autoFormatting = true,
  isTrend,
  showCardTitle,
  trendPagination,
  displayTrend,
  spaceBeforeDisplayUnits = false,
  canvasView,
  canvasWidth,
  canvasHeight,
  canvasAlign,
  trendPrefix,
  trendPrefixPosition,
  cardView,
  cardWidth,
  cardHeight,
  // mapType,
  showTooltip,
  onOpenTooltipTemplateDrawer = () => { },
  formatColorMinValue,
  formatColorMaxValue,
  formatColorCenterValue,
  enableAdvanceSteps,
  enableTemplate,
  enableCustomFormatting,
  customFormat
}) => {
  const reportForFormat = cloneDeep(actualReport)
  let report = { ...actualReport, fields: actualReport?.fields?.filter((field) => field.addedAs !== "measure_field") }
  const { fields: rFields = [], marksList = [] } = report || {}
  const { shape = {}, subVizType = '' } = marksList?.[0] || {};
  let reportFields = rFields.filter((f) => ['row', 'column'].includes(f?.addedAs))?.map((field) => {
    return {
      name: getFieldDisplayName(field),
      type: field?.floatingType || ''
    }
  }) || [];
  let numericItems = [];
  let dateItems = [];
  let timeItems = [];
  let axisItems = [];
  let autoFormattingProperty = [];
  let tableFields = [];
  let shapeFields = [];
  let canvasFields = [];
  // let sankeyChartFields = [];
  let isPresent = false
  let activeField = null
  let activeAxisRangeField = null, formatColorFieldType = ""
  let { title = {}, subTitle = {}, format = {}, cache = {}, formatColor = {}, bar = {}, legend = {}, radial = {}, axisRange = {}, card = {}, labels = {}, crosstab = {}, table = {}, line = {}, map = {}, shape: shapeP = {}, chartTheme = {}, charts = {}, filter = {} } = report?.reportData?.properties || {};
  const colorPaletteColors = { ...defaultColorPaletteSchemes, ...chartColorPalette };

  activeField = fields?.length && fields.find((field) => field.id === fieldId);
  activeAxisRangeField = axisRangeFields?.length && axisRangeFields.find((field) => field.id === axisRangeId);

  const { isPresent: isMeasureValuePresent } = checkMeasureFieldsExistInRowsColumns(reportForFormat?.fields)

  if (activeField && reportForFormat?.fields?.length) {
    isPresent = reportForFormat.fields.find((field) => field.id === activeField.id);
    if (!isPresent) {
      activeField = null
      fieldId = ""
    }
  }
  const isCreateMode = ["create"].includes(report.mode)

  if (activeAxisRangeField && report?.fields.length) {
    isPresent = report.fields.find((field) => field.id === activeAxisRangeField.id);
    if (!isPresent) {
      activeAxisRangeField = null
      axisRangeId = ""
    }
  }

  if (formatColorField && report?.fields.length) {
    isPresent = report.fields?.find((field) => field.id === formatColorField);
    if (isPresent) {
      formatColorFieldType = getCanvasFieldDataType(isPresent)
    }
    if (!isPresent) {
      formatColorField = ""
      formatColorStyle = ""
      formatColorFieldType = ""
    }
  }

  const getProgressRangeColorsItems = (progressRange, progressRangeColors) => {
    let ticks = getTickValues(Array.from({ length: progressRange }, (_, i) => i + 1, progressRange), true);
    return ticks.map((item, index) => {
      if (index === 0) return null;
      return {
        key: `${item}%`,
        label: `${item}%`,
        value: progressRangeColors[`${item}%`] || { r: 84, g: 108, b: 230, a: 1 },
        elementType: "ColorPicker",
        groupId: "progress",
      }
    }).filter(Boolean);
  }

  const handleColorPaletteEdit = (name) => {
    if (name) {
      setEnableCustomColors(true)
      setCustomColors(chartColorPalette['Custom Colors'][name])
      setCustomColorPaletteName(name)
    }
  }

  const handleColorPaletteDelete = (name) => {
    if (name) {
      dispatch(deleteCustomChartColorPalette(name))
    }
  }

  const handleColorPaletteCopy = (name) => {
    if (name) {
      let payload = {
        [name]: chartColorPalette['Custom Colors'][name]
      }
      dispatch(copyColorPaletteToOtherReports(payload))
    }
  }

  const crosstabItems = [
    {
      key: "showGrandTotals",
      label: i18n.t("reportTranslation:PROP_SHOW_GRAND_TOTALS"),
      value: crosstab?.showGrandTotals,
      elementType: "Switch",
      groupId: "crosstab",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_GRAND_TOTALS"),
      showWarning: isMeasureValuePresent,
      warningMessage: i18n.t("reportTranslation:PROP_WARN_CROSSTAB_MEASURE")
    },
    {
      key: "showRowGrandTotals",
      label: i18n.t("reportTranslation:PROP_SHOW_ROW_GRAND_TOTALS"),
      value: crosstab?.showRowGrandTotals,
      elementType: "Switch",
      groupId: "crosstab",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_ROW_GRAND_TOTALS"),
      showWarning: isMeasureValuePresent,
      warningMessage: i18n.t("reportTranslation:PROP_WARN_CROSSTAB_MEASURE")
    },
    {
      key: "showColumnGrandTotals",
      label: i18n.t("reportTranslation:PROP_SHOW_COL_GRAND_TOTALS"),
      value: crosstab?.showColumnGrandTotals,
      elementType: "Switch",
      groupId: "crosstab",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_COL_GRAND_TOTALS"),
      showWarning: isMeasureValuePresent,
      warningMessage: i18n.t("reportTranslation:PROP_WARN_CROSSTAB_MEASURE")
    },
    {
      key: "showSubTotals",
      label: i18n.t("reportTranslation:PROP_SHOW_SUB_TOTALS"),
      value: crosstab?.showSubTotals,
      elementType: "Switch",
      groupId: "crosstab",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_SUB_TOTALS"),
      showWarning: isMeasureValuePresent,
      warningMessage: i18n.t("reportTranslation:PROP_WARN_CROSSTAB_MEASURE")
    },
    {
      key: "showRowSubTotals",
      label: i18n.t("reportTranslation:PROP_SHOW_ROW_SUB_TOTALS"),
      value: crosstab?.showRowSubTotals,
      elementType: "Switch",
      groupId: "crosstab",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_ROW_SUB_TOTALS"),
      showWarning: isMeasureValuePresent,
      warningMessage: i18n.t("reportTranslation:PROP_WARN_CROSSTAB_MEASURE")
    },
    {
      key: "showColumnSubTotals",
      label: i18n.t("reportTranslation:PROP_SHOW_COL_SUB_TOTALS"),
      value: crosstab?.showColumnSubTotals,
      elementType: "Switch",
      groupId: "crosstab",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_COL_SUB_TOTALS"),
      showWarning: isMeasureValuePresent,
      warningMessage: i18n.t("reportTranslation:PROP_WARN_CROSSTAB_MEASURE")
    },
    {
      key: "grandTotalsPosition",
      label: i18n.t("reportTranslation:PROP_GRAND_TOTALS_POSITION"),
      value: crosstab?.grandTotalsPosition,
      elementType: "Select",
      groupId: "crosstab",
      values: [
        { key: "Top", label: i18n.t("reportTranslation:PROP_TOP") },
        { key: "Bottom", label: i18n.t("reportTranslation:PROP_BOTTOM") },
      ],
      tooltip: i18n.t("reportTranslation:PROP_TIP_GRAND_TOTALS_POSITION")
    },
    {
      key: "crosstabCollapse",
      label: i18n.t("reportTranslation:PROP_COLLAPSE"),
      value: crosstab?.crosstabCollapse,
      elementType: "Select",
      groupId: "crosstab",
      values: [
        { key: "All", label: i18n.t("reportTranslation:PROP_ALL") },
        { key: "Columns", label: i18n.t("reportTranslation:PROP_COLUMNS") },
        { key: "Rows", label: i18n.t("reportTranslation:PROP_ROWS") },
        { key: "None", label: i18n.t("reportTranslation:PROP_NONE") },
      ],
      tooltip: i18n.t("reportTranslation:PROP_TIP_COLLAPSE_CROSSTAB")
    },
    // {
    //   key: "subTotalsPosition",
    //   label: "Sub Totals position",
    //   value: crosstab?.subTotalsPosition,
    //   elementType: "Select",
    //   groupId: "crosstab",
    //   values: [
    //     { key: "Auto", label: "Auto" },
    //     { key: "Top", label: "Top" },
    //     { key: "Bottom", label: "Bottom" },
    //   ],
    //   tooltip:"Sub total position is a property that determines where the sub total value is displayed in a report: at the auto, top, or bottom."
    // },

  ]


  const filterItems = [
    {
      key: "filterHeaderBGColor",
      label: i18n.t("reportTranslation:PROP_HEADER_BG_COLOR"),
      value: filter.filterHeaderBGColor,
      elementType: "ColorPicker",
      groupId: "filter",
      tooltip: i18n.t("reportTranslation:PROP_TIP_HEADER_BG_COLOR")
    },
    {
      key: "filterHeaderTitleColor",
      label: i18n.t("reportTranslation:PROP_HEADER_TEXT_COLOR"),
      value: filter.filterHeaderTitleColor,
      elementType: "ColorPicker",
      groupId: "filter",
      tooltip: i18n.t("reportTranslation:PROP_TIP_HEADER_TEXT_COLOR")
    },
    {
      key: "filterHeaderFontSize",
      label: i18n.t("reportTranslation:PROP_HEADER_FONT_SIZE"),
      value: filter.filterHeaderFontSize,
      elementType: "InputNumber",
      groupId: "filter",
      tooltip: i18n.t("reportTranslation:PROP_TIP_HEADER_FONT_SIZE")
    },
    {
      key: "filterBGColor",
      label: i18n.t("reportTranslation:PROP_FILTER_BG_COLOR"),
      value: filter.filterBGColor,
      elementType: "ColorPicker",
      groupId: "filter",
      tooltip: i18n.t("reportTranslation:PROP_TIP_FILTER_BG_COLOR")
    },
    {
      key: "filterListItemColor",
      label: i18n.t("reportTranslation:PROP_LIST_TEXT_COLOR"),
      value: filter.filterListItemColor,
      elementType: "ColorPicker",
      groupId: "filter",
      tooltip: i18n.t("reportTranslation:PROP_TIP_LIST_TEXT_COLOR")
    },
    // {
    //   key: "filterListItemTickColor",
    //   label: "Selected Tick Background Color",
    //   value: filter.filterListItemTickColor,
    //   elementType: "ColorPicker",
    //   groupId: "filter",
    // },
    {
      key: "filterListItemFontSize",
      label: i18n.t("reportTranslation:PROP_LIST_FONT_SIZE"),
      value: filter.filterListItemFontSize,
      elementType: "InputNumber",
      groupId: "filter",
      tooltip: i18n.t("reportTranslation:PROP_TIP_LIST_FONT_SIZE")
    },
  ]

  const items = [
    {
      key: "show",
      label: i18n.t("reportTranslation:PROP_SHOW"),
      value: title.show,
      elementType: "Switch",
      groupId: "title",
    },
    {
      key: "value",
      label: i18n.t("reportTranslation:PROP_TEXT"),
      placeHolder: "Enter title",
      value: title.value,
      elementType: "Input",
      groupId: "title",
    },
    {
      key: "padding",
      label: i18n.t("reportTranslation:PROP_PADDING"),
      value: title.padding,
      elementType: "InputNumber",
      groupId: "title",
    },
    {
      key: "fontSize",
      label: i18n.t("reportTranslation:PROP_FONT_SIZE"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_FONT_SIZE_PX"),
      value: title.fontSize,
      elementType: "InputNumber",
      groupId: "title",
    },
    {
      key: "fontColor",
      label: i18n.t("reportTranslation:PROP_FONT_COLOR"),
      value: title.fontColor,
      elementType: "ColorPicker",
      groupId: "title",
    },
    {
      key: "alignment",
      label: i18n.t("reportTranslation:PROP_ALIGNMENT"),
      value: title.alignment,
      elementType: "Select",
      groupId: "title",
      values: [
        { key: "left", label: i18n.t("reportTranslation:PROP_LEFT") },
        { key: "right", label: i18n.t("reportTranslation:PROP_RIGHT") },
        { key: "center", label: i18n.t("reportTranslation:PROP_CENTER") },
      ],
    },
    {
      key: "position",
      label: i18n.t("reportTranslation:PROP_POSITION"),
      value: title.position,
      elementType: "Select",
      groupId: "title",
      values: [
        { key: "top", label: i18n.t("reportTranslation:PROP_TOP") },
        { key: "bottom", label: i18n.t("reportTranslation:PROP_BOTTOM") },
      ],
    },
    {
      key: "show",
      label: i18n.t("reportTranslation:PROP_SHOW"),
      value: subTitle.show,
      elementType: "Switch",
      groupId: "subTitle",
    },
    {
      key: "value",
      label: i18n.t("reportTranslation:PROP_TEXT"),
      placeHolder: "Enter sub title",
      value: subTitle.value,
      elementType: "Input",
      groupId: "subTitle",
    },
    {
      key: "padding",
      label: i18n.t("reportTranslation:PROP_PADDING"),
      value: subTitle.padding,
      elementType: "InputNumber",
      groupId: "subTitle",
    },
    {
      key: "fontSize",
      label: i18n.t("reportTranslation:PROP_FONT_SIZE"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_FONT_SIZE_PX"),
      value: subTitle.fontSize,
      elementType: "InputNumber",
      groupId: "subTitle",
    },
    {
      key: "fontColor",
      label: i18n.t("reportTranslation:PROP_FONT_COLOR"),
      value: subTitle.fontColor,
      elementType: "ColorPicker",
      groupId: "subTitle",
    },
    {
      key: "alignment",
      label: i18n.t("reportTranslation:PROP_ALIGNMENT"),
      value: subTitle.alignment,
      elementType: "Select",
      groupId: "subTitle",
      values: [
        { key: "left", label: i18n.t("reportTranslation:PROP_LEFT") },
        { key: "right", label: i18n.t("reportTranslation:PROP_RIGHT") },
        { key: "center", label: i18n.t("reportTranslation:PROP_CENTER") },
      ],
    },
    {
      key: "position",
      label: i18n.t("reportTranslation:PROP_POSITION"),
      value: subTitle.position,
      elementType: "Select",
      groupId: "subTitle",
      values: [
        { key: "top", label: i18n.t("reportTranslation:PROP_TOP") },
        { key: "bottom", label: i18n.t("reportTranslation:PROP_BOTTOM") },
      ],
    },
    {
      key: "isCacheEnabled",
      label: i18n.t("reportTranslation:PROP_CACHE"),
      value: cache.isCacheEnabled,
      elementType: "Switch",
      groupId: "cache",
      tooltip: i18n.t("reportTranslation:PROP_TIP_CACHE")
    },
    {
      key: "interval",
      label: i18n.t("reportTranslation:PROP_INTERVAL"),
      value: cache.interval,
      elementType: "TimePicker",
      defaultValue: "00:00:01",
      showNow: false,
      groupId: "cache",
      tooltip: i18n.t("reportTranslation:PROP_TIP_INTERVAL"),
    },
    {
      key: "showAllFormatFields",
      label: i18n.t("reportTranslation:PROP_SHOW_ALL_FIELDS"),
      value: showAllFormatFields,
      elementType: "Switch",
      groupId: "format",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_ALL_FIELDS")
    },
    {
      key: "field",
      label: i18n.t("reportTranslation:PROP_FIELD"),
      value: fieldId,
      elementType: "Select",
      groupId: "format",
      values: getFieldsForFormat(getFields(reportForFormat, showAllFormatFields, "format", true), (reportForFormat.fields)),
      // dropdownTooltipEnabled: true
    },
    {
      key: "apply",
      label: i18n.t("reportTranslation:PROP_APPLY"),
      tooltip: i18n.t("reportTranslation:PROP_APPLY_ON"),
      value: activeField?.values?.apply ? activeField.values.apply : [],
      elementType: "Select",
      groupId: "format",
      multiSelect: true,
      values: [
        { key: "axis", label: i18n.t("reportTranslation:PROP_AXIS") },
        { key: "pane", label: i18n.t("reportTranslation:PROP_PANE") },
        { key: "tooltip", label: i18n.t("reportTranslation:PROP_TOOLTIP") },
        { key: "label", label: i18n.t("reportTranslation:PROP_LABEL") },
        { key: "actions", label: i18n.t("reportTranslation:PROP_ACTIONS") },
        { key: "legend", label: i18n.t("reportTranslation:PROP_LEGEND") },
      ],
    },
    {
      key: "formatDatatype",
      label: i18n.t("reportTranslation:PROP_DATA_TYPE"),
      tooltip: i18n.t("reportTranslation:PROP_DATA_TYPE"),
      value: !isPresent ? "" : formatDatatype ? formatDatatype : format.formatDatatype,
      elementType: "Select",
      groupId: "format",
      disabled: true,
      values: [
        { key: "numeric", label: i18n.t("reportTranslation:PROP_NUMBER") },
        { key: "varchar", label: i18n.t("reportTranslation:PROP_VARCHAR") },
        { key: "date", label: i18n.t("reportTranslation:PROP_DATE") },
        { key: "time", label: i18n.t("reportTranslation:PROP_TIME") },
        { key: "dateTime", label: i18n.t("reportTranslation:PROP_DATETIME") },
      ],
    },
    (fieldId && {
      key: "enableCustomFormatting",
      label: i18n.t("reportTranslation:PROP_ENABLE_CUSTOM_FORMATTING"),
      value: enableCustomFormatting,
      elementType: "Switch",
      groupId: "format",
      tooltip: i18n.t("reportTranslation:PROP_TIP_ENABLE_CUSTOM_FORMATTING"),
    }),
    ...((fieldId && enableCustomFormatting) ? [
      {
        key: "selectedFormat",
        label: i18n.t("reportTranslation:PROP_FORMATS"),
        value: activeField.values.selectedFormat,
        elementType: "Select",
        groupId: "format",
        tooltip: i18n.t("reportTranslation:PROP_TIP_FORMATS"),
        options: formatGroupOptions,
        isGroupType: true,
        allowClear:true
      },
      {
        key: "customFormat",
        label: i18n.t("reportTranslation:PROP_CUSTOM_FORMAT"),
        value: customFormat,
        elementType: "Input",
        groupId: "format",
        tooltip: i18n.t("reportTranslation:PROP_TIP_CUSTOM_FORMAT"),
      }
    ] : []),
    {
      key: "formatColorField",
      label: i18n.t("reportTranslation:PROP_FIELD"),
      value: formatColorField,
      elementType: "Select",
      groupId: "color",
      values: getFields(report, true),
      dropdownTooltipEnabled: true,
      allowClear: formatColorField,
      onClear: onRemoveFormatColorField
    },
    {
      key: "formatColorStyle",
      label: i18n.t("reportTranslation:PROP_FORMAT_STYLE"),
      value: formatColorStyle,
      elementType: "Select",
      groupId: "color",
      values: [
        { key: "gradient", label: i18n.t("reportTranslation:PROP_GRADIENT") },
        { key: "fieldValue", label: i18n.t("reportTranslation:PROP_FIELD_VALUE") },
      ],
    },
    {
      key: "barType",
      label: i18n.t("reportTranslation:PROP_TYPE"),
      value: bar.barType,
      elementType: "Select",
      groupId: "bar",
      values: [
        { key: "stacked", label: i18n.t("reportTranslation:PROP_STACKED"), tooltip: i18n.t("reportTranslation:PROP_TIP_BAR_STACKED") },
        { key: "grouped", label: i18n.t("reportTranslation:PROP_GROUPED"), tooltip: i18n.t("reportTranslation:PROP_TIP_BAR_GROUPED") },
        { key: "percentage", label: i18n.t("reportTranslation:PROP_PERCENTAGE"), tooltip: i18n.t("reportTranslation:PROP_TIP_BAR_PERCENTAGE") },
      ],
      tooltip: i18n.t("reportTranslation:PROP_TIP_BAR_TYPE")
    },
    {
      key: "showRadial",
      label: i18n.t("reportTranslation:PROP_SHOW_PERCENTAGE_IN_LABEL"),
      value: radial?.showRadial,
      elementType: "Switch",
      groupId: "radial",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_PERCENTAGE_IN_LABEL")
    },
    {
      key: "showRadialLabel",
      label: i18n.t("reportTranslation:PROP_ARC_LEGEND"),
      value: radial?.showRadialLabel,
      elementType: "Switch",
      groupId: "radial",
      tooltip: i18n.t("reportTranslation:PROP_TIP_ARC_LEGEND")
    },
    {
      key: "showRadialValue",
      label: i18n.t("reportTranslation:PROP_ARC_VALUE"),
      value: radial?.showRadialValue,
      elementType: "Switch",
      groupId: "radial",
      tooltip: i18n.t("reportTranslation:PROP_TIP_ARC_VALUE")
    },
    {
      key: "chartType",
      label: i18n.t("reportTranslation:PROP_CHART_TYPE"),
      value: radial?.chartType,
      elementType: "Select",
      groupId: "radial",
      tooltip: i18n.t("reportTranslation:PROP_TIP_RADIAL_CHART_TYPE"),
      values: [
        { key: "arc", label: i18n.t("reportTranslation:PROP_ARC_DOUGHNUT") },
        { key: "rose", label: i18n.t("reportTranslation:PROP_ROSE") },
        { key: "radial bar", label: i18n.t("reportTranslation:PROP_RADIAL_BAR") },
      ]
    },
    {
      key: "showDoughnutTitle",
      label: i18n.t("reportTranslation:PROP_SHOW_TITLE"),
      value: showDoughnutTitle,
      elementType: "Switch",
      groupId: "radial",
      tooltip: i18n.t("reportTranslation:PROP_TIP_DOUGHNUT_TITLE"),
      disabled: ['arc'].includes(subVizType)
    },
    {
      key: "legendPosition",
      label: i18n.t("reportTranslation:PROP_POSITION"),
      value: legend.legendPosition,
      elementType: "Select",
      groupId: "legend",
      values: [
        { key: "top", label: i18n.t("reportTranslation:PROP_TOP") },
        { key: "right", label: i18n.t("reportTranslation:PROP_RIGHT") },
        { key: "left", label: i18n.t("reportTranslation:PROP_LEFT") },
        { key: "bottom", label: i18n.t("reportTranslation:PROP_BOTTOM") },
        { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
      ],
      tooltip: i18n.t("reportTranslation:PROP_TIP_LEGEND_POSITION")
    },
    {
      key: "gridLines",
      label: i18n.t("reportTranslation:PROP_GRIDLINES"),
      value: gridLines,
      elementType: "Select",
      groupId: "axisRange",
      multiSelect: true,
      values: [
        { key: "x", label: i18n.t("reportTranslation:PROP_X_AXIS") },
        { key: "y", label: i18n.t("reportTranslation:PROP_Y_AXIS") },
      ],
      tooltip: i18n.t("reportTranslation:PROP_TIP_GRIDLINES")
    },
    {
      key: "showAxisName",
      label: i18n.t("reportTranslation:PROP_SHOW_AXIS_NAME_CHART"),
      value: showAxisName,
      elementType: "Switch",
      groupId: "axisRange",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_AXIS_NAME_CHART")
    },
    {
      key: "showGridChartAxisName",
      label: i18n.t("reportTranslation:PROP_SHOW_AXIS_NAME_GRID"),
      value: showGridChartAxisName,
      elementType: "Switch",
      groupId: "axisRange",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_AXIS_NAME_GRID")
    },
    {
      key: "applyRangeOn",
      label: i18n.t("reportTranslation:PROP_AXIS"),
      value: axisRangeId,
      elementType: "Select",
      groupId: "axisRange",
      values: getFields(report, false, "axisRange"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_AXIS_SELECTION"),
      dropdownTooltipEnabled: true
    },
    {
      key: "synchronize",
      label: i18n.t("reportTranslation:PROP_SYNCHRONIZE"),
      value: synchronize,
      elementType: "Switch",
      groupId: "axisRange",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SYNCHRONIZE_AXIS")
    },
    {
      key: "showTitle",
      label: i18n.t("reportTranslation:PROP_SHOW_TITLE"),
      value: showCardTitle,
      elementType: "Switch",
      groupId: "card",
      tooltip: i18n.t("reportTranslation:PROP_DISPLAY_CARD_TITLE")
    },
    {
      key: "cardTitle",
      label: i18n.t("reportTranslation:PROP_TITLE"),
      value: cardTitle,
      elementType: "Input",
      groupId: "card",
    },
    {
      key: "prefixType",
      label: i18n.t("reportTranslation:PROP_PREFIX_TYPE"),
      value: cardPrefixType,
      elementType: "Select",
      groupId: "card",
      values: [
        { key: "selectIcon", label: i18n.t("reportTranslation:PROP_SELECT") },
        { key: "staticValue", label: i18n.t("reportTranslation:PROP_STATIC_VALUE") },
        { key: "url", label: i18n.t("reportTranslation:PROP_URL") },
        { key: "svg", label: i18n.t("reportTranslation:PROP_SVG") },
      ],
      tooltip: i18n.t("reportTranslation:PROP_TIP_PREFIX_TYPE")
    },
    {
      key: "suffixType",
      label: i18n.t("reportTranslation:PROP_SUFFIX_TYPE"),
      value: cardSuffixType,
      elementType: "Select",
      groupId: "card",
      values: [
        { key: "selectIcon", label: i18n.t("reportTranslation:PROP_SELECT") },
        { key: "staticValue", label: i18n.t("reportTranslation:PROP_STATIC_VALUE") },
        { key: "url", label: i18n.t("reportTranslation:PROP_URL") },
        { key: "svg", label: i18n.t("reportTranslation:PROP_SVG") },
      ],
      tooltip: i18n.t("reportTranslation:PROP_TIP_SUFFIX_TYPE")
    },
    {
      key: "prefix",
      label: i18n.t("reportTranslation:PROP_PREFIX"),
      value: cardPrefix,
      elementType: getCardPrefixElementType(cardPrefixType),
      groupId: "card",
      values: getCardIconValues(showMoreCardIcons),
      showMore: true
    },
    {
      key: "suffix",
      label: i18n.t("reportTranslation:PROP_SUFFIX"),
      value: cardSuffix,
      elementType: getCardPrefixElementType(cardSuffixType),
      groupId: "card",
      values: getCardIconValues(showMoreCardIcons),
      showMore: true
    },
    {
      key: "prefixColor",
      label: i18n.t("reportTranslation:PROP_PREFIX_COLOR"),
      value: cardPrefixColor,
      elementType: "ColorPicker",
      groupId: "card",
    },
    {
      key: "suffixColor",
      label: i18n.t("reportTranslation:PROP_SUFFIX_COLOR"),
      value: cardSuffixColor,
      elementType: "ColorPicker",
      groupId: "card",
    },
    {
      key: "trendPagination",
      label: i18n.t("reportTranslation:PROP_TABLE_RECORDS"),
      placeHolder: "Enter Number",
      value: trendPagination,
      elementType: "InputNumber",
      groupId: "card",
      tooltip: i18n.t("reportTranslation:PROP_TIP_TABLE_RECORDS"),
    },
    {
      key: "rotateLabels",
      label: i18n.t("reportTranslation:PROP_ROTATE_LABELS"),
      value: labels?.rotateLabels,
      elementType: "Switch",
      groupId: "labels",
      tooltip: i18n.t("reportTranslation:PROP_TIP_ROTATE_LABELS")
    },
    {
      key: "labelsColor",
      label: i18n.t("reportTranslation:PROP_COLOR"),
      value: labels?.labelsColor,
      elementType: "ColorPicker",
      groupId: "labels",
      tooltip: i18n.t("reportTranslation:PROP_TIP_LABEL_COLOR"),
      remove: true
    },
    {
      key: "recordsPerPage",
      label: i18n.t("reportTranslation:PROP_PAGINATION_OPTION"),
      value: recordsPerPage,
      elementType: "Input",
      groupId: "table",
      tooltip: i18n.t("reportTranslation:PROP_TIP_PAGINATION_OPTION"),
    },
    {
      key: "horizontalScroll",
      label: i18n.t("reportTranslation:PROP_HORIZONTAL_SCROLL"),
      value: horizontalScroll,
      elementType: "Switch",
      groupId: "table",
      tooltip: i18n.t("reportTranslation:PROP_TIP_HORIZONTAL_SCROLL")
    },
    {
      key: "fetchAllRecords",
      label: i18n.t("reportTranslation:PROP_FETCH_ALL_RECORDS"),
      value: fetchAllRecords,
      elementType: "Switch",
      groupId: "table",
      tooltip: i18n.t("reportTranslation:PROP_TIP_FETCH_ALL_RECORDS")
    },
    {
      key: "disableDefaultOptions",
      label: i18n.t("reportTranslation:PROP_DISABLE_DEFAULT_PAGINATION"),
      value: disableDefaultOptions,
      elementType: "Switch",
      groupId: "table",
      tooltip: i18n.t("reportTranslation:PROP_DISABLE_DEFAULT_PAGINATION")
    },
    // {
    //   key: "mapType",
    //   label: "Map Type",
    //   value: mapType,
    //   elementType: "Select",
    //   groupId: "map",
    //   values: [
    //     { key: 'mapbox', label: 'MapBox' },
    //     { key: 'osm', label: 'Open Street Map' },
    //   ],
    //   tooltip: "Choose a style for the map: Dark, Light, or Normal. Dark and Light change the map's background color, while Normal is the default style."
    // },
    {
      key: "mapStyle",
      label: i18n.t("reportTranslation:PROP_MAP_STYLE"),
      value: mapStyle,
      elementType: "Select",
      groupId: "map",
      values: [
        { key: 'normal', label: i18n.t("reportTranslation:PROP_NORMAL") },
        { key: 'dark', label: i18n.t("reportTranslation:PROP_DARK") },
        { key: 'light', label: i18n.t("reportTranslation:PROP_LIGHT") },
      ],
      tooltip: i18n.t("reportTranslation:PROP_TIP_MAP_STYLE")
    },
    {
      key: "smooth",
      label: i18n.t("reportTranslation:PROP_SMOOTH"),
      value: smooth,
      elementType: "Switch",
      groupId: "line",
      tooltip:
        i18n.t("reportTranslation:PROP_TIP_SMOOTH"),
    },
    {
      key: "longitude",
      label: i18n.t("reportTranslation:PROP_LONGITUDE"),
      value: longitude,
      elementType: "InputNumber",
      groupId: "map",
      tooltip: i18n.t("reportTranslation:PROP_TIP_LONGITUDE"),
      step: "0.000001",
      stringMode: true
    },
    {
      key: "latitude",
      label: i18n.t("reportTranslation:PROP_LATITUDE"),
      value: latitude,
      elementType: "InputNumber",
      groupId: "map",
      tooltip: i18n.t("reportTranslation:PROP_TIP_LATITUDE"),
      step: "0.000001",
      stringMode: true
    },
    {
      key: "zoom",
      label: i18n.t("reportTranslation:PROP_ZOOM"),
      value: mapZoom,
      elementType: "InputNumber",
      groupId: "map",
      tooltip: i18n.t("reportTranslation:PROP_TIP_ZOOM"),
      step: "0.01",
      stringMode: true
    },
    {
      key: "isStatic",
      label: i18n.t("reportTranslation:PROP_STATIC_TARGET"),
      value: isProgressTargetStatic,
      elementType: "Switch",
      groupId: "progress",
      tooltip: i18n.t("reportTranslation:PROP_TIP_STATIC_TARGET"),
    },

    {
      key: "chartType",
      label: i18n.t("reportTranslation:PROP_TYPE"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_PROGRESS_TYPE"),
      elementType: "Select",
      value: progressChartType,
      groupId: "progress",
      values: [
        { key: "ring", label: i18n.t("reportTranslation:PROP_RING") },
        { key: "gauge", label: i18n.t("reportTranslation:PROP_GAUGE") },
        { key: "bullet", label: i18n.t("reportTranslation:PROP_BULLET") },
      ],
    }, {
      key: "target",
      label: i18n.t("reportTranslation:PROP_TARGET"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_TARGET"),
      value: progressTarget,
      elementType: isProgressTargetStatic ? "InputNumber" : "Select",
      groupId: "progress",
      values: getFields(report),
    },
    // {
    //   key: "showTargetAndValue",
    //   label: "Show Target & Value",
    //   value: showTargetAndValue,
    //   elementType: "Switch",
    //   groupId: "progress",
    //   tooltip: "Show target and value fields in ring and gauge chart.",
    // },
    {
      key: "statisticType",
      label: i18n.t("reportTranslation:PROP_STATISTIC_LABEL_TYPE"),
      value: statisticType,
      elementType: "Select",
      groupId: "progress",
      tooltip: i18n.t("reportTranslation:PROP_TIP_STATISTIC_LABEL_TYPE"),
      values: [
        { key: "percentage", label: i18n.t("reportTranslation:PROP_PERCENTAGE") },
        { key: "numeric", label: i18n.t("reportTranslation:PROP_NUMERIC") },
      ],
    },
    {
      key: "radarChartType",
      label: i18n.t("reportTranslation:PROP_CHART_TYPE"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_RADAR_TYPE"),
      value: radarChartType,
      elementType: "Select",
      groupId: "radar",
      values: [
        { key: "area", label: i18n.t("reportTranslation:PROP_AREA_LOWER") },
        { key: "line", label: i18n.t("reportTranslation:PROP_LINE_LOWER") },
      ],
    },
    // {
    //   key: "progressRange",
    //   label: "Gauge Range",
    //   tooltip: "Set Range for Gauge Chart Parts. By default it is 5 , i.e (0-100) will be divided into 5 parts.",
    //   value: progressRange,
    //   elementType: "InputNumber",
    //   groupId: "progress",
    // },
    {
      key: "mapDefaultShape",
      label: i18n.t("reportTranslation:PROP_DEFAULT_SHAPE"),
      value: mapDefaultShape,
      elementType: "Select",
      groupId: "shape",
      values: [
        { key: "circle", label: i18n.t("reportTranslation:PROP_CIRCLE") },
        { key: "square", label: i18n.t("reportTranslation:PROP_SQUARE") },
        { key: "hexagon", label: i18n.t("reportTranslation:PROP_HEXAGON") },
        { key: "triangle", label: i18n.t("reportTranslation:PROP_TRIANGLE") },
        { key: "pentagon", label: i18n.t("reportTranslation:PROP_PENTAGON") },
        { key: "octogon", label: i18n.t("reportTranslation:PROP_OCTAGON") },
        { key: "hexagram", label: i18n.t("reportTranslation:PROP_HEXAGRAM") },
        { key: "rhombus", label: i18n.t("reportTranslation:PROP_RHOMBUS") },
        { key: "vesica", label: i18n.t("reportTranslation:PROP_VESICA") },
        { key: "dot", label: i18n.t("reportTranslation:PROP_DOT") },
      ],
      tooltip: i18n.t("reportTranslation:PROP_TIP_DEFAULT_SHAPE")
    },
    {
      key: "mapShowAllShapes",
      label: i18n.t("reportTranslation:PROP_SHOW_ALL"),
      value: mapShowAllShapes,
      elementType: "Switch",
      groupId: "shape",
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHAPE_SHOW_ALL")
    },
    {
      key: "position",
      label: i18n.t("reportTranslation:PROP_POSITION"),
      value: labels?.position || 'middle',
      elementType: "Select",
      groupId: "labels",
      tooltip: i18n.t("reportTranslation:PROP_TIP_BAR_LABEL_POS"),
      values: [
        { key: "middle", label: i18n.t("reportTranslation:PROP_MIDDLE") },
        { key: "top", label: i18n.t("reportTranslation:PROP_TOP") },
      ],
    },
    {
      key: "offsetX",
      label: i18n.t("reportTranslation:PROP_OFFSET_X"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_OFFSET_X"),
      value: labels?.offsetX,
      elementType: "InputNumber",
      groupId: "labels",
    },
    {
      key: "offsetY",
      label: i18n.t("reportTranslation:PROP_OFFSET_Y"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_OFFSET_Y"),
      value: labels?.offsetY,
      elementType: "InputNumber",
      groupId: "labels",
    },
    {
      key: "fontSize",
      label: i18n.t("reportTranslation:PROP_FONT_SIZE"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_BAR_LABEL_FONT_SIZE"),
      value: labels?.fontSize,
      elementType: "InputNumber",
      groupId: "labels",
    },
    {
      key: "maxBarWidth",
      label: i18n.t("reportTranslation:PROP_MAX_WIDTH"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_BAR_MAX_WIDTH"),
      value: bar?.maxBarWidth,
      elementType: "InputNumber",
      groupId: "bar",
    },
    // { [7739]
    //   key: "autoFit",
    //   label: "Auto Fit",
    //   tooltip: "Set auto fit for bar.",
    //   value: bar?.autoFit,
    //   elementType: "Switch",
    //   groupId: "bar",
    // },
    {
      key: "colorPalette",
      label: i18n.t("reportTranslation:PROP_COLOR_PALETTE"),
      value: chartTheme?.colorPalette || [],
      elementType: "Select",
      multiSelect: true,
      isGroupType: true,
      groupId: "chartTheme",
      tooltip: i18n.t("reportTranslation:PROP_TIP_COLOR_PALETTE"),
      options: getColorSelectOptions({ data: colorPaletteColors, chartColorPalette, onEdit: handleColorPaletteEdit, onDelete: handleColorPaletteDelete, onCopy: handleColorPaletteCopy })
    },
    {
      key: "enableCustomColors",
      label: i18n.t("reportTranslation:PROP_ADD_CUSTOM_PALETTE"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_ADD_CUSTOM_PALETTE"),
      value: enableCustomColors,
      elementType: "Switch",
      groupId: "chartTheme",
    },
    {
      key: "enablePagination",
      label: i18n.t("reportTranslation:PROP_ENABLE_PAGINATION"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_CHART_SLIDER"),
      value: enablePagination,
      elementType: "Switch",
      groupId: "charts",
    },

    // relation chart items
    {
      key: "chartType",
      label: i18n.t("reportTranslation:PROP_TYPE"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_RELATION_TYPE"),
      elementType: "Select",
      value: relationChartType,
      groupId: "relationChart",
      values: [
        { key: "treemap", label: i18n.t("reportTranslation:PROP_TREEMAP") },
        { key: "circlePacking", label: i18n.t("reportTranslation:PROP_CIRCLE_PACKING") },
        { key: "sunburst", label: i18n.t("reportTranslation:PROP_SUNBURST") },
        { key: "sankey", label: i18n.t("reportTranslation:PROP_SANKEY_CHART") },
      ],
    },
    {
      key: "view",
      label: i18n.t("reportTranslation:PROP_VIEW"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_CANVAS_VIEW"),
      value: canvasView,
      elementType: "Select",
      groupId: "canvas",
      values: [
        { key: "standard", label: i18n.t("reportTranslation:PROP_ENTIRE_VIEW") },
        { key: "fitWidth", label: i18n.t("reportTranslation:PROP_FIT_WIDTH") },
        { key: "fitHeight", label: i18n.t("reportTranslation:PROP_FIT_HEIGHT") },
        { key: "entireView", label: i18n.t("reportTranslation:PROP_STANDARD") },
      ],
    },
    {
      key: "align",
      label: i18n.t("reportTranslation:PROP_ALIGN"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_CANVAS_ALIGN"),
      value: canvasAlign,
      elementType: "Select",
      groupId: "canvas",
      values: [
        { key: "left", label: i18n.t("reportTranslation:PROP_LEFT") },
        { key: "center", label: i18n.t("reportTranslation:PROP_CENTER") },
        { key: "right", label: i18n.t("reportTranslation:PROP_RIGHT") },
        { key: "top", label: i18n.t("reportTranslation:PROP_TOP") },
        { key: "bottom", label: i18n.t("reportTranslation:PROP_BOTTOM") },
        { key: "topLeft", label: i18n.t("reportTranslation:PROP_TOP_LEFT") },
        { key: "topRight", label: i18n.t("reportTranslation:PROP_TOP_RIGHT") },
        { key: "bottomLeft", label: i18n.t("reportTranslation:PROP_BOTTOM_LEFT") },
        { key: "bottomRight", label: i18n.t("reportTranslation:PROP_BOTTOM_RIGHT") },
      ],
    },
    {
      key: "cardView",
      label: i18n.t("reportTranslation:PROP_CARD_VIEW"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_CARD_VIEW"),
      value: cardView,
      elementType: "Select",
      groupId: "card",
      values: [
        { key: "entireView", label: i18n.t("reportTranslation:PROP_ENTIRE_VIEW") },
        { key: "fitWidth", label: i18n.t("reportTranslation:PROP_FIT_WIDTH") },
        { key: "fitHeight", label: i18n.t("reportTranslation:PROP_FIT_HEIGHT") },
        { key: "standard", label: i18n.t("reportTranslation:PROP_STANDARD") },
      ],
    },
    {
      key: "isTrend",
      label: i18n.t("reportTranslation:PROP_TREND"),
      value: isTrend,
      elementType: "Switch",
      groupId: "card",
      tooltip: i18n.t("reportTranslation:PROP_TIP_CARD_TREND")
    },
    {
      key: "showTooltip",
      label: i18n.t("reportTranslation:PROP_SHOW_TOOLTIPS"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_TOOLTIPS"),
      value: showTooltip,
      elementType: "Switch",
      groupId: "tooltip",
    },
    {
      key: "enableTemplate",
      label: i18n.t("reportTranslation:PROP_ENABLE_TOOLTIP_TEMPLATE"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_ENABLE_TOOLTIP_TEMPLATE"),
      value: enableTemplate,
      elementType: "Switch",
      groupId: "tooltip",
      disabled: !showTooltip
    },
    {
      key: "tooltipOpenTemplate",
      label: i18n.t("reportTranslation:PROP_TOOLTIP_TEMPLATE"),
      title: i18n.t("reportTranslation:PROP_OPEN_TEMPLATE"),
      icon: true,
      value: '',
      onClick: onOpenTooltipTemplateDrawer,
      elementType: "Button",
      groupId: "tooltip",
      tooltip: i18n.t("reportTranslation:PROP_TIP_OPEN_TEMPLATE"),
      disabled: !showTooltip || !enableTemplate
    },
    ...crosstabItems,
    ...filterItems
  ];

  const backgroundColorItem = {
    key: "backgroundColor",
    label: i18n.t("reportTranslation:PROP_BACKGROUND"),
    value: formatColor.backgroundColor,
    elementType: "Switch",
    groupId: "color",
    tooltip: i18n.t("reportTranslation:PROP_TIP_COLOR_BACKGROUND")
  }

  const customColorPaletteItems = [
    {
      key: "paletteName",
      label: i18n.t("reportTranslation:PROP_NAME"),
      value: customColorPaletteName || '',
      elementType: "Input",
      groupId: "chartTheme",
      tooltip: i18n.t("reportTranslation:PROP_TIP_PALETTE_NAME"),
    },
    {
      key: "customColors",
      label: `Colors (${customColors?.length || 0})`,
      value: customColors || [],
      elementType: "MultipleColorPicker",
      groupId: "chartTheme",
      tooltip: i18n.t("reportTranslation:PROP_TIP_PALETTE_COLORS"),
      selectedColor: selectedMColor,
      handleColorChange: (color) => setSelectedMColor(color)
    },
    {
      key: "paletteButton",
      label: "",
      title: i18n.t("reportTranslation:PROP_ADD"),
      icon: <PlusOutlined />,
      value: '',
      onClick: onCustomColorPaletteAdd,
      elementType: "Button",
      groupId: "chartTheme",
      tooltip: i18n.t("reportTranslation:PROP_TIP_ADD_COLOR_THEME"),
    },
  ]

  const gradientColorFields = [
    backgroundColorItem,
    {
      key: "minimum",
      label: i18n.t("reportTranslation:PROP_MINIMUM"),
      value: formatMinColor,
      elementType: "ColorPicker",
      groupId: "color",
      tooltip: i18n.t("reportTranslation:PROP_TIP_GRADIENT_MIN"),
    },
    {
      key: "maximum",
      label: i18n.t("reportTranslation:PROP_MAXIMUM"),
      value: formatMaxColor,
      elementType: "ColorPicker",
      groupId: "color",
      tooltip: i18n.t("reportTranslation:PROP_TIP_GRADIENT_MAX"),
    },
    {
      key: "enableReverse",
      label: i18n.t("reportTranslation:PROP_REVERSE"),
      value: formatColorEnableReverse,
      elementType: "Switch",
      groupId: "color",
      tooltip: i18n.t("reportTranslation:PROP_TIP_GRADIENT_REVERSE"),
    },
    ...(["numeric"].includes(formatColorFieldType) ? [
      {
        key: "enableSteps",
        label: i18n.t("reportTranslation:PROP_ENABLE_STEPS"),
        value: formatColorEnableSteps,
        elementType: "Switch",
        groupId: "color",
        tooltip: i18n.t("reportTranslation:PROP_TIP_ENABLE_STEPS"),
      },
      ...(formatColorEnableSteps ? [
        {
          key: "steps",
          label: i18n.t("reportTranslation:PROP_STEPS"),
          value: formatColorSteps || data.length,
          elementType: "InputNumber",
          groupId: "color",
          tooltip: i18n.t("reportTranslation:PROP_TIP_STEPS"),
          minInput: 2,
        },
        {
          key: "enableAdvanceSteps",
          label: i18n.t("reportTranslation:PROP_ADVANCE_STEP_OPTIONS"),
          value: enableAdvanceSteps,
          elementType: "Switch",
          groupId: "color",
          tooltip: i18n.t("reportTranslation:PROP_TIP_ADVANCE_STEP_OPTIONS"),
        },
        ...(enableAdvanceSteps ? [
          {
            key: "minValue",
            label: i18n.t("reportTranslation:PROP_START"),
            value: formatColorMinValue || 0,
            elementType: "InputNumber",
            groupId: "color",
            tooltip: i18n.t("reportTranslation:PROP_TIP_STEP_START"),
          },
          {
            key: "maxValue",
            label: i18n.t("reportTranslation:PROP_END"),
            value: formatColorMaxValue || 0,
            elementType: "InputNumber",
            groupId: "color",
            tooltip: i18n.t("reportTranslation:PROP_TIP_STEP_END"),
          },
          {
            key: "centerValue",
            label: i18n.t("reportTranslation:PROP_CENTER"),
            value: formatColorCenterValue || 0,
            elementType: "InputNumber",
            groupId: "color",
            tooltip: i18n.t("reportTranslation:PROP_TIP_STEP_CENTER"),
          },
        ] : [])
      ] : [])
    ]
      : [])
  ];

  const valueColorFields = [
    backgroundColorItem,
    {
      key: "defaultColor",
      label: i18n.t("reportTranslation:PROP_DEFAULT"),
      value: formatColor.defaultColor,
      elementType: "ColorPicker",
      groupId: "color",
    },
    {
      key: "showAll",
      label: i18n.t("reportTranslation:PROP_SHOW_ALL_LOWER"),
      value: showAllColorFields,
      elementType: "Switch",
      groupId: "color",
    },
  ];

  if (showDoughnutTitle) {
    let doughnutItems = [
      {
        key: "doughnutTitle",
        label: i18n.t("reportTranslation:PROP_TITLE"),
        value: doughnutTitle,
        elementType: "Input",
        groupId: "radial",
      },
      {
        key: "doughnutPrefixType",
        label: i18n.t("reportTranslation:PROP_PREFIX_TYPE"),
        value: doughnutPrefixType,
        elementType: "Select",
        groupId: "radial",
        values: [
          { key: "selectIcon", label: i18n.t("reportTranslation:PROP_SELECT") },
          { key: "staticValue", label: i18n.t("reportTranslation:PROP_STATIC_VALUE") },
          { key: "url", label: i18n.t("reportTranslation:PROP_URL") },
          { key: "svg", label: i18n.t("reportTranslation:PROP_SVG") },
        ],
      },
      {
        key: "doughnutSuffixType",
        label: i18n.t("reportTranslation:PROP_SUFFIX_TYPE"),
        value: doughnutSuffixType,
        elementType: "Select",
        groupId: "radial",
        values: [
          { key: "selectIcon", label: i18n.t("reportTranslation:PROP_SELECT") },
          { key: "staticValue", label: i18n.t("reportTranslation:PROP_STATIC_VALUE") },
          { key: "url", label: i18n.t("reportTranslation:PROP_URL") },
          { key: "svg", label: i18n.t("reportTranslation:PROP_SVG") },
        ],
      },
      {
        key: "doughnutPrefix",
        label: i18n.t("reportTranslation:PROP_PREFIX"),
        value: doughnutPrefix,
        elementType: getCardPrefixElementType(doughnutPrefixType),
        groupId: "radial",
        values: getCardIconValues(true),
      },
      {
        key: "doughnutSuffix",
        label: i18n.t("reportTranslation:PROP_SUFFIX"),
        value: doughnutSuffix,
        elementType: getCardPrefixElementType(doughnutSuffixType),
        groupId: "radial",
        values: getCardIconValues(true),
      },
    ]
    items.push(...doughnutItems)
  }

  if (activeAxisRangeField?.data && isPresent) {
    axisItems = [
      {
        key: "hide",
        label: i18n.t("reportTranslation:PROP_HIDE"),
        value: activeAxisRangeField.data.hide,
        elementType: "Switch",
        groupId: "axisRange",
        tooltip: i18n.t("reportTranslation:PROP_TIP_AXIS_HIDE")
      },
      {
        key: "rotate",
        label: i18n.t("reportTranslation:PROP_ROTATE"),
        value: activeAxisRangeField.data.rotate,
        elementType: "InputNumber",
        groupId: "axisRange",
        tooltip: i18n.t("reportTranslation:PROP_TIP_AXIS_ROTATE")
      },
      {
        key: "fontColor",
        label: i18n.t("reportTranslation:PROP_TICK_COLOR"),
        value: activeAxisRangeField.data.fontColor,
        elementType: "ColorPicker",
        groupId: "axisRange",
        tooltip: i18n.t("reportTranslation:PROP_TIP_TICK_COLOR"),
        remove: true
      },
      {
        key: "fontSize",
        label: i18n.t("reportTranslation:PROP_TICK_SIZE"),
        value: activeAxisRangeField.data.fontSize,
        elementType: "InputNumber",
        groupId: "axisRange",
        tooltip: i18n.t("reportTranslation:PROP_TIP_TICK_SIZE")
      }
    ]
    const axisRangeItems = [
      {
        key: "minRange",
        label: getRangeLabel(axisRangeDataType, 1),
        value: activeAxisRangeField.data.minRange,
        elementType: getRangeElementType(axisRangeDataType),
        showTime: axisRangeDataType === "dateTime" ? true : false,
        tooltip: getRangeTooltipInfo(axisRangeDataType, 1),
        groupId: "axisRange",
      },
      {
        key: "maxRange",
        label: getRangeLabel(axisRangeDataType, 2),
        value: activeAxisRangeField.data.maxRange,
        elementType: getRangeElementType(axisRangeDataType),
        showTime: axisRangeDataType === "dateTime" ? true : false,
        tooltip: getRangeTooltipInfo(axisRangeDataType, 2),
        groupId: "axisRange",
      },
    ]
    if (["numeric", "date", "dateTime", "time"].includes(axisRangeDataType)) {
      axisItems = [...axisRangeItems, ...axisItems]
    }
  }

  if (activeField?.values && isPresent && !enableCustomFormatting) {
    numericItems = [
      {
        key: "thousandSperator",
        label: i18n.t("reportTranslation:PROP_THOUSAND_SEPARATOR"),
        value: activeField.values.thousandSperator,
        elementType: "Switch",
        groupId: "format",
      },
      {
        key: "decimalPlace",
        label: i18n.t("reportTranslation:PROP_DECIMAL_PLACE"),
        placeHolder: "Enter Number",
        value: activeField.values.decimalPlace,
        elementType: "InputNumber",
        groupId: "format",
      },
      {
        key: "prefix",
        label: i18n.t("reportTranslation:PROP_PREFIX"),
        placeHolder: "Enter prefix",
        value: activeField.values.prefix,
        elementType: "Input",
        groupId: "format",
      },
      {
        key: "suffix",
        label: i18n.t("reportTranslation:PROP_SUFFIX"),
        placeHolder: "Enter suffix",
        value: activeField?.values?.suffix ? activeField.values.suffix === "%" && !isPercentageEnabled ? "" : activeField.values.suffix : isPercentageEnabled ? "%" : "",
        elementType: "Input",
        groupId: "format",
      },
      {
        key: "spaceBeforeDisplayUnits",
        label: i18n.t("reportTranslation:PROP_SPACE_BEFORE_UNITS"),
        value: spaceBeforeDisplayUnits,
        elementType: "Switch",
        groupId: "format",
        tooltip: i18n.t("reportTranslation:PROP_TIP_SPACE_BEFORE_UNITS")
      },
      {
        key: "displayUnits",
        label: i18n.t("reportTranslation:PROP_DISPLAY_UNITS"),
        value: activeField.values.displayUnits,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "auto", label: i18n.t("reportTranslation:PROP_AUTO") },
          { key: "k", label: i18n.t("reportTranslation:PROP_THOUSANDS") },
          { key: "m", label: i18n.t("reportTranslation:PROP_MILLIONS") },
          { key: "b", label: i18n.t("reportTranslation:PROP_BILLIONS") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "percentage",
        label: i18n.t("reportTranslation:PROP_PERCENTAGE"),
        value: isPercentageEnabled,
        elementType: "Switch",
        groupId: "format",
        tooltip: i18n.t("reportTranslation:PROP_TIP_PERCENTAGE_FORMAT")
      },
      // {
      //   key: "numberCustom",
      //   label: "Custom",
      //   value: activeField.values.numberCustom,
      //   elementType: "Select",
      //   groupId: "format",
      //   values: [],
      // },
    ];

    dateItems = [
      {
        key: "day",
        label: i18n.t("reportTranslation:PROP_DAY"),
        value: activeField.values.day,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "dayNumber", label: i18n.t("reportTranslation:PROP_NUMBER") },
          { key: "dayNumWithZero", label: i18n.t("reportTranslation:PROP_NUM_STARTS_ZERO") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "week",
        label: i18n.t("reportTranslation:PROP_WEEK"),
        value: activeField.values.week,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "weekNumber", label: i18n.t("reportTranslation:PROP_NUMBER") },
          { key: "weekAbbrevation", label: i18n.t("reportTranslation:PROP_ABBREVIATION") },
          { key: "weekFull", label: i18n.t("reportTranslation:PROP_FULL") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "month",
        label: i18n.t("reportTranslation:PROP_MONTH"),
        value: activeField.values.month,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "monthNum", label: i18n.t("reportTranslation:PROP_NUMBER") },
          { key: "monthNumWithZero", label: i18n.t("reportTranslation:PROP_NUM_STARTS_ZERO") },
          { key: "monthAbbrevation", label: i18n.t("reportTranslation:PROP_ABBREVIATION") },
          { key: "monthFull", label: i18n.t("reportTranslation:PROP_FULL") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "quarter",
        label: i18n.t("reportTranslation:PROP_QUARTER"),
        value: activeField.values.quarter,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "quaterNumber", label: i18n.t("reportTranslation:PROP_NUMBER") },
          { key: "quaterAbbrevation", label: i18n.t("reportTranslation:PROP_ABBREVIATION") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "year",
        label: i18n.t("reportTranslation:PROP_YEAR"),
        value: activeField.values.year,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "4digit", label: i18n.t("reportTranslation:PROP_4_DIGIT") },
          { key: "2digit", label: i18n.t("reportTranslation:PROP_2_DIGIT") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "dateSeperator",
        label: i18n.t("reportTranslation:PROP_DATE_SEPARATOR"),
        value: activeField.values.dateSeperator,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "-", label: "-" },
          { key: ",", label: "," },
          { key: "/", label: "/" },
          { key: ".", label: "." },
        ],
      },
      // {
      //   key: "dateCustom",
      //   label: "Custom",
      //   value: activeField.values.dateCustom,
      //   elementType: "Select",
      //   groupId: "format",
      //   values: [],
      // },
    ];

    timeItems = [
      {
        key: "hour",
        label: i18n.t("reportTranslation:PROP_HOUR"),
        value: activeField.values.hour,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "12hr", label: i18n.t("reportTranslation:PROP_12_HR") },
          { key: "24hr", label: i18n.t("reportTranslation:PROP_24_HR") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "minute",
        label: i18n.t("reportTranslation:PROP_MINUTE"),
        value: activeField.values.minute,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "mintuesNumber", label: i18n.t("reportTranslation:PROP_NUMBER") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "second",
        label: i18n.t("reportTranslation:PROP_SECOND"),
        value: activeField.values.second,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "secondsNumber", label: i18n.t("reportTranslation:PROP_NUMBER") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "milliSecond",
        label: i18n.t("reportTranslation:PROP_MILLISECOND"),
        value: activeField.values.milliSecond,
        elementType: "Select",
        groupId: "format",
        values: [
          { key: "milliSecondsNumber", label: i18n.t("reportTranslation:PROP_NUMBER") },
          { key: "none", label: i18n.t("reportTranslation:PROP_NONE") },
        ],
      },
      {
        key: "timeSeperator",
        label: i18n.t("reportTranslation:PROP_TIME_SEPARATOR"),
        value: activeField.values.timeSeperator,
        elementType: "Select",
        groupId: "format",
        values: [{ key: ":", label: ":" }],
      },
    ];

    autoFormattingProperty.push({
      key: "autoFormatting",
      label: i18n.t("reportTranslation:PROP_AUTO_FORMATTING"),
      value: activeField?.values?.autoFormatting ?? isCreateMode,
      elementType: "Switch",
      groupId: "format",
      tooltip: i18n.t("reportTranslation:PROP_TIP_AUTO_FORMATTING"),
    })
  }

  if (reportFields?.length && fetchAllRecords) {
    let newTableField = {
      key: 'showHiddenFields',
      label: i18n.t("reportTranslation:PROP_SHOW_HIDDEN_FIELDS"),
      tooltip: i18n.t("reportTranslation:PROP_TIP_SHOW_HIDDEN_FIELDS"),
      value: table.showHiddenFields,
      elementType: 'Switch',
      groupId: "table",
    }

    tableFields = reportFields.map(({ name, type }) => {
      let tempProps = {
        key: name,
        label: name,
        tooltip: `${name} : Choose an action to add to this column`,
        value: table[name] || [],
        elementType: "Select",
        groupId: "table",
        multiSelect: true,
        values: [
          { key: "sort", label: i18n.t("reportTranslation:PROP_SORT") },
          { key: "search", label: i18n.t("reportTranslation:PROP_SEARCH") },
          { key: "filter", label: i18n.t("reportTranslation:PROP_FILTER") },
          { key: "hide", label: i18n.t("reportTranslation:PROP_HIDE") },
        ],
      }
      if (type !== "discrete") {
        tempProps.values.push({ key: "total", label: i18n.t("reportTranslation:PROP_TOTAL") });
      }
      return tempProps;
    })
    tableFields = [newTableField, ...tableFields];
  }

  if (shape?.fields?.length && mapShowAllShapes) {
    let { id } = shape.fields[0];
    let field = rFields.find(tempField => tempField.id === id);
    let shapeField = getFieldDisplayName(field);
    if (shapeField) {
      let dataWithField = getFieldData(data, shapeField);
      dataWithField = [...new Set(dataWithField)];
      if (dataWithField?.length) {
        shapeFields = dataWithField.map((tempF) => {
          let tempProps = {
            key: tempF,
            label: tempF,
            tooltip: `${tempF} : Add URL of custom icon for this record`,
            value: shapeP[tempF] || '',
            elementType: "Input",
            groupId: "shape",
          }
          return tempProps;
        })
      }
    }
  }

  // if (['sankey'].includes(relationChartType)) {
  //   sankeyChartFields = [
  //     {
  //       key: "sourceField",
  //       label: "Source Field",
  //       tooltip: "Select Source Field for relation chart.",
  //       elementType: "Select",
  //       value: relationChart?.sourceField,
  //       groupId: "relationChart",
  //       values: getFields(report, true, "relationChart"),
  //     },
  //     {
  //       key: "targetField",
  //       label: "Target Field",
  //       tooltip: "Select Target Field for relation chart.",
  //       elementType: "Select",
  //       value: relationChart?.targetField,
  //       groupId: "relationChart",
  //       values: getFields(report, true, "relationChart"),
  //     },
  //     {
  //       key: "weightField",
  //       label: "Weight Field",
  //       tooltip: "Select Weight Field for relation chart.",
  //       elementType: "Select",
  //       value: relationChart?.weightField,
  //       groupId: "relationChart",
  //       values: getFields(report, false, "relationChart"),
  //     },
  //   ]
  // }
  let visualizationWidth = {
    key: "width",
    label: i18n.t("reportTranslation:PROP_WIDTH"),
    value: canvasWidth,
    elementType: "InputNumber",
    groupId: "canvas",
    tooltip: i18n.t("reportTranslation:PROP_TIP_CANVAS_WIDTH")
  }

  let visualizationHeight = {
    key: "height",
    label: i18n.t("reportTranslation:PROP_HEIGHT"),
    value: canvasHeight,
    elementType: "InputNumber",
    groupId: "canvas",
    tooltip: i18n.t("reportTranslation:PROP_TIP_CANVAS_HEIGHT")
  }

  let cardVizWidth = {
    key: "cardWidth",
    label: i18n.t("reportTranslation:PROP_WIDTH"),
    value: cardWidth,
    elementType: "InputNumber",
    groupId: "card",
    tooltip: i18n.t("reportTranslation:PROP_TIP_CANVAS_WIDTH")
  }

  let cardVizHeight = {
    key: "cardHeight",
    label: i18n.t("reportTranslation:PROP_HEIGHT"),
    value: cardHeight,
    elementType: "InputNumber",
    groupId: "card",
    tooltip: i18n.t("reportTranslation:PROP_TIP_CANVAS_HEIGHT")
  }

  if (canvasView) {
    switch (canvasView) {
      case 'fitWidth':
        canvasFields.push(visualizationHeight)
        break;
      case 'fitHeight':
        canvasFields.push(visualizationWidth)
        break;
      case 'entireView':
        canvasFields.push(visualizationWidth, visualizationHeight)
        break;
      default:
        break;
    }
  }

  if (cardView) {
    switch (cardView) {
      case 'fitWidth':
        canvasFields.push(cardVizHeight)
        break;
      case 'fitHeight':
        canvasFields.push(cardVizWidth)
        break;
      case 'standard':
        canvasFields.push(cardVizWidth, cardVizHeight)
        break;
      default:
        break;
    }
  }

  let finalItems = [...items, ...autoFormattingProperty, ...canvasFields]

  if (enablePagination) {
    finalItems = [
      ...finalItems,
      {
        key: "starts",
        label: i18n.t("reportTranslation:PROP_START"),
        tooltip: i18n.t("reportTranslation:PROP_TIP_SLIDER_START"),
        value: charts?.starts,
        elementType: "InputNumber",
        groupId: "charts",
        minInput: 0,
        maxInput: 100
      },
      {
        key: "ends",
        label: i18n.t("reportTranslation:PROP_END"),
        tooltip: i18n.t("reportTranslation:PROP_TIP_SLIDER_END"),
        value: charts?.ends,
        elementType: "InputNumber",
        groupId: "charts",
        minInput: 0,
        maxInput: 100
      },
    ]
  }

  if (isTrend) {
    finalItems = [
      ...finalItems,
      // {
      //   key: "group",
      //   label: "Group",
      //   value: card?.group,
      //   elementType: "Select",
      //   groupId: "card",
      //   multiSelect: true,
      //   values: [
      //     { key: 'autoAggregate', label: 'Auto Aggregate' },
      //     { key: 'sum', label: 'Sum' },
      //     { key: 'min', label: 'Min' },
      //     { key: 'max', label: 'Max' },
      //     { key: 'distinct', label: 'Distinct' },
      //     { key: 'count', label: 'Count' },
      //     { key: 'average', label: 'Average' },
      //   ],
      // },
      {
        key: "displayTrend",
        label: i18n.t("reportTranslation:PROP_DISPLAY"),
        value: displayTrend,
        elementType: "Select",
        groupId: "card",
        multiSelect: true,
        values: [
          { key: 'trend', label: i18n.t("reportTranslation:PROP_TREND") },
          { key: 'value', label: i18n.t("reportTranslation:PROP_VALUE") },
        ],
        tooltip: i18n.t("reportTranslation:PROP_TIP_TREND_DISPLAY")
      },
      {
        key: "trendPrefix",
        label: i18n.t("reportTranslation:PROP_TREND_PREFIX"),
        placeHolder: "Enter trend prefix",
        value: trendPrefix,
        elementType: "Input",
        groupId: "card",
        tooltip: i18n.t("reportTranslation:PROP_TIP_TREND_PREFIX")
      },
      {
        key: "trendPrefixPosition",
        label: i18n.t("reportTranslation:PROP_POSITION"),
        value: trendPrefixPosition,
        elementType: "Select",
        groupId: "card",
        tooltip: i18n.t("reportTranslation:PROP_TIP_TREND_PREFIX_POS"),
        values: [
          { key: 'start', label: i18n.t("reportTranslation:PROP_START") },
          { key: 'center', label: i18n.t("reportTranslation:PROP_CENTER") },
          { key: 'end', label: i18n.t("reportTranslation:PROP_END") },
        ],
      }
    ]
  }

  if (enableCustomColors) {
    finalItems = [...finalItems, ...customColorPaletteItems]
  }

  if (formatDatatype === "numeric") {
    finalItems = [...finalItems, ...numericItems];
  }
  if (formatDatatype === "date") {
    finalItems = [...finalItems, ...dateItems];
  }
  if (formatDatatype === "time") {
    finalItems = [...finalItems, ...timeItems];
  }
  if (formatDatatype === "dateTime") {
    finalItems = [...finalItems, ...dateItems, ...timeItems];
  }
  if (formatColorStyle === "gradient") {
    finalItems = [...finalItems, ...gradientColorFields];
  }
  if (formatColorStyle === "fieldValue") {
    finalItems = [...finalItems, ...valueColorFields];
    if (showAllColorFields) {
      finalItems = [
        ...finalItems,
        ...getColorDataFields(data, formatColor, report, showAllColorFields, formatColorField),
      ];
    }
  }


  if (progressChartType === "gauge") {
    finalItems = [...finalItems, ...getProgressRangeColorsItems(progressRange, progressRangeColors),]
  }

  if (axisRangeId) {
    finalItems = [...finalItems, ...axisItems];
  }

  if (tableFields?.length) {
    finalItems = [...finalItems, ...tableFields]
  }

  if (shapeFields?.length) {
    finalItems = [...finalItems, ...shapeFields]
  }

  // if (sankeyChartFields?.length) {
  //   finalItems = [...finalItems, ...sankeyChartFields]
  // }

  return finalItems;
};

export const getInfoItems = () => {
  let infoItems = [{
    key: "crosstab",
    infos: ["The front end will perform the calculation. It will compute the total and subtotal values."],
  },];
  return infoItems
};

export const getCustomFieldDataType = (metadata = [], field = {}) => {
  if (metadata && Array.isArray(metadata)) {
    let tempMetadata = [...metadata]
    const fieldName = getFieldDisplayName(field)
    for (const obj of tempMetadata) {
      for (const key in obj) {
        if (obj[key].name === fieldName) {
          return obj[key].type;
        }
      }
    }
  } else {
    if (field && !isEmpty(field)) {
      if (field?.custom && field?.floatingType === "continous") {
        return "numeric"
      }
      if (field?.custom && field?.floatingType === "discrete") {
        return "text"
      }
    }
  }
  return "";
}

export const rgbaToHex = (rgba) => {
  const regex = /rgba?\((\d+),\s*(\d+),\s*(\d+),?\s*([\d\.]+)?\)/;
  const result = rgba.replace(/\s/g, '').match(regex);

  if (!result) {
    return rgba;
  }

  const r = parseInt(result[1], 10);
  const g = parseInt(result[2], 10);
  const b = parseInt(result[3], 10);

  const toHex = (value) => value.toString(16).padStart(2, '0');

  const hexR = toHex(r);
  const hexG = toHex(g);
  const hexB = toHex(b);

  return `#${hexR}${hexG}${hexB}`;
}


export const getAppliedUpdatedProperties = (data = {}) => {
  let initialReport = getIntialReportState({ active: true });
  const {
    itemsData,
    fields,
    fieldId,
    showAllColorFields,
    showAllFormatFields,
    formatColorField,
    formatColorStyle,
    reportData,
    axisRangeId,
    axisRangeDataType,
    axisRangeFields,
    synchronize,
    report,
    isTemplateEdited,
    tooltipTemplate
  } = data

  let title = getUpdatedProperties(itemsData, 'title');
  let subTitle = getUpdatedProperties(itemsData, 'subTitle');
  let format = getFormatFields(itemsData, 'format', fields, fieldId, showAllFormatFields);
  let card = getUpdatedCardProperties(itemsData, 'card');
  let axisRange = getUpdatedRangeProperties(reportData, itemsData, 'axisRange', axisRangeFields, axisRangeId, axisRangeDataType, synchronize, report?.reportData?.metadata);
  let cache = getUpdatedProperties(itemsData, 'cache', initialReport);
  let formatColor = getUpdatedColorProperties(
    itemsData,
    'color',
    showAllColorFields,
    formatColorField,
    formatColorStyle,
    report
  )
  let bar = getUpdatedProperties(itemsData, 'bar');
  let radial = getUpdatedProperties(itemsData, 'radial');
  let legend = getUpdatedProperties(itemsData, 'legend');
  let labels = getUpdatedProperties(itemsData, 'labels');
  let crosstab = getUpdatedProperties(itemsData, 'crosstab');
  let table = getUpdatedProperties(itemsData, 'table');
  let map = getUpdatedProperties(itemsData, 'map');
  let line = getUpdatedProperties(itemsData, "line");
  let progress = getUpdatedProperties(itemsData, "progress");
  let radar = getUpdatedProperties(itemsData, "radar");
  let shape = getUpdatedProperties(itemsData, "shape");
  let chartTheme = getUpdatedProperties(itemsData, "chartTheme");
  let charts = getUpdatedProperties(itemsData, "charts");
  let treemap = getUpdatedProperties(itemsData, "treemap");
  let relationChart = getUpdatedProperties(itemsData, "relationChart");
  let canvas = getUpdatedProperties(itemsData, "canvas")
  let filter = getUpdatedProperties(itemsData, "filter")
  let tooltip = getUpdatedProperties(itemsData, "tooltip")
  tooltip = { ...cloneDeep(tooltip), isTemplateEdited, tooltipTemplate }

  return {
    title,
    subTitle,
    format,
    card,
    axisRange,
    cache,
    formatColor,
    bar,
    radial,
    legend,
    labels,
    crosstab,
    table,
    map,
    line,
    progress,
    radar,
    shape,
    chartTheme,
    charts,
    treemap,
    relationChart,
    canvas,
    filter,
    tooltip
  }
}

export const getTooltipForSelectComp = ({
  data, showEditButton = false,
  handleClick = () => { },
  handleDelete = () => { },
  handleCopy = () => { }
}) => {

  let parentStyles = {
    display: 'flex',
    maxWidth: '600px',
    flexWrap: 'wrap'
  }

  let childStyles = {
    width: '16px',
    height: '16px',
    margin: '2px',
    borderRadius: '50%',
  }

  const content = (
    <div>
      <Tooltip zIndex={6000} title={i18n.t("common:EDIT")}> <Button size="small" type="default" onClick={handleClick} style={{ border: "unset" }} icon={<EditOutlined />} /></Tooltip>
      <Tooltip zIndex={6000} title={i18n.t("common:DELETE")}> <Button size="small" type="default" onClick={handleDelete} style={{ border: "unset" }} icon={<DeleteOutlined />} /></Tooltip>
      <Tooltip zIndex={6000} title={i18n.t("reportTranslation:COPY_TO_ALL_OPEN_REPORTS")}> <Button size="small" type="default" onClick={handleCopy} style={{ border: "unset" }} icon={<CopyOutlined />} /></Tooltip>
    </div>
  );

  return (
    <div style={parentStyles} onClick={(e) => e.stopPropagation()}>
      {data?.map((item) => {
        return (
          <div style={{ ...childStyles, background: item, userSelect: 'none' }} />
        )
      })}
      {showEditButton && <Popover placement="bottom" content={content} zIndex={5000}>
        <Tooltip title={i18n.t("common:ACTIONS")}><Button size="small" type="default" style={{ border: "unset" }} icon={<MoreOutlined />} /></Tooltip>
      </Popover>}


    </div>
  )
}

export const checkIfColorPaletteHasItem = (item, data) => {
  if (!data || !typeof data === 'object' || !item) return false
  return data?.['Custom Colors'] ? Object.keys(data['Custom Colors']).includes(item) || false : false;
}


export const getColorSelectOptions = ({ data = {}, chartColorPalette = {}, onEdit = () => { }, onDelete = () => { }, onCopy = () => { } }) => {
  return Object.keys(data)?.map((key) => {
    let colors = data[key]
    if (isEmpty(colors)) return null;
    return {
      label: key,
      options: Object.keys(colors).map((item) => {
        let tooltipTitle = getTooltipForSelectComp({
          data: colors[item],
          showEditButton: checkIfColorPaletteHasItem(item, chartColorPalette) || false,
          handleClick: () => onEdit(item),
          handleDelete: () => onDelete(item),
          handleCopy: () => onCopy(item)
        })
        return {
          key: item, value: item, label: <Tooltip title={tooltipTitle} color="#fff" placement="left">{toCapitalize(item)}</Tooltip>,
        }
      }),
    }
  }).filter(Boolean);
}

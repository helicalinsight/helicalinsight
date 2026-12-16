import { BAND_LABELS, BAND_ORDER } from "./constants";

const GROUP_BAND_PATTERN = /^group_(.+)_(header|footer)$/;

export const getBandNameForNode = (node = {}) => {
  const repeat = node.repeat || "na";
  if (repeat === "rt") return node.rt === "footer" ? "summary" : "title";
  if (repeat === "pg") {
    return node.pg === "footer" ? "pageFooter" : "pageHeader";
  }
  if (repeat === "cl") {
    return node.cl === "footer" ? "columnFooter" : "columnHeader";
  }
  if (repeat === "rd") return "detail";
  if (repeat === "lpf") return "lastPageFooter";
  if (repeat === "nd") return "noData";
  if (repeat === "na") return "floating";
  if (repeat.startsWith("gp")) {
    const groupId = repeat.slice(2);
    return node.gp === "footer"
      ? `group_${groupId}_footer`
      : `group_${groupId}_header`;
  }
  return repeat;
};

export const getRepeatForBand = (bandName = "", groupRef) => {
  if (bandName === "title" || bandName === "header") {
    return { repeat: "rt", rt: "header" };
  }
  if (bandName === "summary" || bandName === "footer") {
    return { repeat: "rt", rt: "footer" };
  }
  if (bandName === "pageHeader") return { repeat: "pg", pg: "header" };
  if (bandName === "pageFooter") return { repeat: "pg", pg: "footer" };
  if (bandName === "columnHeader") return { repeat: "cl", cl: "header" };
  if (bandName === "columnFooter") return { repeat: "cl", cl: "footer" };
  if (bandName === "detail") return { repeat: "rd" };
  if (bandName === "lastPageFooter") return { repeat: "lpf" };
  if (bandName === "noData") return { repeat: "nd" };
  if (bandName === "floating") return { repeat: "na" };
  if (bandName === "groupHeader" && groupRef !== undefined) {
    return { repeat: `gp${groupRef}`, gp: "header" };
  }
  if (bandName === "groupFooter" && groupRef !== undefined) {
    return { repeat: `gp${groupRef}`, gp: "footer" };
  }
  const groupMatch = String(bandName).match(GROUP_BAND_PATTERN);
  if (groupMatch) {
    return {
      repeat: `gp${groupMatch[1]}`,
      gp: groupMatch[2],
    };
  }
  return { repeat: bandName };
};

export const getBandLabel = (bandName = "") => {
  if (BAND_LABELS[bandName]) return BAND_LABELS[bandName];
  const groupMatch = String(bandName).match(GROUP_BAND_PATTERN);
  if (groupMatch) {
    const suffix = groupMatch[2] === "header" ? "Header" : "Footer";
    return `Group ${groupMatch[1]} ${suffix}`;
  }
  return bandName;
};

export const getOrderedBandNames = (grouped = {}) => {
  const groupNames = Object.keys(grouped)
    .filter((name) => name.startsWith("group_") && GROUP_BAND_PATTERN.test(name))
    .sort();
  const knownNames = BAND_ORDER.filter((name) => name !== "floating");
  const otherNames = Object.keys(grouped).filter(
    (name) =>
      !knownNames.includes(name) &&
      name !== "floating" &&
      !groupNames.includes(name)
  );
  return [
    ...knownNames,
    ...groupNames,
    ...(grouped.floating?.length ? ["floating"] : []),
    ...otherNames,
  ];
};

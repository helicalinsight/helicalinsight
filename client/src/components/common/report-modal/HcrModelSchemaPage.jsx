import React from "react";
import i18n from "../../../i18n";
import { SchemaDocumentationPage } from "./ReportModelSchemaPage";
import { HCR_MODEL_SCHEMA_URL } from "./schema/unified-report-schema";
import { getHcrModelMdUrl } from "./schema/yaml-schema-intellisense";

/**
 * True when the current location targets the HCR schema documentation page,
 * via hash routing (`#/schema/hcr-model`) or a path ending in `/schema/hcr-model`.
 */
export const isHcrModelSchemaRoute = (location = typeof window !== "undefined" ? window.location : null) =>
  Boolean(location)
  && (String(location.hash || "").startsWith(`#${HCR_MODEL_SCHEMA_URL}`)
    || String(location.pathname || "").endsWith(HCR_MODEL_SCHEMA_URL));

const hcrLoadingMessage = () => i18n.t("reportTranslation:HCR_MODEL_SCHEMA_LOADING");
const hcrLoadFailedMessage = () => i18n.t("reportTranslation:HCR_MODEL_SCHEMA_LOAD_FAILED");
const hcrLoadFailedStatusMessage = (status) => i18n.t(
  "reportTranslation:HCR_MODEL_SCHEMA_LOAD_FAILED_STATUS",
  { status },
);

/**
 * Renders `public/schema/hcr-model.md` as formatted documentation.
 */
export function HcrModelSchemaPage() {
  return (
    <SchemaDocumentationPage
      markdownUrl={getHcrModelMdUrl()}
      loadingMessage={hcrLoadingMessage()}
      loadFailedMessage={hcrLoadFailedMessage()}
      loadFailedStatusMessage={hcrLoadFailedStatusMessage}
    />
  );
}

export default HcrModelSchemaPage;

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { copyToClipboard, JsonEditorPanel } from "../common/json-editor";
import notify from "../hi-notifications/notify";
import { hcrActions } from "../../redux/actions";
import {
    buildHcrModel,
    buildHcrReportState,
    detectHcrModelFormat,
    parseHcrModelText,
    registerHcrModelYamlIntelliSense,
    serializeHcrModelText,
    validateHcrModel
} from "../common/report-modal/hcr-model";
import { runHcrModelQueries } from "../common/report-modal/hcr-model/query-runner";

const getModelText = (report = {}, format = "yaml") =>
    serializeHcrModelText(buildHcrModel(report), format);

const HCRModel = (props = {}) => {
    const {
        activeReport = {},
        format = "yaml",
        onFormatChange = () => { },
        notifyFrontend = (dispatch, level, message) =>
            notify(dispatch)[level]({ type: "Frontend", message })
    } = props || {};
    const dispatch = useDispatch();
    const { t } = useTranslation();

    const [hcrModel, setHCRModel] = useState(() =>
        getModelText(activeReport, format)
    );
    const [hasUnsavedJsonChanges, setHasUnsavedJsonChanges] = useState(false);
    const lastSerializedModelRef = useRef(
        getModelText(activeReport, format)
    );
    const lastFormatRef = useRef(format);
    const skipModelSyncRef = useRef(false);
    const intellisenseRef = useRef(null);

    const handleEditorMount = (editor, monaco) => {
        intellisenseRef.current?.dispose?.();
        intellisenseRef.current = registerHcrModelYamlIntelliSense(
            editor,
            monaco
        );
    };

    useEffect(
        () => () => {
            intellisenseRef.current?.dispose?.();
            intellisenseRef.current = null;
        },
        []
    );

    const handleChange = (text = "") => {
        setHCRModel(text);
        setHasUnsavedJsonChanges(true);
        if (!text.trim()) {
            return;
        }
        const detectedFormat = detectHcrModelFormat(text);
        if (detectedFormat !== format) {
            lastFormatRef.current = detectedFormat;
            onFormatChange(detectedFormat);
        }
    };

    const handleSave = () => {
        try {
            const parsedModel = parseHcrModelText(hcrModel, format);
            const validation = validateHcrModel(parsedModel);
            if (!validation.valid) {
                throw new Error(validation.errors.join(" "));
            }
            const nextReportState = buildHcrReportState(
                parsedModel,
                activeReport
            );
            const serializedModel = getModelText(nextReportState, format);
            lastSerializedModelRef.current = serializedModel;
            setHCRModel(serializedModel);
            setHasUnsavedJsonChanges(false);
            dispatch(
                hcrActions.hcrUpdateReportThroughEditor(nextReportState)
            );
            runHcrModelQueries({
                reportState: nextReportState,
                dispatch,
                onError: (error) => console.log(error),
            });
            notifyFrontend(
                dispatch,
                "success",
                t("cannedReports:SPEC_UPDATED_SUCCESSFULLY")
            );
        } catch (error) {
            notifyFrontend(
                dispatch,
                "error",
                t("cannedReports:INVALID_SPEC_ERROR", {
                    error: error.message
                })
            );
        }
    };

    const handleCopy = async () => {
        try {
            await copyToClipboard(hcrModel);
            notifyFrontend(
                dispatch,
                "success",
                format === "yaml"
                    ? t("settings:COPIED_TO_CLIPBOARD")
                    : t("cannedReports:COPIED_JSON_TO_CLIPBOARD")
            );
        } catch {
            notifyFrontend(
                dispatch,
                "error",
                t("settings:FAILED_TO_COPY")
            );
        }
    };

    useEffect(() => {
        if (format === lastFormatRef.current) {
            return;
        }
        const previousFormat = lastFormatRef.current;
        lastFormatRef.current = format;
        if (!hasUnsavedJsonChanges) {
            const nextModel = getModelText(activeReport, format);
            lastSerializedModelRef.current = nextModel;
            setHCRModel(nextModel);
            return;
        }
        try {
            const parsedModel = parseHcrModelText(hcrModel, previousFormat);
            setHCRModel(serializeHcrModelText(parsedModel, format));
        } catch {
            return;
        }
    }, [format, activeReport, hasUnsavedJsonChanges, hcrModel]);

    useEffect(() => {
        if (hasUnsavedJsonChanges || skipModelSyncRef.current) {
            return;
        }
        const nextModel = getModelText(activeReport, format);
        if (nextModel === lastSerializedModelRef.current) {
            return;
        }
        skipModelSyncRef.current = true;
        lastSerializedModelRef.current = nextModel;
        setHCRModel(nextModel);
        setHasUnsavedJsonChanges(false);
        requestAnimationFrame(() => {
            skipModelSyncRef.current = false;
        });
    }, [activeReport, hasUnsavedJsonChanges, format]);

    return (
        <JsonEditorPanel
            value={hcrModel}
            language={format}
            onChange={handleChange}
            onSave={handleSave}
            onCopy={handleCopy}
            copyTitle={`${t("common:COPY")} ${format.toUpperCase()}`}
            hasUnsavedChanges={hasUnsavedJsonChanges}
            saveTitle={"Apply Changes"}
            onEditorMount={handleEditorMount}
        />
    );
};

export default HCRModel;

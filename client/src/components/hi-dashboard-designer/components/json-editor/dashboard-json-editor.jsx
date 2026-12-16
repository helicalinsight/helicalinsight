import { CloseOutlined } from '@ant-design/icons';
import { Drawer, Switch } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { copyToClipboard, JsonEditorPanel } from '../../../common/json-editor';
import {
    getDashboardForViewer,
    mergeJSONIntoDashboard,
    toEditableDashboardModel,
} from './dashboard-json-utils';
import notify from '../../../hi-notifications/notify';
import { parseReportJsonText } from '../../../hi-reports/utils/hr-json-utils';
import {
    updateDashboardInstantDashboard,
    updateDashboardStateThroughEditor,
} from '../../../../redux/actions/dashboard-designer.actions';
import { getRtlPlacement } from "../../../../i18n/direction";

const EMPTY_JSON = "{\n}\n";

const notifyFrontend = (dispatch, level, message) =>
    notify(dispatch)[level]({ type: "Frontend", message });

const DashboardJsonEditor = (props = {}) => {
    const { t } = useTranslation();
    const {
        visible,
        onCloseDrawer = () => { },
        setFileInfo,
    } = props || {}

    const [jsonText, setJsonText] = useState(EMPTY_JSON);
    const [hasUnsavedJsonChanges, setHasUnsavedJsonChanges] = useState(false);
    const [dashboardModelText, setDashboardModelText] = useState(EMPTY_JSON);
    const [hasUnsavedModelChanges, setHasUnsavedModelChanges] = useState(false);
    // The header toggle swaps the editor between the dashboard spec and the Instant BI dashboard model.
    const [showDashboardModel, setShowDashboardModel] = useState(false);
    const viewChosenRef = useRef(false);
    const skipJsonSyncRef = useRef(false);
    const lastSerializedJsonRef = useRef("");
    const skipModelSyncRef = useRef(false);
    const lastSerializedModelRef = useRef("");
    // Blocks the editor from clearing while the bridge rebuilds the canvas.
    const applyingModelRef = useRef(false);

    const designerState = useSelector((state) => state.designer.present);
    const reports = useSelector((state) => state.hreport?.present?.reports || []);
    const dispatch = useDispatch();

    const storedInstantDashboard = designerState?.instantDashboard;
    const storedDashboardModel = storedInstantDashboard?.dashboardModel;
    const hasDashboardModel = Boolean(
        storedDashboardModel
        && typeof storedDashboardModel === "object"
        && !Array.isArray(storedDashboardModel)
        && Object.keys(storedDashboardModel).length
        && Array.isArray(storedDashboardModel.items)
        && storedDashboardModel.items.length
    );

    const handleJsonChange = (text) => {
        setJsonText(text ?? "");
        setHasUnsavedJsonChanges(true);
    };

    const handleDashboardModelChange = (text) => {
        setDashboardModelText(text ?? "");
        setHasUnsavedModelChanges(true);
    };

    const handleApplyJson = () => {
        try {
            const parsedReportState = parseReportJsonText(jsonText);
            const mergedDashboard = mergeJSONIntoDashboard(
                designerState,
                parsedReportState,
            );
            if (typeof parsedReportState.dashboardTitle === "string" && parsedReportState.dashboardTitle) {
                const currentTitle = document.title;
                const titleSuffix = currentTitle.split(" | ").pop() || currentTitle;
                document.title = `${parsedReportState.dashboardTitle} | ${titleSuffix}`;
                setFileInfo?.({ fileTitle: parsedReportState.dashboardTitle });
            }
            const serializedJson = getDashboardForViewer(mergedDashboard);
            lastSerializedJsonRef.current = serializedJson;
            setJsonText(serializedJson);
            setHasUnsavedJsonChanges(false);
            dispatch(updateDashboardStateThroughEditor(mergedDashboard));

            notifyFrontend(
                dispatch,
                "success",
                t("dashboard:SPEC_UPDATED_SUCCESS"),
            );
        } catch (error) {
            notifyFrontend(dispatch, "error", t("dashboard:INVALID_SPEC", { message: error.message }));
        }
    }

    // Rebuild the open designer from the edited Instant BI model. Spec Apply stays separate.
    const handleApplyDashboardModel = async () => {
        let parsedModel;
        try {
            parsedModel = JSON.parse(dashboardModelText);
        } catch (error) {
            notifyFrontend(dispatch, "error", `Invalid JSON: ${error.message}`);
            return;
        }
        if (
            !parsedModel
            || typeof parsedModel !== "object"
            || Array.isArray(parsedModel)
            || !Object.keys(parsedModel).length
            || !Array.isArray(parsedModel.items)
            || !parsedModel.items.length
        ) {
            notifyFrontend(dispatch, "error", "Dashboard model must be a JSON object with items.");
            return;
        }

        const editableModel = toEditableDashboardModel(parsedModel);
        if (!Array.isArray(editableModel.items) || !editableModel.items.length) {
            notifyFrontend(dispatch, "error", "Dashboard model must be a JSON object with items.");
            return;
        }
        const serializedModel = JSON.stringify(editableModel, null, 2);
        applyingModelRef.current = true;
        lastSerializedModelRef.current = serializedModel;
        setDashboardModelText(serializedModel);
        setHasUnsavedModelChanges(false);

        const steps = Array.isArray(storedInstantDashboard?.steps)
            ? storedInstantDashboard.steps
            : [];
        const questionsHistory = Array.isArray(storedInstantDashboard?.questionsHistory)
            ? storedInstantDashboard.questionsHistory
            : [];

        try {
            // Deferred so this drawer does not import the bridge while the bridge is still loading the editor.
            const { applyInstantDashboardToCanvas } = await import(
                "../../../hi-instant-bi/utils/explore-instant-dashboard"
            );
            dispatch(updateDashboardInstantDashboard({
                ...(storedInstantDashboard || {}),
                dashboardModel: editableModel,
                steps,
                questionsHistory,
            }));
            // Match the first Instant BI response path: assemble + paint the
            // model, and only hydrate tiles that are not already in state.
            // Forcing rebuildReports re-fetches every chart through HI and
            // floods Access Denied toasts when resource auth fails.
            const applied = applyInstantDashboardToCanvas({
                dispatch,
                dashboardModel: editableModel,
                steps,
                questionsHistory,
                reports,
                activeReport: {
                    subject: designerState?.instantSubject || {},
                },
                rebuildReports: false,
            });
            if (!applied) {
                setHasUnsavedModelChanges(true);
                notifyFrontend(dispatch, "error", "Failed to apply dashboard model.");
                return;
            }
            notifyFrontend(dispatch, "success", "Dashboard model applied. Updating the dashboard.");
        } catch (error) {
            setHasUnsavedModelChanges(true);
            notifyFrontend(dispatch, "error", `Failed to apply dashboard model: ${error.message}`);
        } finally {
            applyingModelRef.current = false;
        }
    };

    const handleCopyJson = async (value = jsonText) => {
        try {
            await copyToClipboard(value);
            notifyFrontend(dispatch, "success", t("dashboard:COPIED_JSON_TO_CLIPBOARD"));
        } catch {
            notifyFrontend(dispatch, "error", t("dashboard:FAILED_TO_COPY_JSON"));
        }
    }

    useEffect(() => {
        if (hasUnsavedJsonChanges || skipJsonSyncRef.current) {
            return;
        }
        const nextJsonText = designerState
            ? getDashboardForViewer(designerState)
            : EMPTY_JSON;
        if (nextJsonText === lastSerializedJsonRef.current) {
            return;
        }
        skipJsonSyncRef.current = true;
        lastSerializedJsonRef.current = nextJsonText;
        setJsonText(nextJsonText);
        setHasUnsavedJsonChanges(false);
        requestAnimationFrame(() => {
            skipJsonSyncRef.current = false;
        });
    }, [designerState, hasUnsavedJsonChanges]);

    useEffect(() => {
        if (applyingModelRef.current || hasUnsavedModelChanges || skipModelSyncRef.current) {
            return;
        }
        const nextModelText = hasDashboardModel
            ? JSON.stringify(toEditableDashboardModel(storedDashboardModel), null, 2)
            : EMPTY_JSON;
        if (nextModelText === lastSerializedModelRef.current) {
            return;
        }
        skipModelSyncRef.current = true;
        lastSerializedModelRef.current = nextModelText;
        setDashboardModelText(nextModelText);
        setHasUnsavedModelChanges(false);
        requestAnimationFrame(() => {
            skipModelSyncRef.current = false;
        });
    }, [storedDashboardModel, hasDashboardModel, hasUnsavedModelChanges]);

    // An explored Instant BI dashboard opens on the model until the user switches it.
    useEffect(() => {
        if (viewChosenRef.current || !hasDashboardModel) return;
        setShowDashboardModel(true);
    }, [hasDashboardModel]);

    const displayedJson = showDashboardModel ? dashboardModelText : jsonText;

    return (
        <Drawer
            title={(
                <div className="dashboard-json-editor-title">
                    <span>{t("dashboard:DASHBOARD_SPEC")}</span>
                    <Switch
                        checked={showDashboardModel}
                        onChange={(checked) => {
                            viewChosenRef.current = true;
                            setShowDashboardModel(checked);
                        }}
                        disabled={!hasDashboardModel && !showDashboardModel}
                        data-testid="dashboard-json-dashboard-model-toggle"
                    />
                    <span>{t("instantBi:DASHBOARD_MODEL")}</span>
                </div>
            )}
            placement={getRtlPlacement("right")}
            width="45%"
            visible={visible}
            onClose={onCloseDrawer}
            // Slash float sits at 1100; keep Spec/Model editing above it.
            zIndex={1300}
            className="dashboard-json-editor-drawer"
            closeIcon={<CloseOutlined data-testid="dashboard-json-editor-close-icon" />}
            destroyOnClose
        >
            <div
                className="dashboard-json-editor-drawer-body"
                data-testid="dashboard-json-editor-drawer-body"
            >
                <JsonEditorPanel
                    value={displayedJson}
                    onChange={showDashboardModel ? handleDashboardModelChange : handleJsonChange}
                    onSave={showDashboardModel ? handleApplyDashboardModel : handleApplyJson}
                    onCopy={() => handleCopyJson(displayedJson)}
                    hasUnsavedChanges={showDashboardModel ? hasUnsavedModelChanges : hasUnsavedJsonChanges}
                    saveTitle={showDashboardModel ? "Apply Dashboard Model" : t("dashboard:APPLY_SPEC_CHANGES_NOTE")}
                    showToolbar
                />
            </div>
        </Drawer>
    )
}

export default DashboardJsonEditor

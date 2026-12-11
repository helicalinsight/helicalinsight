import {
    EditorPanels
} from "@ant-design/flowchart";
import { Drawer } from 'antd';
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { getCellsFromCrosstab } from "../utils";
import CalculationProperties from "./calculationProperties";
import CellProperties from "./cellProperties";
import CrosstabGroup from "./crosstabGroup";
import CrosstabMeasure from "./crosstabMeasure";
import GroupProperties from "./groupProperties";
import NodeProperties from "./nodeProperties";
import OutlineDSFieldProperties from "./outlineDSFieldProperties";
import ParameterProperties from "./parameterProperties";
import TableOutlineProperties from "./TableOutlineProperties";
import TableStyles from "./tableStyles";
import ConditionalStyles from "./conditionalStyles";
import { getRtlPlacement } from "../../../../../i18n/direction";
const Wrapper = ({ children }) => {
    return (
        <div className="property-wrapper xflow-json-schema-form-body">
            {children}
        </div>
    )
}
const resolveActivePanel = (data = {}, t) => {
    const {
        selectedCells = [],
        selectedNodes = [],
        outlineDsSelectedField = null,
        selectedTable = null,
        selectedCalculation = [],
        selectedGroup = [],
        selectedParameter = [],
        selectedStyle = [],
        selectedCTGroup = [],
        selectedCTMeasure = [],
        selectedCrosstab = null,
        selectedConditionalStyle = []
    } = data;

    if (selectedCells.length) return { active: "cell", title: t("cannedReports:CELL_PROPERTIES") };
    if (selectedNodes.length) return { active: "element", title: t("cannedReports:PROPERTY_PANE") };
    if (outlineDsSelectedField) return { active: "dsField", title: t("cannedReports:FIELD_PROPERTIES") };
    if (selectedTable) return { active: "table", title: t("cannedReports:TABLE") };
    if (selectedCalculation.length) return { active: "calculation", title: t("cannedReports:CALCULATION") };
    if (selectedGroup.length) return { active: "group", title: t("common:GROUP") };
    if (selectedParameter.length) return { active: "parameter", title: t("cannedReports:PARAMETER") };
    if (selectedStyle.length) return { active: "styles", title: t("cannedReports:STYLES") };
    if (selectedCTGroup.length) return { active: "ctGroup", title: t("cannedReports:CROSSTAB_GROUP") };
    if (selectedCTMeasure.length) return { active: "ctMeasure", title: t("cannedReports:CROSSTAB_MEASURE") };
    if (selectedCrosstab) return { active: "table", title: t("cannedReports:CROSSTAB") };
    if (selectedConditionalStyle.length) return { active: "conditionalStyles", title: t("cannedReports:CONDITIONAL_STYLES") };
    return { active: "default", title: t("cannedReports:PROPERTY_PANE") };
}

const SidebarPanel = (props = {}) => {
    const { t, i18n } = useTranslation();
    const {
        open,
        onClose = () => { },
        onNodeConfigChange = () => { },
        nodeConfig = {},
        onCellPropertyChange = () => { },
        data = {},
        onOutlineDsItemChange = () => { },
        classNames = {},
        queriesMenu = [],
        onTablePropertiesChange = () => { },
        onCrosstabPropertiesChange = () => { },
        selectedSubDS = {},
        activeTab = {}
    } = props || {}
    const {
        selectedGroup = [],
        selectedParameter = [],
        selectedStyle = [],
        selectedCTGroup = [],
        selectedCTMeasure = [],
        category,
        selectedConditionalStyle = [],
    } = data || {}
    const { tableStyles = [] } = activeTab || {}
    const { groups = [] } = selectedSubDS || {}
    const isCrosstab = category === "crosstabv2"
    const dispatch = useDispatch()

    const { active, title } = useMemo(() => resolveActivePanel(data, t), [data, t]);

    const renderActivePanel = () => {
        if (!open) return null;

        switch (active) {
            case "cell":
                return (
                    <Wrapper>
                        <CellProperties
                            EditorPanels={EditorPanels}
                            onCellPropertyChange={onCellPropertyChange}
                            data={{
                                ...data,
                                ...(isCrosstab && { cells: getCellsFromCrosstab(data) })
                            }}
                            tableStyles={tableStyles}
                            isCrosstab={isCrosstab}
                        />
                    </Wrapper>
                );
            case "element":
                return (
                    <Wrapper>
                        <NodeProperties
                            EditorPanels={EditorPanels}
                            onNodeConfigChange={onNodeConfigChange}
                            nodeConfig={nodeConfig}
                            groupOptions={groups}
                        />
                    </Wrapper>
                );
            case "dsField":
                return (
                    <Wrapper>
                        <OutlineDSFieldProperties
                            EditorPanels={EditorPanels}
                            outlineDsSelectedField={data.outlineDsSelectedField}
                            onChange={onOutlineDsItemChange}
                            tableData={data}
                            classNames={classNames}
                            selectedSubDS={selectedSubDS}
                            dispatch={dispatch}
                        />
                    </Wrapper>
                );
            case "table":
                return (
                    <Wrapper>
                        <TableOutlineProperties
                            EditorPanels={EditorPanels}
                            componentData={data}
                            onChange={isCrosstab ? onCrosstabPropertiesChange : onTablePropertiesChange}
                            queriesMenu={queriesMenu}
                            selectedSubDS={selectedSubDS}
                            dispatch={dispatch}
                        />
                    </Wrapper>
                );
            case "calculation":
                return (
                    <Wrapper>
                        <CalculationProperties
                            tableData={data}
                            EditorPanels={EditorPanels}
                            selectedCalculation={data.selectedCalculation}
                            onClose={onClose}
                            selectedSubDS={selectedSubDS}
                            dispatch={dispatch}
                        />
                    </Wrapper>
                );
            case "group":
                return (
                    <Wrapper>
                        <GroupProperties
                            tableData={data}
                            EditorPanels={EditorPanels}
                            selectedGroup={selectedGroup}
                            onClose={onClose}
                            selectedSubDS={selectedSubDS}
                            dispatch={dispatch}
                        />
                    </Wrapper>
                );
            case "parameter":
                return (
                    <Wrapper>
                        <ParameterProperties
                            tableData={data}
                            EditorPanels={EditorPanels}
                            selectedParameter={selectedParameter}
                            onClose={onClose}
                            selectedSubDS={selectedSubDS}
                            classNames={classNames}
                            dispatch={dispatch}
                        />
                    </Wrapper>
                );
            case "styles":
                return (
                    <Wrapper>
                        <TableStyles
                            tableData={data}
                            EditorPanels={EditorPanels}
                            selectedStyle={selectedStyle}
                            onClose={onClose}
                            tableStyles={tableStyles}
                            dispatch={dispatch}
                        />
                    </Wrapper>
                );
            case "ctGroup":
                return (
                    <Wrapper>
                        <CrosstabGroup
                            data={data}
                            EditorPanels={EditorPanels}
                            onClose={onClose}
                            dispatch={dispatch}
                            selectedGroup={selectedCTGroup}
                            selectedSubDS={selectedSubDS}
                            classNames={classNames}
                        />
                    </Wrapper>
                );
            case "ctMeasure":
                return (
                    <Wrapper>
                        <CrosstabMeasure
                            data={data}
                            EditorPanels={EditorPanels}
                            onClose={onClose}
                            dispatch={dispatch}
                            selectedMeasure={selectedCTMeasure}
                            selectedSubDS={selectedSubDS}
                            classNames={classNames}
                        />
                    </Wrapper>
                );
            case "conditionalStyles":
                return (
                    <Wrapper>
                        <ConditionalStyles
                            tableData={data}
                            EditorPanels={EditorPanels}
                            selectedConditionalStyle={selectedConditionalStyle}
                            onClose={onClose}
                            tableStyles={tableStyles}
                            dispatch={dispatch}
                            selectedSubDS={selectedSubDS}
                        />
                    </Wrapper>
                );
            default:
                return null;
        }
    }

    return (
        <Drawer
            title={title}
            placement={getRtlPlacement("right", i18n.language)}
            closable={true}
            onClose={onClose}
            open={open}
            getContainer={false}
            style={{
                position: 'fixed',
                insetInlineEnd: 25,
                top: 40,
            }}
            mask={false}
            className="hcr-side-bar-panel"
        >
            {renderActivePanel()}
        </Drawer >
    );
}

export default SidebarPanel

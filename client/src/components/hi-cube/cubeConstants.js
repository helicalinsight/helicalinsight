import moment from 'moment';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { v4 as uuidv4 } from 'uuid';
import i18n from '../../i18n';
import { Menu, Input, Tooltip, Dropdown } from 'antd';
import {
	setCubeFieldsData,
	setCubeInintialList,
	setCubeMode,
	setCubeState,
	// setCubeTableDeleteKeys,
	setCubeTableMode,
	modifyHierarchy,
	deleteHierarchy,
	setCubeFieldsDataBackup,
	updateFieldValues
} from '../../redux/actions/cube.actions';
import { CheckOutlined, InfoCircleOutlined, CloseOutlined, RightOutlined, DownOutlined, CaretDownOutlined, CaretRightOutlined } from '@ant-design/icons';
import { getRtlPlacement, isRtlLanguage } from '../../i18n/direction';
import { getCubeEditorTooltipText } from './cubeEditorTooltips';
import { useCubeEditorBindings } from './cubeEditorContext';
import {
	AgentSemanticTypeSubmenuRow,
	getDefaultSemanticTypeForRole,
	getDefaultFormatForSemanticType,
	getFormatsForSemanticType,
	isGroupedSemanticTypes,
} from './cubeSemanticTypeField';

const { TextArea } = Input;
const getTranslate = (t) => (typeof t === 'function' ? t : i18n.t.bind(i18n));

const SORT_LABEL_KEYS = {
	Ascending: 'common:ASCENDING',
	Descending: 'common:DESCENDING',
	Natural: 'cube:NATURAL',
};

const AGGREGATION_LABEL_KEYS = {
	None: 'common:NONE',
	Avg: 'cube:AGG_AVG',
	Count: 'cube:AGG_COUNT',
	'Distinct Count': 'cube:AGG_DISTINCT_COUNT',
	Max: 'cube:AGG_MAX',
	Min: 'cube:AGG_MIN',
	Sum: 'cube:AGG_SUM',
};

const DATA_TYPE_LABEL_KEYS = {
	Number: 'cube:DATA_TYPE_NUMBER',
	Date: 'cube:DATA_TYPE_DATE',
};

const DIRECTION_LABEL_KEYS = {
	neutral: 'cube:DIRECTION_NEUTRAL',
	positive: 'cube:DIRECTION_POSITIVE',
	negative: 'cube:DIRECTION_NEGATIVE',
};

const ADDITIVITY_LABEL_KEYS = {
	additive: 'cube:ADDITIVITY_ADDITIVE',
	'semi-additive': 'cube:ADDITIVITY_SEMI_ADDITIVE',
	'non-additive': 'cube:ADDITIVITY_NON_ADDITIVE',
};

function CubeFieldSemanticLabel({ label, hideLabel = false, tooltipLabel }) {
	const { t } = useTranslation();
	const { variant } = useCubeEditorBindings();
	const tooltipTitle = getCubeEditorTooltipText(tooltipLabel || label, variant, t);
	const infoIcon = tooltipTitle ? (
		<Tooltip
			title={<div style={{ whiteSpace: 'pre-wrap' }}>{tooltipTitle}</div>}
			placement="top"
		>
			<InfoCircleOutlined
				className="cube-info-icon"
				style={{ fontSize: 11 }}
				onClick={(e) => e.stopPropagation()}
			/>
		</Tooltip>
	) : null;

	if (hideLabel) {
		return infoIcon;
	}

	return (
		<span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
			<label style={{ fontSize: 12, fontWeight: 400 }}>{label}</label>
			{infoIcon}
		</span>
	);
}

export const CUBE_FIELD_SEMANTIC_TEXT_FIELDS = [
	{
		fieldName: 'formula',
		label: 'Formula',
		tooltipLabel: 'Formula',
		labelKey: 'cube:FORMULA',
		placeholderKey: 'cube:FORMULA_PLACEHOLDER',
		placeholder: 'Add Formula (e.g., COUNT(table_name.column_name))',
	},
	{
		fieldName: 'filter',
		label: 'Filter (optional)',
		tooltipLabel: 'Filter (optional)',
		labelKey: 'cube:FILTER_OPTIONAL',
		placeholderKey: 'cube:FILTER_PLACEHOLDER',
		placeholder: "Add filter. Ex: status = 'completed'.",
	},
	{
		fieldName: 'example',
		label: 'Example',
		tooltipLabel: 'Example',
		labelKey: 'cube:EXAMPLE',
		placeholderKey: 'cube:EXAMPLE_PLACEHOLDER',
		placeholder: 'Add Example. Ex: term -> column or value.',
	},
];

const AGENT_HIDDEN_SEMANTIC_FIELDS = new Set(['filter', 'example']);

export const AGENT_AI_CONTEXT_FIELDS = [
	{
		fieldName: 'instructions',
		label: 'Instructions',
		tooltipLabel: 'Instructions',
		labelKey: 'cube:INSTRUCTIONS',
		placeholderKey: 'cube:INSTRUCTIONS_PLACEHOLDER',
		placeholder: 'How the semantic model should use this field',
	},
	{
		fieldName: 'synonyms',
		label: 'Synonyms',
		tooltipLabel: 'Synonyms',
		labelKey: 'cube:SYNONYMS',
		placeholderKey: 'cube:SYNONYMS_PLACEHOLDER',
		placeholder: 'e.g. users, customers, clients',
	},
	{
		fieldName: 'example',
		label: 'Examples',
		tooltipLabel: 'Examples',
		labelKey: 'cube:EXAMPLES',
		placeholderKey: 'cube:EXAMPLES_PLACEHOLDER',
		placeholder: 'e.g. term → column or value',
	},
];

export function getCubeFieldSemanticTextFields(variant = 'cube', t) {
	const translate = getTranslate(t);
	const list =
		variant === 'agent'
			? CUBE_FIELD_SEMANTIC_TEXT_FIELDS.filter(
					({ fieldName }) => !AGENT_HIDDEN_SEMANTIC_FIELDS.has(fieldName),
				)
			: CUBE_FIELD_SEMANTIC_TEXT_FIELDS;
	return list.map((field) => ({
		...field,
		label: translate(field.labelKey),
		placeholder: translate(field.placeholderKey),
	}));
}

export function getAgentAiContextFields(t) {
	const translate = getTranslate(t);
	return AGENT_AI_CONTEXT_FIELDS.map((field) => ({
		...field,
		label: translate(field.labelKey),
		placeholder: translate(field.placeholderKey),
	}));
}

export const CUBE_FIELD_SEMANTIC_MENU_KEY = 'semantic-fields';

const AGENT_ROLE_MENU_KEY = 'agent-role-options';
const AGENT_CONVERT_ROLE_MENU_KEY = 'convert-dimension-measure';

export const CUBE_FIELD_MENU_TEXT_KEYS = [
	CUBE_FIELD_SEMANTIC_MENU_KEY,
	AGENT_ROLE_MENU_KEY,
	AGENT_CONVERT_ROLE_MENU_KEY,
];

export const cubeEditorMeasureData = [
	{ dataType: 'Number', format: [ '0.00', '00.00' ] },
	{ dataType: 'Date', format: [ 'DD-MM-YY', 'YYYY-MM-DD' ] }
];

const buildCubeMeasureFormats = ({ dispatch, record }) => {
	return cubeEditorMeasureData.reduce((acc, cur) => {
		acc[cur.dataType] = cur.format.map((formatType) => ({
			value: formatType,
			callBack: () => {
				dispatch(
					updateFieldValues({
						updateName: 'measure',
						key: 'Format',
						value: formatType,
						recordKey: record.key,
						isHierarchyChild: record.isHierarchyChild,
						hierarchyKey: record.parentKey
					})
				);
			}
		}));
		return acc;
	}, {});
};

const withCubeFieldsMenuText = (text) => (
	<span className="cube-fields-menu-action-label">{text}</span>
);

function renderCubeFieldsMenuActionLabel(label, tooltip) {
	return (
		<span className="cube-fields-menu-action-row">
			<span className="cube-fields-menu-action-label">{label}</span>
			{tooltip ? (
				<Tooltip title={tooltip} placement={getRtlPlacement("right", i18n.language)}>
					<InfoCircleOutlined
						className="cube-info-icon"
						style={{ fontSize: 11 }}
						onClick={(e) => e.stopPropagation()}
					/>
				</Tooltip>
			) : null}
		</span>
	);
}

const getAgentFormatValues = ({ record, semanticTypeOptions }) => {
	const semanticFormats = getFormatsForSemanticType(
		semanticTypeOptions,
		record.semanticType,
	);
	if (semanticFormats.length) {
		return semanticFormats;
	}
	if (isGroupedSemanticTypes(semanticTypeOptions)) {
		return [];
	}
	const dataType =
		record.measure?.DataType || cubeEditorMeasureData[0].dataType;
	const legacy = cubeEditorMeasureData.find((item) => item.dataType === dataType);
	return [...(legacy?.format || cubeEditorMeasureData[0].format)];
};

const dispatchMeasureFormatUpdate = ({ dispatch, record, formatValue }) => {
	dispatch(
		updateFieldValues({
			updateName: "measure",
			key: "Format",
			value: formatValue,
			recordKey: record.key,
			isHierarchyChild: record.isHierarchyChild,
			hierarchyKey: record.parentKey,
		}),
	);
};

export function getAgentMeasureMenuItems({
	dispatch,
	record,
	semanticTypeOptions,
	t,
}) {
	const translate = getTranslate(t);
	const formatValues = getAgentFormatValues({ record, semanticTypeOptions });
	if (!formatValues.length) {
		return [];
	}
	const selectedFormat = formatValues.includes(record.measure?.Format)
		? record.measure.Format
		: formatValues[0];

	const formatMenu = (
		<Menu
			className="cube-agent-format-submenu"
			selectedKeys={
				selectedFormat ? [`measure-format-${selectedFormat}`] : []
			}
			items={formatValues.map((formatType) => ({
				label: withCubeFieldsMenuText(formatType),
				key: `measure-format-${formatType}`,
				onClick: ({ domEvent }) => {
					domEvent?.stopPropagation?.();
					dispatchMeasureFormatUpdate({
						dispatch,
						record,
						formatValue: formatType,
					});
				},
			}))}
		/>
	);

	return [
		renderAgentRightSubmenuItem({
			itemKey: "agent-measure-format",
			label: <CubeFieldSemanticLabel label={translate("common:FORMAT")} tooltipLabel="Format" />,
			selectedValue: selectedFormat,
			menu: formatMenu,
		}),
	];
}

function AgentRightSubmenuDropdown({
	itemKey,
	label,
	tooltip,
	selectedValue,
	menu,
	openKey = null,
	onOpenKeyChange,
}) {
	const { i18n: hookI18n } = useTranslation();
	const [localOpen, setLocalOpen] = useState(false);
	const isControlled = typeof onOpenKeyChange === "function";
	const open = isControlled ? openKey === itemKey : localOpen;

	return (
		<Dropdown
			overlay={menu}
			trigger={["click"]}
			placement={getRtlPlacement("rightTop", hookI18n.language)}
			open={open}
			onOpenChange={(nextOpen) => {
				if (isControlled) {
					onOpenKeyChange(nextOpen ? itemKey : null);
				} else {
					setLocalOpen(nextOpen);
				}
			}}
			overlayClassName="cube-agent-format-submenu-overlay"
			getPopupContainer={() => document.body}
		>
			<div
				className="cube-agent-format-menu-row"
				onClick={(e) => e.stopPropagation()}
				onMouseDown={(e) => e.stopPropagation()}
			>
				<span className="cube-fields-menu-action-label">{label}</span>
				{tooltip ? (
					<Tooltip title={tooltip} placement={getRtlPlacement("right", hookI18n.language)}>
						<InfoCircleOutlined
							className="cube-info-icon"
							style={{ fontSize: 11 }}
							onClick={(e) => e.stopPropagation()}
						/>
					</Tooltip>
				) : null}
				<span className="cube-agent-format-trigger">
					{selectedValue ? (
						<span className="cube-agent-format-value">
							{selectedValue}
						</span>
					) : null}
					{open ? (
						<DownOutlined className="cube-agent-format-arrow" />
					) : (
						<RightOutlined className="cube-agent-format-arrow" />
					)}
				</span>
			</div>
		</Dropdown>
	);
}

const renderAgentRightSubmenuItem = ({
	itemKey,
	label,
	selectedValue,
	menu,
}) => ({
	key: itemKey,
	itemKey,
	label,
	selectedValue,
	menu,
});

export function applyFieldMeasureRoleChange(
	dispatch,
	record,
	checked,
	variant = 'agent',
	semanticTypeOptions,
) {
	dispatch(
		updateFieldValues({
			updateName: "measure",
			key: "isMeasureCheck",
			value: checked,
			recordKey: record.key,
			isHierarchyChild: record.isHierarchyChild,
			hierarchyKey: record.parentKey,
		}),
	);
	dispatch(
		updateFieldValues({
			updateName: "isDimensionCheck",
			checkVal: !checked,
			recordKey: record.key,
			isHierarchyChild: record.isHierarchyChild,
			hierarchyKey: record.parentKey,
		}),
	);
	dispatch(
		updateFieldValues({
			updateName: "defaultFunction",
			checkVal: checked
				? "db.generic.aggregate.sum"
				: "db.generic.groupBy.group",
			recordKey: record.key,
			isHierarchyChild: record.isHierarchyChild,
			hierarchyKey: record.parentKey,
		}),
	);
	if (checked && variant === 'agent') {
		if (!record.measure?.DataType) {
			dispatch(
				updateFieldValues({
					updateName: "measure",
					key: "DataType",
					value: cubeEditorMeasureData[0].dataType,
					recordKey: record.key,
					isHierarchyChild: record.isHierarchyChild,
					hierarchyKey: record.parentKey,
				}),
			);
		}
	}
	if (!record.isHierarchy) {
		const nextSemanticType = getDefaultSemanticTypeForRole(
			checked,
			variant,
			semanticTypeOptions,
		);
		dispatch(
			updateFieldValues({
				updateName: 'semanticType',
				checkVal: nextSemanticType,
				recordKey: record.key,
				isHierarchyChild: record.isHierarchyChild,
				hierarchyKey: record.parentKey,
			}),
		);
		if (variant === 'agent') {
			const nextFormat =
				getDefaultFormatForSemanticType(
					semanticTypeOptions,
					nextSemanticType,
				) || (checked ? cubeEditorMeasureData[0].format[0] : "");
			dispatchMeasureFormatUpdate({
				dispatch,
				record,
				formatValue: nextFormat,
			});
		}
	}
}

function toggleAgentFieldMeasure(dispatch, record, checked, semanticTypeOptions) {
	applyFieldMeasureRoleChange(
		dispatch,
		record,
		checked,
		'agent',
		semanticTypeOptions,
	);
}

function AgentRoleMenuTree({
	roleLabel,
	childItems,
	leadingContent = null,
	openKey = null,
	onOpenKeyChange,
}) {
	const { t } = useTranslation();
	const [expanded, setExpanded] = useState(false);
	const { variant } = useCubeEditorBindings();
	const stop = (e) => e.stopPropagation();
	const roleTooltip = getCubeEditorTooltipText("Dimension/Measure", variant, t);

	useEffect(() => {
		if (expanded || !onOpenKeyChange || !openKey) {
			return;
		}
		const ownsOpenKey = childItems.some((item) => item.itemKey === openKey);
		if (ownsOpenKey) {
			onOpenKeyChange(null);
		}
	}, [expanded, openKey, childItems, onOpenKeyChange]);

	return (
		<div
			className="cube-field-agent-role-tree"
			onClick={stop}
			onMouseDown={stop}
			onKeyDown={stop}
		>
			<div
				className="cube-field-agent-role-tree-root"
				role="button"
				tabIndex={0}
				aria-expanded={expanded}
				onClick={(e) => {
					e.stopPropagation();
					setExpanded((prev) => !prev);
				}}
				onKeyDown={(e) => {
					if (e.key === "Enter" || e.key === " ") {
						e.preventDefault();
						e.stopPropagation();
						setExpanded((prev) => !prev);
					}
				}}
			>
				<span className="cube-field-agent-role-tree-caret">
					{expanded ? <CaretDownOutlined /> : <CaretRightOutlined />}
				</span>
				<span className="cube-agent-menu-group-label">{roleLabel}</span>
				{roleTooltip ? (
					<CubeFieldSemanticLabel label="Dimension/Measure" hideLabel />
				) : null}
			</div>
			{expanded ? (
				<div className="cube-field-agent-role-tree-children">
					{leadingContent ? (
						<div className="cube-field-agent-role-tree-item">
							{leadingContent}
						</div>
					) : null}
					{childItems.map((item) => (
						<div
							key={item.key}
							className="cube-field-agent-role-tree-item"
						>
							<AgentRightSubmenuDropdown
								itemKey={item.itemKey}
								label={item.label}
								selectedValue={item.selectedValue}
								menu={item.menu}
								openKey={openKey}
								onOpenKeyChange={onOpenKeyChange}
							/>
						</div>
					))}
				</div>
			) : null}
		</div>
	);
}

function renderAgentConvertRoleMenuItem({
	dispatch,
	record,
	isMeasure,
	semanticTypeOptions,
	variant = "agent",
	t,
}) {
	const translate = getTranslate(t);
	const convertTooltipKey = isMeasure
		? "Convert to Dimension"
		: "Convert to Measure";
	const convertLabel = isMeasure
		? translate("cube:CONVERT_TO_DIMENSION")
		: translate("cube:CONVERT_TO_MEASURE");
	const convertTooltip = getCubeEditorTooltipText(convertTooltipKey, variant, translate);

	return {
		key: AGENT_CONVERT_ROLE_MENU_KEY,
		label: (
			<span className="cube-fields-menu-action-row">
				<span className="cube-fields-menu-action-label">{convertLabel}</span>
				{convertTooltip ? (
					<Tooltip title={convertTooltip} placement={getRtlPlacement("right", i18n.language)}>
						<InfoCircleOutlined
							className="cube-info-icon"
							style={{ fontSize: 11 }}
							onClick={(e) => e.stopPropagation()}
						/>
					</Tooltip>
				) : null}
			</span>
		),
		onClick: () =>
			toggleAgentFieldMeasure(
				dispatch,
				record,
				!isMeasure,
				semanticTypeOptions,
			),
	};
}

export function getCubeSortMenuItems({ dispatch, record, t }) {
	const translate = getTranslate(t);
	const applySortValue = (value) => {
		const isNatural = value === "Natural";
		dispatch(
			updateFieldValues({
				updateName: "sort",
				key: "value",
				value,
				recordKey: record.key,
				isHierarchyChild: record.isHierarchyChild,
				hierarchyKey: record.parentKey,
			}),
		);
		dispatch(
			updateFieldValues({
				updateName: "sort",
				key: "isSortCheck",
				value: !isNatural,
				recordKey: record.key,
				isHierarchyChild: record.isHierarchyChild,
				hierarchyKey: record.parentKey,
			}),
		);
	};

	return [
		{
			label: translate("common:ASCENDING"),
			key: "Ascending",
			onClick: ({ domEvent } = {}) => {
				domEvent?.stopPropagation?.();
				applySortValue("Ascending");
			},
		},
		{
			label: translate("common:DESCENDING"),
			key: "Descending",
			onClick: ({ domEvent } = {}) => {
				domEvent?.stopPropagation?.();
				applySortValue("Descending");
			},
		},
		{
			label: translate("cube:NATURAL"),
			key: "Natural",
			onClick: ({ domEvent } = {}) => {
				domEvent?.stopPropagation?.();
				applySortValue("Natural");
			},
		},
	];
}

export function getDefaultFunctionForAggregator(
	aggregator,
	isManualMetric = false,
) {
	const value = String(aggregator || "").trim();
	if (isManualMetric || !value || value === "None") {
		return "";
	}
	return `db.generic.aggregate.${value.toLowerCase().replace(/\s+/g, "")}`;
}

export function getCubeAggregationMenuItems({ dispatch, record, t }) {
	const translate = getTranslate(t);
	const applyAggregationValue = (value) => {
		const isManualMetric = record?.agentSource?.kind === "manual-metric";
		const defaultFunction = getDefaultFunctionForAggregator(
			value,
			isManualMetric,
		);
		const isNone = value === "None";
		dispatch(
			updateFieldValues({
				updateName: "aggregation",
				key: "value",
				value,
				recordKey: record.key,
				isHierarchyChild: record.isHierarchyChild,
				hierarchyKey: record.parentKey,
			}),
		);
		dispatch(
			updateFieldValues({
				updateName: "aggregation",
				key: "isAggregationCheck",
				value: !isNone,
				recordKey: record.key,
				isHierarchyChild: record.isHierarchyChild,
				hierarchyKey: record.parentKey,
			}),
		);
		dispatch(
			updateFieldValues({
				updateName: "defaultFunction",
				checkVal: defaultFunction,
				recordKey: record.key,
				isHierarchyChild: record.isHierarchyChild,
				hierarchyKey: record.parentKey,
			}),
		);
	};

	return [
		"None",
		"Avg",
		"Count",
		"Distinct Count",
		"Max",
		"Min",
		"Sum",
	].map((value) => ({
		label: AGGREGATION_LABEL_KEYS[value]
			? translate(AGGREGATION_LABEL_KEYS[value])
			: value,
		key: value,
		onClick: ({ domEvent } = {}) => {
			domEvent?.stopPropagation?.();
			applyAggregationValue(value);
		},
	}));
}

export function getAgentSortMenuItems({ dispatch, record, t }) {
	const translate = getTranslate(t);
	const selectedValue = record.sort?.value || "";
	const selectedDisplay = selectedValue
		? SORT_LABEL_KEYS[selectedValue]
			? translate(SORT_LABEL_KEYS[selectedValue])
			: selectedValue
		: "";
	const sortMenu = (
		<Menu
			className="cube-agent-format-submenu"
			selectedKeys={selectedValue ? [selectedValue] : []}
			items={getCubeSortMenuItems({ dispatch, record, t: translate }).map((item) => ({
				...item,
				label: withCubeFieldsMenuText(item.label),
			}))}
		/>
	);

	return [
		renderAgentRightSubmenuItem({
			itemKey: "agent-sort",
			label: <CubeFieldSemanticLabel label={translate("common:SORT")} tooltipLabel="Sort" />,
			selectedValue: selectedDisplay,
			menu: sortMenu,
		}),
	];
}

export function getAgentAggregationMenuItems({ dispatch, record, t }) {
	const translate = getTranslate(t);
	const selectedValue = record.aggregation?.value || "";
	const selectedDisplay = selectedValue
		? AGGREGATION_LABEL_KEYS[selectedValue]
			? translate(AGGREGATION_LABEL_KEYS[selectedValue])
			: selectedValue
		: "";
	const aggregationMenu = (
		<Menu
			className="cube-agent-format-submenu"
			selectedKeys={selectedValue ? [selectedValue] : []}
			items={getCubeAggregationMenuItems({ dispatch, record, t: translate }).map(
				(item) => ({
					...item,
					label: withCubeFieldsMenuText(item.label),
				}),
			)}
		/>
	);

	return [
		renderAgentRightSubmenuItem({
			itemKey: "agent-aggregation",
			label: <CubeFieldSemanticLabel label={translate("cube:AGGREGATION")} tooltipLabel="Aggregation" />,
			selectedValue: selectedDisplay,
			menu: aggregationMenu,
		}),
	];
}

function getCubeMeasureMenuItems({ dispatch, record, t }) {
	const translate = getTranslate(t);
	const dataType =
		record.measure?.DataType || cubeEditorMeasureData[0].dataType;
	return [
		{
			label: translate("cube:DATA_TYPE"),
			key: "Data Type",
			children: cubeEditorMeasureData.map((data) => ({
				label: DATA_TYPE_LABEL_KEYS[data.dataType]
					? translate(DATA_TYPE_LABEL_KEYS[data.dataType])
					: data.dataType,
				key: data.dataType,
				onClick: () => {
					dispatch(
						updateFieldValues({
							updateName: "measure",
							key: "DataType",
							value: data.dataType,
							recordKey: record.key,
							isHierarchyChild: record.isHierarchyChild,
							hierarchyKey: record.parentKey,
						}),
					);
				},
			})),
		},
		{
			label: translate("common:FORMAT"),
			key: "Format",
			children: (
				buildCubeMeasureFormats({ dispatch, record })[dataType] || []
			).map((ele) => ({
				label: ele.value,
				key: ele.value,
				onClick: ele.callBack,
			})),
		},
	];
}

const getSemanticDraftFromRecord = (record, variant = 'cube') => {
	const draft = getCubeFieldSemanticTextFields(variant).reduce((acc, { fieldName }) => {
		acc[fieldName] = record[fieldName] ?? '';
		return acc;
	}, {});
	if (variant === 'agent') {
		draft.semanticType = record.semanticType ?? '';
		if (record.measure?.isMeasureCheck) {
			draft.grain = record.grain ?? '';
			draft.direction = record.direction ?? '';
			draft.additivity = record.additivity ?? '';
		}
		getAgentAiContextFields().forEach(({ fieldName }) => {
			draft[fieldName] = record[fieldName] ?? '';
		});
	}
	return draft;
};

const renderSemanticTextField = ({
	fieldName,
	label,
	tooltipLabel,
	placeholder,
	draft,
	onDraftChange,
	disabled,
	clearFieldTooltip,
	showLabel = true,
	className = "",
	autoSize = { minRows: 1, maxRows: 5 },
}) => (
	<div key={fieldName} className={`cube-field-semantic-field ${className}`.trim()}>
		{showLabel ? (
			<div className="cube-field-semantic-field-label-row">
				<CubeFieldSemanticLabel label={label} tooltipLabel={tooltipLabel} />
				{!disabled && draft[fieldName] && (
					<Tooltip title={clearFieldTooltip} placement={getRtlPlacement("right", i18n.language)}>
						<CloseOutlined
							style={{ fontSize: 10 }}
							onClick={(e) => {
								e.stopPropagation();
								onDraftChange({ ...draft, [fieldName]: '' });
							}}
						/>
					</Tooltip>
				)}
			</div>
		) : null}
		<TextArea
			className="cube-field-semantic-textarea"
			disabled={disabled}
			value={draft[fieldName] ?? ''}
			placeholder={placeholder}
			autoSize={autoSize}
			onChange={(e) =>
				onDraftChange({ ...draft, [fieldName]: e.target.value })
			}
		/>
	</div>
);

function getAgentFieldPreview(value, emptyLabel = "Add") {
	const trimmed = (value ?? "").trim();
	if (!trimmed) {
		return { text: emptyLabel, isEmpty: true };
	}
	return {
		text: trimmed.length > 22 ? `${trimmed.slice(0, 22)}…` : trimmed,
		isEmpty: false,
	};
}

function getAgentTextEditorPosition(
	rowEl,
	editorHeight = 70,
	editorWidth = null,
) {
	const gap = 8;
	const minWidth = 200;
	const minHeight = 54;
	const viewportPad = 8;
	const panelChromeHeight = 42;
	const rect = rowEl.getBoundingClientRect();
	const viewportWidth = window.innerWidth;
	const viewportHeight = window.innerHeight;

	const spaceRight = Math.max(0, viewportWidth - rect.right - gap - viewportPad);
	const spaceLeft = Math.max(0, rect.left - gap - viewportPad);
	const openLeftward = isRtlLanguage()
		? spaceLeft >= minWidth || spaceLeft >= spaceRight
		: spaceRight < minWidth && spaceLeft > spaceRight;
	const maxWidth = Math.max(minWidth, openLeftward ? spaceLeft : spaceRight);
	const preferredWidth =
		editorWidth == null
			? Math.min(maxWidth, Math.max(minWidth, Math.round(viewportWidth * 0.22)))
			: editorWidth;
	const panelWidth = Math.min(Math.max(preferredWidth, minWidth), maxWidth);

	let left = openLeftward
		? Math.max(viewportPad, rect.left - panelWidth - gap)
		: rect.right + gap;
	if (!openLeftward && left + panelWidth > viewportWidth - viewportPad) {
		left = Math.max(viewportPad, viewportWidth - viewportPad - panelWidth);
	}

	const spaceBelow = viewportHeight - rect.top - viewportPad;
	const spaceAbove = rect.bottom - viewportPad;
	const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;
	const availableHeight = Math.max(96, openUpward ? spaceAbove : spaceBelow);
	const textareaMaxHeight = Math.max(minHeight, availableHeight - panelChromeHeight);
	const panelHeight = Math.min(
		editorHeight + panelChromeHeight,
		availableHeight,
	);
	const top = openUpward
		? Math.max(viewportPad, rect.bottom - panelHeight)
		: Math.max(viewportPad, rect.top);

	return {
		top,
		left,
		width: panelWidth,
		maxWidth,
		maxHeight: availableHeight,
		textareaMaxHeight,
		openUpward,
		openLeftward,
		minWidth,
		minHeight,
		viewportPad,
		panelChromeHeight,
	};
}

export function AgentRightSubmenuTextField({
	fieldKey,
	label,
	tooltipLabel,
	value,
	placeholder,
	disabled,
	clearFieldTooltip,
	onChange,
	openKey = null,
	onOpenKeyChange,
}) {
	const { t } = useTranslation();
	const open = openKey === fieldKey;
	const [panelStyle, setPanelStyle] = useState(null);
	const [editorHeight, setEditorHeight] = useState(70);
	const [editorWidth, setEditorWidth] = useState(null);
	const rowRef = useRef(null);
	const panelRef = useRef(null);
	const textAreaRef = useRef(null);
	const isResizingRef = useRef(false);
	const preview = getAgentFieldPreview(value, t("common:ADD"));
	const stop = (e) => e.stopPropagation();

	const setOpen = (nextOpen) => {
		if (!onOpenKeyChange) {
			return;
		}
		onOpenKeyChange(nextOpen ? fieldKey : null);
	};

	const syncPanelPosition = () => {
		if (!rowRef.current) {
			return;
		}
		const nextStyle = getAgentTextEditorPosition(
			rowRef.current,
			editorHeight,
			editorWidth,
		);
		setPanelStyle(nextStyle);
		if (editorWidth == null) {
			setEditorWidth(nextStyle.width);
		}
	};

	const syncTextAreaHeight = () => {
		const textArea =
			textAreaRef.current?.resizableTextArea?.textArea ||
			textAreaRef.current;
		if (!textArea || !panelStyle) {
			return;
		}
		const contentHeight = Math.max(textArea.scrollHeight, 54);
		setEditorHeight((currentHeight) =>
			Math.min(
				Math.max(contentHeight, currentHeight),
				panelStyle.textareaMaxHeight,
			),
		);
	};

	const openEditor = () => {
		if (disabled) {
			return;
		}
		syncPanelPosition();
		setOpen(true);
	};

	const closeEditor = () => {
		if (isResizingRef.current) {
			return;
		}
		setOpen(false);
	};

	useLayoutEffect(() => {
		if (!open) {
			return undefined;
		}
		syncPanelPosition();
		const frame = requestAnimationFrame(() => {
			syncTextAreaHeight();
			const textArea =
				textAreaRef.current?.resizableTextArea?.textArea ||
				textAreaRef.current;
			if (!textArea || typeof textArea.setSelectionRange !== "function") {
				return;
			}
			const len = String(textArea.value ?? "").length;
			textArea.focus();
			textArea.setSelectionRange(len, len);
		});
		const onReposition = () => {
			syncPanelPosition();
			requestAnimationFrame(syncTextAreaHeight);
		};
		window.addEventListener("resize", onReposition);
		window.addEventListener("scroll", onReposition, true);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("resize", onReposition);
			window.removeEventListener("scroll", onReposition, true);
		};
	}, [open, editorHeight, editorWidth]);

	useEffect(() => {
		if (!open) {
			return undefined;
		}
		requestAnimationFrame(syncTextAreaHeight);
	}, [open, value, editorHeight]);

	useEffect(() => {
		if (!open) {
			return undefined;
		}
		const onPointerDown = (e) => {
			if (isResizingRef.current) {
				return;
			}
			const target = e.target;
			if (panelRef.current?.contains(target) || rowRef.current?.contains(target)) {
				return;
			}
			setOpen(false);
		};
		document.addEventListener("mousedown", onPointerDown, true);
		return () => document.removeEventListener("mousedown", onPointerDown, true);
	}, [open]);

	useEffect(() => {
		if (!open) {
			return undefined;
		}
		const closeIfTriggerGone = () => {
			const el = rowRef.current;
			if (!el || !document.body.contains(el) || el.getClientRects().length === 0) {
				setOpen(false);
			}
		};
		const intervalId = window.setInterval(closeIfTriggerGone, 150);
		return () => window.clearInterval(intervalId);
	}, [open]);

	const onResizeMouseDown = (e) => {
		stop(e);
		e.preventDefault();
		if (!panelRef.current) {
			return;
		}
		isResizingRef.current = true;
		const panelRect = panelRef.current.getBoundingClientRect();
		const growsUpward = Boolean(panelStyle?.openUpward);
		const growsLeftward = Boolean(panelStyle?.openLeftward);
		const viewportPad = panelStyle?.viewportPad ?? 8;
		const minWidth = panelStyle?.minWidth ?? 200;
		const minHeight = panelStyle?.minHeight ?? 54;
		const panelChromeHeight = panelStyle?.panelChromeHeight ?? 42;
		const fixedLeft = panelRect.left;
		const fixedRight = panelRect.right;
		const fixedTop = panelRect.top;
		const fixedBottom = panelRect.bottom;

		const onMove = (moveEvent) => {
			const viewportWidth = window.innerWidth;
			const viewportHeight = window.innerHeight;

			let nextLeft = fixedLeft;
			let nextWidth;
			if (growsLeftward) {
				const minLeft = viewportPad;
				const maxLeft = fixedRight - minWidth;
				nextLeft = Math.min(maxLeft, Math.max(minLeft, moveEvent.clientX));
				nextWidth = fixedRight - nextLeft;
			} else {
				const maxRight = viewportWidth - viewportPad;
				const nextRight = Math.min(
					maxRight,
					Math.max(fixedLeft + minWidth, moveEvent.clientX),
				);
				nextWidth = nextRight - fixedLeft;
			}

			let nextTop = fixedTop;
			let nextHeight;
			if (growsUpward) {
				const minTop = viewportPad;
				const maxTop = fixedBottom - minHeight - panelChromeHeight;
				nextTop = Math.min(maxTop, Math.max(minTop, moveEvent.clientY));
				nextHeight = Math.max(
					minHeight,
					fixedBottom - nextTop - panelChromeHeight,
				);
			} else {
				const maxBottom = viewportHeight - viewportPad;
				const nextBottom = Math.min(
					maxBottom,
					Math.max(fixedTop + minHeight + panelChromeHeight, moveEvent.clientY),
				);
				nextHeight = Math.max(
					minHeight,
					nextBottom - fixedTop - panelChromeHeight,
				);
			}

			setEditorWidth(nextWidth);
			setEditorHeight(nextHeight);
			setPanelStyle((prev) =>
				prev
					? {
							...prev,
							left: nextLeft,
							top: nextTop,
							width: nextWidth,
							maxWidth: growsLeftward
								? fixedRight - viewportPad
								: viewportWidth - viewportPad - fixedLeft,
							textareaMaxHeight: Math.max(
								minHeight,
								(growsUpward
									? fixedBottom - viewportPad
									: viewportHeight - viewportPad - fixedTop) - panelChromeHeight,
							),
					  }
					: prev,
			);
		};

		const endResize = () => {
			isResizingRef.current = false;
			window.removeEventListener("mousemove", onMove);
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("mouseup", endResize);
			window.removeEventListener("pointerup", endResize);
		};
		window.addEventListener("mousemove", onMove);
		window.addEventListener("pointermove", onMove);
		window.addEventListener("mouseup", endResize);
		window.addEventListener("pointerup", endResize);
	};

	return (
		<div className="cube-agent-accordion-field" data-field={fieldKey}>
			<div
				ref={rowRef}
				className={`cube-agent-format-menu-row cube-agent-text-submenu-row${
					open ? " is-open" : ""
				}`}
				onClick={(e) => {
					stop(e);
					if (open) {
						closeEditor();
					} else {
						openEditor();
					}
				}}
				onMouseDown={stop}
				role="button"
				tabIndex={0}
				aria-expanded={open}
				onKeyDown={(e) => {
					if (e.key === "Enter" || e.key === " ") {
						e.preventDefault();
						stop(e);
						if (open) {
							closeEditor();
						} else {
							openEditor();
						}
					}
				}}
			>
				<span className="cube-agent-accordion-label">
					<CubeFieldSemanticLabel
						label={label}
						tooltipLabel={tooltipLabel}
					/>
				</span>
					<span className="cube-agent-format-trigger">
						<span
							className={`cube-agent-format-value${
								preview.isEmpty ? " cube-agent-format-value--empty" : ""
							}`}
						>
							{preview.text}
						</span>
						{open ? (
							<DownOutlined className="cube-agent-format-arrow" />
						) : (
							<RightOutlined className="cube-agent-format-arrow" />
						)}
					</span>
			</div>
			{open && panelStyle
				? createPortal(
						<div
							ref={panelRef}
							className={`cube-agent-text-submenu-panel cube-agent-text-submenu-panel--fixed${
								!disabled && (value ?? "").trim()
									? " cube-agent-text-submenu-panel--has-clear"
									: ""
							}`}
							style={{
								top: panelStyle.top,
								left: panelStyle.left,
								width: panelStyle.width,
								maxHeight: panelStyle.maxHeight,
							}}
							onClick={stop}
							onMouseDown={stop}
						>
							{!disabled && (value ?? "").trim() ? (
								<div className="cube-agent-accordion-editor-toolbar">
									<span />
									<Tooltip title={clearFieldTooltip} placement="top">
										<CloseOutlined
											className="cube-agent-accordion-clear"
											onClick={(e) => {
												stop(e);
												onChange("");
											}}
										/>
									</Tooltip>
								</div>
							) : null}
							<TextArea
								key={`${fieldKey}-editor`}
								ref={textAreaRef}
								className="cube-agent-text-submenu-textarea"
								disabled={disabled}
								value={value ?? ""}
								placeholder={placeholder}
								rows={2}
								autoFocus
								style={{
									height: editorHeight,
									maxHeight: panelStyle.textareaMaxHeight,
								}}
								onChange={(e) => {
									onChange(e.target.value);
									requestAnimationFrame(syncTextAreaHeight);
								}}
							/>
							<span
								className={`cube-agent-text-resize-handle${
									panelStyle.openUpward
										? " cube-agent-text-resize-handle--upward"
										: ""
								}${
									panelStyle.openLeftward
										? " cube-agent-text-resize-handle--leftward"
										: ""
								}`}
								onMouseDown={onResizeMouseDown}
								onPointerDown={onResizeMouseDown}
								role="presentation"
							/>
						</div>,
						document.body,
				  )
				: null}
		</div>
	);
}

export function AgentAiContextTree({
	draft,
	onDraftChange,
	disabled,
	clearFieldTooltip,
	openKey,
	onOpenKeyChange,
	fields,
}) {
	const { t } = useTranslation();
	const aiFields = fields || getAgentAiContextFields(t);
	const [rootExpanded, setRootExpanded] = useState(false);

	return (
		<div className="cube-field-ai-context-tree">
			<div
				className="cube-field-ai-context-tree-root"
				role="button"
				tabIndex={0}
				aria-expanded={rootExpanded}
				onClick={(e) => {
					e.stopPropagation();
					setRootExpanded((prev) => !prev);
				}}
				onKeyDown={(e) => {
					if (e.key === "Enter" || e.key === " ") {
						e.preventDefault();
						e.stopPropagation();
						setRootExpanded((prev) => !prev);
					}
				}}
			>
				<span className="cube-field-ai-context-tree-caret">
					{rootExpanded ? <CaretDownOutlined /> : <CaretRightOutlined />}
				</span>
				<span className="cube-agent-menu-group-label">{t("cube:AI_CONTEXT")}</span>
				<CubeFieldSemanticLabel label="AI Context" hideLabel />
			</div>
			{rootExpanded ? (
				<div className="cube-field-ai-context-tree-children">
					{aiFields.map((field) => (
						<AgentRightSubmenuTextField
							key={field.fieldName}
							fieldKey={field.fieldName}
							label={field.label}
							tooltipLabel={field.tooltipLabel || field.label}
							value={draft[field.fieldName] ?? ""}
							placeholder={field.placeholder}
							disabled={disabled}
							clearFieldTooltip={clearFieldTooltip}
							openKey={openKey}
							onOpenKeyChange={onOpenKeyChange}
							onChange={(nextValue) =>
								onDraftChange({
									...draft,
									[field.fieldName]: nextValue,
								})
							}
						/>
					))}
				</div>
			) : null}
		</div>
	);
}

function CubeFieldSemanticMenuPanel({
  draft,
  onDraftChange,
  disabled = false,
  dispatch,
  record,
  menuVisible = true,
  agentRoleMenu = null,
  semanticTypeOptions,
}) {
  const { t } = useTranslation();
  const { variant } = useCubeEditorBindings();
  const clearFieldTooltip = getCubeEditorTooltipText("Clear field values", variant, t);
  const stopMenuEvent = (e) => e.stopPropagation();
  const [openKey, setOpenKey] = useState(null);

  useEffect(() => {
    if (!menuVisible) {
      setOpenKey(null);
    }
  }, [menuVisible]);

  if (variant !== "agent") {
    return (
      <div
        className="cube-field-semantic-menu-panel"
        onClick={stopMenuEvent}
        onMouseDown={stopMenuEvent}
        onKeyDown={stopMenuEvent}
      >
        {getCubeFieldSemanticTextFields(variant, t).map((field) =>
          renderSemanticTextField({
            ...field,
            draft,
            onDraftChange,
            disabled,
            clearFieldTooltip,
          }),
        )}
      </div>
    );
  }

  const textFields = getCubeFieldSemanticTextFields("agent", t);

  return (
    <div
      className="cube-field-semantic-menu-panel cube-field-semantic-menu-panel--agent"
      onClick={stopMenuEvent}
      onMouseDown={stopMenuEvent}
      onKeyDown={stopMenuEvent}
    >
      <div className="cube-agent-field-details">
        {textFields.map((field) => (
          <AgentRightSubmenuTextField
            key={field.fieldName}
            fieldKey={field.fieldName}
            label={field.label}
            tooltipLabel={field.tooltipLabel || field.label}
            value={draft[field.fieldName] ?? ""}
            placeholder={field.placeholder}
            disabled={disabled}
            clearFieldTooltip={clearFieldTooltip}
            openKey={openKey}
            onOpenKeyChange={setOpenKey}
            onChange={(nextValue) =>
              onDraftChange({
                ...draft,
                [field.fieldName]: nextValue,
              })
            }
          />
        ))}
        {agentRoleMenu ? (
          <>
            <AgentSemanticTypeSubmenuRow
              label={<CubeFieldSemanticLabel label={t("cube:SEMANTIC_TYPE")} tooltipLabel="Semantic Type" />}
              disabled={disabled}
              value={draft.semanticType ?? ""}
              clearFieldTooltip={clearFieldTooltip}
              openKey={openKey}
              onOpenKeyChange={setOpenKey}
              onChange={(nextValue) => {
                const nextDraft = { ...draft, semanticType: nextValue || "" };
                onDraftChange(nextDraft);
                if (dispatch && record) {
                  commitCubeFieldSemanticDraft({
                    dispatch,
                    record,
                    draft: nextDraft,
                    variant,
                    semanticTypeOptions,
                  });
                }
              }}
            />
            {(agentRoleMenu.formatItems || []).map((item) => (
              <AgentRightSubmenuDropdown
                key={item.key}
                itemKey={item.itemKey}
                label={item.label}
                selectedValue={item.selectedValue}
                menu={item.menu}
                openKey={openKey}
                onOpenKeyChange={setOpenKey}
              />
            ))}
          </>
        ) : null}
        {record?.measure?.isMeasureCheck ? (
          <>
            <AgentRightSubmenuTextField
              fieldKey="measure-grain"
              label={t("cube:GRAIN")}
              tooltipLabel="Measurement Grain"
              value={draft.grain ?? ""}
              placeholder={t("cube:GRAIN_PLACEHOLDER")}
              disabled={disabled}
              clearFieldTooltip={clearFieldTooltip}
              openKey={openKey}
              onOpenKeyChange={setOpenKey}
              onChange={(nextValue) =>
                onDraftChange({
                  ...draft,
                  grain: nextValue,
                })
              }
            />
            <AgentRightSubmenuDropdown
              itemKey="measure-direction"
              label={t("cube:DIRECTION")}
              tooltip={t("cube:DIRECTION_TOOLTIP")}
              selectedValue={
                draft.direction && DIRECTION_LABEL_KEYS[draft.direction]
                  ? t(DIRECTION_LABEL_KEYS[draft.direction])
                  : draft.direction || t("common:NONE")
              }
              menu={
                <Menu
                  selectedKeys={[draft.direction].filter(Boolean)}
                  onClick={({ key }) => {
                    const nextVal = key === "__clear__" ? "" : key;
                    const nextDraft = { ...draft, direction: nextVal };
                    onDraftChange(nextDraft);
                    if (dispatch && record) {
                      commitCubeFieldSemanticDraft({
                        dispatch,
                        record,
                        draft: nextDraft,
                        variant,
                        semanticTypeOptions,
                      });
                    }
                  }}
                  items={[
                    { key: "__clear__", label: t("cube:NONE_OPTION") },
                    { key: "neutral", label: t("cube:DIRECTION_NEUTRAL") },
                    { key: "positive", label: t("cube:DIRECTION_POSITIVE") },
                    { key: "negative", label: t("cube:DIRECTION_NEGATIVE") },
                  ]}
                />
              }
              openKey={openKey}
              onOpenKeyChange={setOpenKey}
            />
            <AgentRightSubmenuDropdown
              itemKey="measure-additivity"
              label={t("cube:ADDITIVITY")}
              tooltip={t("cube:ADDITIVITY_TOOLTIP")}
              selectedValue={
                draft.additivity && ADDITIVITY_LABEL_KEYS[draft.additivity]
                  ? t(ADDITIVITY_LABEL_KEYS[draft.additivity])
                  : draft.additivity || t("common:NONE")
              }
              menu={
                <Menu
                  selectedKeys={[draft.additivity].filter(Boolean)}
                  onClick={({ key }) => {
                    const nextVal = key === "__clear__" ? "" : key;
                    const nextDraft = { ...draft, additivity: nextVal };
                    onDraftChange(nextDraft);
                    if (dispatch && record) {
                      commitCubeFieldSemanticDraft({
                        dispatch,
                        record,
                        draft: nextDraft,
                        variant,
                        semanticTypeOptions,
                      });
                    }
                  }}
                  items={[
                    { key: "__clear__", label: t("cube:NONE_OPTION") },
                    { key: "additive", label: t("cube:ADDITIVITY_ADDITIVE") },
                    { key: "semi-additive", label: t("cube:ADDITIVITY_SEMI_ADDITIVE") },
                    { key: "non-additive", label: t("cube:ADDITIVITY_NON_ADDITIVE") },
                  ]}
                />
              }
              openKey={openKey}
              onOpenKeyChange={setOpenKey}
            />
          </>
        ) : null}
      </div>

      {agentRoleMenu ? (
        <AgentRoleMenuTree
          roleLabel={agentRoleMenu.roleLabel}
          childItems={agentRoleMenu.childItems}
          openKey={openKey}
          onOpenKeyChange={setOpenKey}
        />
      ) : null}

      <AgentAiContextTree
        draft={draft}
        onDraftChange={onDraftChange}
        disabled={disabled}
        clearFieldTooltip={clearFieldTooltip}
        openKey={openKey}
        onOpenKeyChange={setOpenKey}
      />
    </div>
  );
}

export function commitCubeFieldSemanticDraft({
	dispatch,
	record,
	draft,
	variant = 'cube',
	semanticTypeOptions,
}) {
	if (record.isHierarchyChild && variant !== 'agent') {
		return;
	}
	const textFields = [
		...getCubeFieldSemanticTextFields(variant),
		...(variant === 'agent' ? getAgentAiContextFields() : []),
	];
	// Avoid double-committing `example` when it appears in both lists (agent path).
	const committed = new Set();
	textFields.forEach(({ fieldName }) => {
		if (committed.has(fieldName)) {
			return;
		}
		committed.add(fieldName);
		const nextValue = draft[fieldName] ?? '';
		const prevValue = record[fieldName] ?? '';
		if (nextValue !== prevValue) {
			dispatch(
				updateFieldValues({
					updateName: fieldName,
					checkVal: nextValue,
					recordKey: record.key,
					isHierarchyChild: record.isHierarchyChild,
					hierarchyKey: record.parentKey,
				}),
			);
		}
	});
	if (variant === 'agent') {
		if (record.measure?.isMeasureCheck) {
			['grain', 'direction', 'additivity'].forEach((fieldName) => {
				const nextVal = draft[fieldName] ?? '';
				const prevVal = record[fieldName] ?? '';
				if (nextVal !== prevVal) {
					dispatch(
						updateFieldValues({
							updateName: fieldName,
							checkVal: nextVal,
							recordKey: record.key,
							isHierarchyChild: record.isHierarchyChild,
							hierarchyKey: record.parentKey,
						}),
					);
				}
			});
		}
		const nextSemanticType = draft.semanticType ?? '';
		const prevSemanticType = record.semanticType ?? '';
		if (nextSemanticType !== prevSemanticType) {
			dispatch(
				updateFieldValues({
					updateName: 'semanticType',
					checkVal: nextSemanticType,
					recordKey: record.key,
					isHierarchyChild: record.isHierarchyChild,
					hierarchyKey: record.parentKey,
				}),
			);
			const nextFormat = getDefaultFormatForSemanticType(
				semanticTypeOptions,
				nextSemanticType,
			);
			if ((record.measure?.Format || '') !== nextFormat) {
				dispatchMeasureFormatUpdate({
					dispatch,
					record,
					formatValue: nextFormat,
				});
			}
		}
	}
}

function buildCubeFieldsMenuItems({
	dispatch,
	record,
	hierarchyData,
	semanticDraft,
	onSemanticDraftChange,
	semanticFieldsDisabled = false,
	variant = "cube",
	menuVisible = true,
	semanticTypeOptions,
	t,
}) {
	const translate = getTranslate(t);
	const removeFieldTooltip = getCubeEditorTooltipText("Remove field", variant, translate);
	const removeFromHierarchyTooltip = getCubeEditorTooltipText(
		"Remove from hierarchy",
		variant,
		translate,
	);
	let menu = record.isHierarchy
    ? [
        {
          label: translate("cube:DELETE_WITHOUT_COLUMNS"),
          key: "Delete without columns",
          onClick: () => {
            dispatch(
              modifyHierarchy({
                record,
                step: "deleteHierarchyWithOutColumns",
              }),
            );
          },
        },
        {
          label: translate("cube:DELETE_WITH_COLUMNS"),
          key: "Delete with columns",
          onClick: () => {
            dispatch(
              modifyHierarchy({ record, step: "deleteHierarchyWithColumns" }),
            );
          },
        },
      ]
    : record.isHierarchyChild
    ? [
        {
          label: renderCubeFieldsMenuActionLabel(
            translate("cube:REMOVE_FROM_HIERARCHY"),
            removeFromHierarchyTooltip,
          ),
          key: "Remove from hierarchy",
          onClick: () => {
            dispatch(modifyHierarchy({ record, step: "removeFromHierarchy" }));
          },
        },
        // { item: 'Add to an existing Hierarchy' },
        {
          label: renderCubeFieldsMenuActionLabel(translate("common:DELETE"), removeFieldTooltip),
          key: "deleteFromHierarchy",
          onClick: () => {
            dispatch(modifyHierarchy({ record, step: "deleteFromHierarchy" }));
          },
        },
      ]
    : [
        // {
        // 	label: 'Add to new hierarchy',
        // 	key: 'Add to new hierarchy',
        // 	onClick: () => {
        // 		dispatch(modifyHierarchy({ record, step: 'addToNewHierarchy' }));
        // 	}
        // },
        // { item: 'Add to an existing Hierarchy' },
        {
          label: renderCubeFieldsMenuActionLabel(translate("common:DELETE"), removeFieldTooltip),
          key: "Delete",
          onClick: () => {
            dispatch(modifyHierarchy({ record, step: "deleteRow" }));
          },
        },
      ];

	let agentRoleMenu = null;
	if (variant === "agent" && !record.isHierarchy && !record.isHierarchyChild) {
		const insertAt = Math.min(1, menu.length);
		const isMeasure = Boolean(record.measure?.isMeasureCheck);
		menu.splice(
			insertAt,
			0,
		renderAgentConvertRoleMenuItem({
			dispatch,
			record,
			isMeasure,
			semanticTypeOptions,
			variant,
			t: translate,
		}),
		);
		const formatItems = getAgentMeasureMenuItems({
			dispatch,
			record,
			semanticTypeOptions,
			t: translate,
		});
		agentRoleMenu = isMeasure
			? {
					roleLabel: translate("cube:MEASURE"),
					formatItems,
					childItems: [
						...getAgentAggregationMenuItems({ dispatch, record, t: translate }),
					],
				}
			: {
					roleLabel: translate("cube:DIMENSION"),
					formatItems,
					childItems: [
						...getAgentSortMenuItems({ dispatch, record, t: translate }),
					],
				};
	} else if (variant === "agent" && record.isHierarchyChild) {
		agentRoleMenu = {
			roleLabel: translate("cube:DIMENSION"),
			childItems: [
				...getAgentMeasureMenuItems({
					dispatch,
					record,
					semanticTypeOptions,
					t: translate,
				}),
				...getAgentSortMenuItems({ dispatch, record, t: translate }),
			],
		};
	}

	if (!record.isHierarchy) {
		menu.push({
			key: CUBE_FIELD_SEMANTIC_MENU_KEY,
			label: (
				<CubeFieldSemanticMenuPanel
					draft={semanticDraft}
					onDraftChange={onSemanticDraftChange}
					disabled={semanticFieldsDisabled}
					dispatch={dispatch}
					record={record}
					menuVisible={menuVisible}
					agentRoleMenu={agentRoleMenu}
					semanticTypeOptions={semanticTypeOptions}
				/>
			),
		});
	}
	if (
		!record.isHierarchyChild &&
		!record.measure?.isMeasureCheck &&
		(record.isHierarchy || record.isDimensionCheck)
	) {
		// if (record.measure.isMeasureCheck) {
		// 	menu.shift();
		// }
		// let isHierarchy = record.isHierarchy;
		let existingHierarchyChildren = hierarchyData.hierarchyList.reduce((acc, ele) => {
			if(ele.hierarchyName !== record.fields) {
				acc.push({
					label: (
						<span className="cube-fields-menu-action-label">
							{ele.hierarchyName}
						</span>
					),
					key: ele.hierarchyKey,
					className: "cube-fields-menu-hierarchy-option",
					onClick: () => {
						dispatch(
							modifyHierarchy({
								selectedHierarchy: ele.hierarchyName,
								record,
								step: 'addToExistingHierarchy'
							})
						);
					},
				});
			}
			return acc;
		}, [])
		if (hierarchyData.isHierarchyPresent && (record.isDimensionCheck || record.isHierarchy) && existingHierarchyChildren.length) {
			const hierarchyMenu = (
				<Menu
					className="cube-agent-format-submenu"
					items={existingHierarchyChildren}
				/>
			);
			const hierarchyTooltip = getCubeEditorTooltipText(
				"Add to an existing Hierarchy",
				variant,
				translate,
			);
			menu.splice(1, 0, {
				key: "Add to an existing Hierarchy",
				className: "cube-fields-menu-hierarchy-item",
				label: (
					<AgentRightSubmenuDropdown
						itemKey="add-to-existing-hierarchy"
						label={translate("cube:ADD_TO_EXISTING_HIERARCHY")}
						tooltip={hierarchyTooltip}
						menu={hierarchyMenu}
					/>
				),
			});
		}
	}
	return menu;
}

export function CubeFieldsMenu({
	dispatch,
	record,
	hierarchyData,
	semanticCommitsRef,
	menuVisible = true,
	semanticTypeOptions,
}) {
	const { t } = useTranslation();
	const { variant } = useCubeEditorBindings();
	const semanticDraftRef = useRef(getSemanticDraftFromRecord(record, variant));
	const [semanticDraft, setSemanticDraft] = useState(() => semanticDraftRef.current);

	const updateSemanticDraft = (nextDraft) => {
		semanticDraftRef.current = nextDraft;
		setSemanticDraft(nextDraft);
	};

	useEffect(() => {
		const nextDraft = getSemanticDraftFromRecord(record, variant);
		semanticDraftRef.current = nextDraft;
		setSemanticDraft(nextDraft);
	}, [
		record.key,
		record.parentKey,
		record.isHierarchyChild,
		record.semanticType,
		variant,
		...getCubeFieldSemanticTextFields(variant).map(({ fieldName }) => record[fieldName]),
		...(variant === "agent"
			? getAgentAiContextFields().map(({ fieldName }) => record[fieldName])
			: []),
	]);

	useEffect(() => {
		if (!semanticCommitsRef) {
			return undefined;
		}
		const commitDraft = () => {
			commitCubeFieldSemanticDraft({
				dispatch,
				record,
				draft: semanticDraftRef.current,
				variant,
			});
		};
		semanticCommitsRef.current.set(record.key, commitDraft);
		return () => {
			semanticCommitsRef.current.delete(record.key);
		};
	}, [semanticCommitsRef, dispatch, record, variant]);

	const handleMenuClick = (e) => {
		const isMeasureFormatPick = String(e.key || "").startsWith(
			"measure-format-",
		);
		// Keep Format submenu usable; don't close when picking a format value
		if (
			!CUBE_FIELD_MENU_TEXT_KEYS.includes(e.key) &&
			e.key !== "deleteFromHierarchy" &&
			e.key !== "agent-measure-format" &&
			e.key !== "Add to an existing Hierarchy" &&
			!isMeasureFormatPick
		) {
			commitCubeFieldSemanticDraft({
				dispatch,
				record,
				draft: semanticDraftRef.current,
				variant,
			});
			dispatch(
				updateFieldValues({
					updateName: "fieldsDropdownOpen",
					checkVal: false,
					recordKey: record.key,
					isHierarchyChild: record.isHierarchyChild,
					hierarchyKey: record.parentKey,
				}),
			);
		}
	};

	const menu = buildCubeFieldsMenuItems({
		dispatch,
		record,
		hierarchyData,
		semanticDraft,
		onSemanticDraftChange: updateSemanticDraft,
		variant,
		menuVisible,
		semanticTypeOptions,
		t,
	});

	return (
		<Menu
			className="cube-fields-context-menu"
			onClick={handleMenuClick}
			items={menu}
			selectedKeys={[]}
		/>
	);
}

export const cubeFieldsMenu = (props) => <CubeFieldsMenu {...props} />;

export const cubeSortMenu = ({ dispatch, record, t }) => {
	const menu = getCubeSortMenuItems({ dispatch, record, t });
	return <Menu selectedKeys={[ record.sort.value ]} items={menu} />;
};

export const cubeMeasureMenu = ({ dispatch, record, t }) => {
	const menu = getCubeMeasureMenuItems({ dispatch, record, t });
	return (
		<Menu
			selectedKeys={[record.measure?.Format, record.measure?.DataType].filter(Boolean)}
			items={menu}
		/>
	);
};

export const cubeAggregationMenu = ({ dispatch, record, hierarchyData, t }) => {
	const menu = getCubeAggregationMenuItems({ dispatch, record, t });
	return <Menu selectedKeys={[ record.aggregation.value ]} items={menu} />;
};

// export const handleCubeEditorHeader = ({ dispatch, cubeFieldsDataBackup, cubeFieldsData }) => ({
// 	initial: {
// 		firstCallBack: () => {
// 			dispatch(setCubeState('Schedule'));
// 			dispatch(setCubeFieldsData({ mode: 'reset' }));
// 			// dispatch(setCubeFieldsDataBackup(cubeFieldsData));
// 		},
// 		secondCallBack: () => {
// 			dispatch(setCubeState('Add New'));
// 		}
// 	},
// 	Schedule: {
// 		firstCallBack: () => {
// 			// dispatch(setCubeTableDeleteKeys('reset'));
// 			// cubeFieldsData: {
// 			// 	title: '',
// 			// 	children: [],
// 			// 	key: '',
// 			// 	hierarchyData: { isHierarchyPresent: false, hierarchyList: [] }
// 			// }
// 			dispatch(
// 				setCubeInintialList({
// 					// mode: 'edit',
// 					key: uuidv4(),
// 					timeStamp: moment(new Date()).format('MM/DD/YYYY LTS'),
// 					cubeFieldsData: { ...cubeFieldsDataBackup, title: cubeFieldsData.title, key: cubeFieldsData.key }
// 				})
// 			);
// 			dispatch(setCubeState('initial'));
// 			dispatch(setCubeMode('normal'));
// 		},
// 		secondCallBack: () => {
// 			dispatch(setCubeTableMode());
// 		}
// 	}
// });

// export const cubeList = {};

import {
	FolderAddOutlined,
	RetweetOutlined,
	DeleteOutlined,
	UploadOutlined,
	SnippetsOutlined,
	DownloadOutlined,
	SelectOutlined,
	ArrowRightOutlined,
	FileTextOutlined,
	EditFilled,
	TableOutlined,
	BarChartOutlined,
	PictureOutlined,
	EditOutlined,
	SaveOutlined,
	ShareAltOutlined,
	FileOutlined,
	CloudDownloadOutlined,
	CopyOutlined,
	ScissorOutlined,
	ImportOutlined,
	FileImageOutlined,
} from '@ant-design/icons';
import HIIcon from '../../components/common/icons/hi-icons';
import { routesUrl, roleTypes } from '../../app/constants';
import { CustomIcon } from '../common/custom-icons/CustomIcon';
const { metadataUrl, helicalReportUrl, dashboardDesignerUrl, cubeUrl, instantBIUrl, cannedReportsUrl, agentUrl } = routesUrl;
const { roleAdmin, roleUser, roleViewer, roledownload } = roleTypes;

export const AGENT_INTERACT_ACTION = 'interact';

export const modeTypes = {
	NEW_WINDOW_MODE: 'newWindow',
	MAIN_WINDOW_MODE: 'open'
};

const filterByOptions = [
	{
		value: 'efw',
		label: 'Report',
		labelKey: 'fileBrowser:FILTER_REPORT',
		icon: <FileOutlined />
	},
	{
		value: 'efwsr',
		label: 'Saved Report',
		labelKey: 'fileBrowser:FILTER_SAVED_REPORT',
		icon: <SaveOutlined />
	},
	// {
	//   value: "report",
	//   label: "Adhoc Report",
	//   icon: "line-chart",
	// },
	{
		value: 'hr',
		label: 'Helical Report',
		labelKey: 'fileBrowser:FILTER_HELICAL_REPORT',
		icon: <BarChartOutlined />
	},
	{
		value: 'efwce',
		label: 'Community Report',
		labelKey: 'fileBrowser:FILTER_COMMUNITY_REPORT',
		icon: <EditFilled />
	},
	{
		value: 'hcr',
		label: 'Canned Report',
		labelKey: 'fileBrowser:FILTER_CANNED_REPORT',
		icon: <FileTextOutlined />
	},
	{
		value: 'efwdd',
		label: 'Dashboard Designer',
		labelKey: 'fileBrowser:FILTER_DASHBOARD_DESIGNER',
		icon: <PictureOutlined />
	},
	{
		value: 'metadata',
		label: 'Metadata',
		labelKey: 'fileBrowser:FILTER_METADATA',
		icon: <TableOutlined />
	},
	{
		value: 'efwresult',
		label: 'Result',
		labelKey: 'fileBrowser:FILTER_RESULT',
		icon: <CloudDownloadOutlined />
	},
	{
		value: 'cube',
		label: 'Cube',
		labelKey: 'fileBrowser:FILTER_CUBE',
		icon: <CustomIcon name="Cube" />
	},
	{
		value: 'instant',
		label: 'Instant',
		labelKey: 'fileBrowser:FILTER_INSTANT',
		icon: <HIIcon name="hi-instant-bi-svg" />
	},
	{
		value: 'image',
		label: 'Image',
		labelKey: 'fileBrowser:FILTER_IMAGE',
		icon: <FileImageOutlined />
	},
	{
		value: 'model',
		label: 'Semantic Model',
		labelKey: 'fileBrowser:FILTER_SEMANTIC_MODEL',
		icon: <CustomIcon name="Cube" />
	}
];

const defaultUnknownExtensionIcon = <FileOutlined />;
const getFilterOptionsForExtensions = (fileExtensions, extensionOptions = null) => {
	let extensions;
	if (fileExtensions?.length) {
		extensions = [ ...fileExtensions ];
	} else if (extensionOptions?.length) {
		extensions = [ ...extensionOptions ];
	} else {
		extensions = filterByOptions.map((op) => op.value);
	}
	if (extensionOptions?.length) {
		extensions = extensions.filter((ext) => extensionOptions.includes(ext));
	}
	return extensions.map((ext) => {
		const knownOption = filterByOptions.find((op) => op.value === ext);
		if (knownOption) return knownOption;
		return {
			value: ext,
			label: 'Unknown',
			labelKey: 'fileBrowser:UNKNOWN',
			icon: defaultUnknownExtensionIcon,
			isUnknown: true
		};
	});
};

const getExtensionIcon = (extension) => {
	const knownOption = filterByOptions.find((op) => op.value === extension);
	return knownOption?.icon || defaultUnknownExtensionIcon;
};

const groupByOptions = [
	{
		value: 'none',
		label: 'Default',
		labelKey: 'common:DEFAULT'
	},
	{
		value: 'extension',
		label: 'File Type',
		labelKey: 'fileBrowser:FILE_TYPE'
	}
];

const allContextMenuOptions = [
	{
		id: 'chr',
		name: 'Create Report',
		labelKey: 'fileBrowser:CREATE_REPORT',
		types: [ 'file' ],
		extensions: [ 'metadata', 'cube' ],
		icon: <EditOutlined />,
		disabled: false,
		permission: [ 2, 3, 4, 5 ],
		userRoles: {
			[roleAdmin]: [ 'metadata', 'cube' ],
			[roleUser]: [ 'metadata', 'cube' ],
			[roledownload]: [ 'metadata', 'cube' ]
		}
	},
	{
		id: 'opn',
		name: 'Open',
		labelKey: 'common:OPEN',
		types: [ 'file' ], // mandatory
		icon: <ArrowRightOutlined />,
		extensions: [ 'hr', 'efwdd', 'instant', 'hcr', 'image' ], // optional
		disabled: false,
		permission: [ 2, 3, 4, 5 ],
		userRoles: {
			[roleUser]: [ 'hr', 'efwdd', 'hcr', 'image', 'instant' ],
			[roleAdmin]: [ 'hr', 'efwdd', 'instant', 'hcr', 'image' ]
		}
	},
	{
		id: 'onw',
		name: 'Open in new window',
		labelKey: 'fileBrowser:OPEN_IN_NEW_WINDOW',
		types: [ 'file' ],
		icon: <SelectOutlined rotate={90} />,
		extensions: [ 'hr', 'efwdd', 'instant', 'hcr', 'image' ],
		disabled: false,
		permission: [ 2, 3, 4, 5 ],
		userRoles: {
			[roleUser]: [ 'hr', 'efwdd', 'hcr', 'image', 'instant' ],
			[roleAdmin]: [ 'hr', 'efwdd', 'instant', 'hcr', 'image' ]
		}
	},
	{
		id: 'nwf',
		name: 'New Folder',
		labelKey: 'fileBrowser:NEW_FOLDER',
		types: [ 'folder' ],
		//addFor: ["General"],
		//page: 'adhoc'
		icon: <FolderAddOutlined />,
		disabled: false,
		permission: [ 3, 4, 5 ]
	},
	{
		id: 'edt',
		name: 'Edit',
		labelKey: 'fileBrowser:EDIT',
		types: [ 'file' ],
		icon: <HIIcon name="hi-edit-box" />,
		extensions: [ 'metadata', 'hr', 'efwdd', 'cube', 'instant', 'hcr', 'image', 'model' ],
		disabled: false,
		permission: [ 3, 4, 5 ],
		userRoles: {
			[roleUser]: [ 'hr', 'efwdd', 'hcr', 'image', 'instant', ], // added efwdd dashboard designer edit for user as well  bug id : 6652
			[roleAdmin]: [ 'metadata', 'hr', 'efwdd', 'cube', 'instant', 'hcr', 'image', 'model' ]
		}
	},
	{
		id: 'rnm',
		name: 'Rename',
		labelKey: 'fileBrowser:RENAME',
		types: [ 'folder', 'file' ],
		icon: <RetweetOutlined />,
		disabled: false,
		permission: [ 3, 4, 5 ]
	},
	// {
	// 	id: 'umd',
	// 	name: 'Use this metadata',
	// 	types: [ 'file' ],
	// 	extensions: [ 'metadata' ],
	// 	icon: <EditOutlined />,
	// 	disabled: true,
	// 	permission: [ 1, 3, 4, 5 ]
	// },
	{
		id: 'dlt',
		name: 'Delete',
		labelKey: 'fileBrowser:DELETE',
		types: [ 'folder', 'file' ],
		icon: <DeleteOutlined />,
		disabled: false,
		permission: [ 4, 5 ]
	},
	{
		id: 'imp',
		name: 'Import',
		labelKey: 'fileBrowser:IMPORT',
		types: [ 'folder' ],
		// extensions: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ],
		icon: <ImportOutlined />,
		disabled: false,
		permission: [ 3, 4, 5 ],
		userRoles: [ roleAdmin, roleUser, roledownload, roleViewer ]
		// userRoles: {
		// 	[roleAdmin]: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ],
		// 	[roleUser]: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ],
		// 	[roleViewer]: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ],
		// 	[roledownload]: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ]
		// }
	},
	{
		id: 'exp',
		name: 'Export',
		labelKey: 'fileBrowser:EXPORT',
		types: [ 'folder', 'file' ],
		icon: <DownloadOutlined />,
		disabled: false,
		permission: [ 3, 4, 5 ],
		userRoles: [ roleAdmin ]
	},
	{
		id: 'cpy',
		name: 'Copy',
		labelKey: 'fileBrowser:COPY',
		types: [ 'folder', 'file' ],
		icon: <CopyOutlined />,
		disabled: false,
		permission: [ 2, 3, 4, 5 ],
	},
	{
		id: 'cut',
		name: 'Cut',
		labelKey: 'fileBrowser:CUT',
		types: [ 'folder', 'file' ],
		icon: <ScissorOutlined />,
		disabled: false,
		permission: [ 4, 5 ],
	},
	{
		id: 'pst',
		name: 'Paste',
		labelKey: 'fileBrowser:PASTE',
		types: [ 'folder' ],
		// extensions: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ],
		icon: <SnippetsOutlined />,
		disabled: true,
		permission: [ 3, 4, 5 ],
		// userRoles: {
		// 	[roleAdmin]: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ],
		// 	[roleUser]: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ],
		// 	[roleViewer]: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ],
		// 	[roledownload]: [ 'efw', 'efwsr', 'report', 'hr', 'efwce', 'hcr', 'efwdd', 'efwresult' ]
		// }
	},
	{
		id: 'shr',
		name: 'Share',
		labelKey: 'fileBrowser:SHARE',
		types: [ 'folder', 'file' ],
		icon: <ShareAltOutlined />,
		disabled: false,
		permission: [ 5 ],
		userRoles: [ roleAdmin, roleUser ]
	},
	{
		id: 'shp',
		name: 'Show Properties',
		labelKey: 'fileBrowser:SHOW_PROPERTIES',
		types: [ 'folder', 'file' ],
		icon: <SnippetsOutlined />,
		disabled: false,
		permission: [ 1, 2, 3, 4, 5 ]
	}
];

const tableColumnsConfig = [
	{ label: 'Last Modified', labelKey: 'fileBrowser:LAST_MODIFIED', value: 'lastModified' },
	{ label: 'Path', labelKey: 'fileBrowser:PATH', value: 'path' },
	{ label: 'Extension', labelKey: 'fileBrowser:EXTENSION', value: 'extension' },
	{ label: 'Permission Level', labelKey: 'fileBrowser:PERMISSION_LEVEL', value: 'permissionLevel' }
];

const filtersForRoutes = [
	// {
	//   path: "/adhoc",
	//   filters: ["metadata", "hr"],
	// },
	{
		path: '/datasource',
		filters: [ 'report', 'hr', 'metadata' ]
	},
	{
		path: '/helical-reports',
		filters: [ 'metadata' ]
	},
	{
		path: '/report-ce',
		filters: [ 'efwce' ]
	},
	{
		path: '/helical-reports',
		filters: [ 'metadata' ]
	}
];

const contextMenuEditOptions = [
	{
		extension: 'hr',
		routeTo: helicalReportUrl
	},
	{
		extension: 'metadata',
		routeTo: metadataUrl
	},
	{
		extension: 'efwdd',
		routeTo: dashboardDesignerUrl
	},
	{
		extension: 'cube',
		routeTo: cubeUrl
	},
	{
		extension: 'instant',
		routeTo: instantBIUrl
	},
	{
		extension: 'hcr',
		routeTo: cannedReportsUrl
	},
	{
		extension: 'model',
		routeTo: agentUrl
	}
];

const agentInteractContextMenuOption = {
	id: 'intr',
	name: 'Interact',
	labelKey: 'fileBrowser:INTERACT',
	types: [ 'file' ],
	extensions: [ 'model' ],
	icon: <HIIcon name="hi-instant-bi-svg" />,
	disabled: false,
	permission: [ 2, 3, 4, 5 ],
	userRoles: {
		[roleUser]: [ 'model' ],
		[roleAdmin]: [ 'model' ]
	}
};

export {
	filterByOptions,
	getFilterOptionsForExtensions,
	getExtensionIcon,
	defaultUnknownExtensionIcon,
	groupByOptions,
	allContextMenuOptions,
	agentInteractContextMenuOption,
	tableColumnsConfig,
	filtersForRoutes,
	contextMenuEditOptions
};

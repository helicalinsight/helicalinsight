const navbarItems = [
  {
    key: "hi-navbar-home",
    title: "Home",
    titleKey: "settings:TUTORIAL_HOME_TITLE",
    description: "Click on Home button to access home page of the user.",
    descriptionKey: "settings:TUTORIAL_HOME_DESC",
  },
  {
    key: "hi-navbar-data-sources",
    title: "Data Sources",
    titleKey: "settings:TUTORIAL_DATA_SOURCES_TITLE",
    description: "Use this for connecting to datasource and editing it.",
    descriptionKey: "settings:TUTORIAL_DATA_SOURCES_DESC",
  },
  {
    key: "hi-navbar-metadata",
    title: "Meta Data",
    titleKey: "settings:TUTORIAL_METADATA_NAV_TITLE",
    description:
      "Create metadata from your database with required rows, columns, joins, views and row level / column level data security. This metadata will be used for various reporting purposes.",
    descriptionKey: "settings:TUTORIAL_METADATA_NAV_DESC",
  },
  {
    key: "hi-navbar-agent",
    title: "Semantic Model",
    titleKey: "settings:TUTORIAL_SEMANTIC_MODEL_TITLE",
    description:
      "Build a semantic model on top of your metadata by organizing fields into a Business View of domains and topics, or edit the model directly as JSON. This model powers AI-driven analysis in Instant BI.",
    descriptionKey: "settings:TUTORIAL_SEMANTIC_MODEL_DESC",
  },
  {
    key: "hi-navbar-reports",
    title: "Reports",
    titleKey: "settings:TUTORIAL_REPORTS_TITLE",
    description:
      "Report designer Adhoc interface allows you to drag drop columns from various tables, apply filters, customize the look and feel and thus create entire reports on the fly.",
    descriptionKey: "settings:TUTORIAL_REPORTS_NAV_DESC",
  },
  {
    key: "hi-navbar-dashboard-designer",
    title: "Dashboard Designer",
    titleKey: "settings:TUTORIAL_DASHBOARD_DESIGNER_TITLE",
    description:
      "Dashboard designer you can simply drag the reports that are already created into a canvas and create your own dashboard with customisations. Also you can select multiple reports to form group.",
    descriptionKey: "settings:TUTORIAL_DASHBOARD_DESIGNER_DESC",
  },
  {
    key: "hi-navbar-canned-reports",
    title: "Canned Reports",
    titleKey: "settings:TUTORIAL_CANNED_REPORTS_TITLE",
    description:
      "By using Canned Reports you can create reports with your datasources, parameters.",
    descriptionKey: "settings:TUTORIAL_CANNED_REPORTS_DESC",
  },
  {
    key: "hi-navbar-instant-bi",
    title: "Instant",
    titleKey: "settings:TUTORIAL_INSTANT_NAV_TITLE",
    description:
      "Instant BI lets you ask natural language questions about your data and generate visualizations using AI-powered semantic models.",
    descriptionKey: "settings:TUTORIAL_INSTANT_NAV_DESC",
  },
];

const adminItems = [
  {
    key: "hi-admin-sidebar",
    title: "Discover",
    titleKey: "settings:TUTORIAL_DISCOVER_TITLE",
    description: "Direct tutorial links and usage guides.",
    descriptionKey: "settings:TUTORIAL_DISCOVER_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-file-browser",
    title: "File Browser",
    titleKey: "settings:TUTORIAL_FILE_BROWSER_TITLE",
    description:
      "Click on Filebrowser to perform various operations like open, share, edit, delete etc on various files like reports, dashboards, metadata, export, save result etc.",
    descriptionKey: "settings:TUTORIAL_FILE_BROWSER_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-global-search",
    title: "Search",
    titleKey: "settings:TUTORIAL_GLOBAL_SEARCH_TITLE",
    description: "Search any resource in repository.",
    descriptionKey: "settings:TUTORIAL_GLOBAL_SEARCH_DESC",
    moduleKey: "admin",
  },
  ...navbarItems.map((item) => ({ ...item, moduleKey: "admin" })),
  {
    key: "hi-notifications",
    title: "Notifications",
    titleKey: "settings:TUTORIAL_NOTIFICATIONS_TITLE",
    description: "Click on notification icon to check Notifications.",
    descriptionKey: "settings:TUTORIAL_NOTIFICATIONS_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-tutorial-info",
    title: "Tutorial",
    titleKey: "settings:TUTORIAL_INFO_TITLE",
    description:
      "Click on tutorial icon to get quick overview of the current page you are present.",
    descriptionKey: "settings:TUTORIAL_INFO_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-help",
    title: "Help",
    titleKey: "settings:TUTORIAL_HELP_TITLE",
    description: "Link for training documents, videos and technical guides.",
    descriptionKey: "settings:TUTORIAL_HELP_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-overview",
    title: "Overview",
    titleKey: "settings:TUTORIAL_OVERVIEW_TITLE",
    description: "Overview of various administrative details.",
    descriptionKey: "settings:TUTORIAL_OVERVIEW_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-recycle-bin",
    title: "Recycle Bin",
    titleKey: "settings:TUTORIAL_RECYCLE_BIN_TITLE",
    description: "A recycle bin features allows users to restore deleted files, folder, users or any other resources.",
    descriptionKey: "settings:TUTORIAL_RECYCLE_BIN_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-user-management",
    title: "User Management",
    titleKey: "settings:TUTORIAL_USER_MANAGEMENT_TITLE",
    description:
      "Add / delete/ edit users for various kind of organizations. Admin can add / edit users for only their own organization.",
    descriptionKey: "settings:TUTORIAL_USER_MANAGEMENT_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-system-details",
    title: "System Details",
    titleKey: "settings:TUTORIAL_SYSTEM_DETAILS_TITLE",
    description: "Various system, java and OS related details can be seen by clicking here.",
    descriptionKey: "settings:TUTORIAL_SYSTEM_DETAILS_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-management",
    title: "Management",
    titleKey: "settings:TUTORIAL_MANAGEMENT_TITLE",
    description:
      "The management of the application allows you to control and maintain the overall functionality and performance of the application. This includes tasks such as managing various storages, and import/export.",
    descriptionKey: "settings:TUTORIAL_MANAGEMENT_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-Schedule",
    title: "Schedule",
    titleKey: "settings:TUTORIAL_SCHEDULE_TITLE",
    description:
      "The Schedule section allows you to manage and view your schedule in an easy and intuitive way.",
    descriptionKey: "settings:TUTORIAL_SCHEDULE_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-plugins",
    title: "Plugins",
    titleKey: "settings:TUTORIAL_PLUGINS_TITLE",
    description:
      "The Plugin section allows you to add and manage additional functionality to your system. You can install, activate, deactivate, and delete plugins as needed.",
    descriptionKey: "settings:TUTORIAL_PLUGINS_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-audit",
    title: "Audit",
    titleKey: "settings:TUTORIAL_AUDIT_TITLE",
    description:
      "The Audit section allows you to review existing audit usage details with the same filters, search, export, and navigation behavior as before.",
    descriptionKey: "settings:TUTORIAL_AUDIT_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-instant-bi-admin",
    title: "Instant BI",
    titleKey: "settings:TUTORIAL_INSTANT_BI_ADMIN_TITLE",
    description:
      "Configure Instant BI providers, models, and developer settings.",
    descriptionKey: "settings:TUTORIAL_INSTANT_BI_ADMIN_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-configurations",
    title: "Configurations",
    titleKey: "settings:TUTORIAL_CONFIGURATIONS_TITLE",
    description:
      "Browse and edit System/Admin configuration files. Properties files open as key/value forms; XML and JSON files open as searchable editable trees.",
    descriptionKey: "settings:TUTORIAL_CONFIGURATIONS_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-disk-space",
    title: "Disk Space",
    titleKey: "settings:TUTORIAL_DISK_SPACE_TITLE",
    description: "View and refresh the availaible and free disk space.",
    descriptionKey: "settings:TUTORIAL_DISK_SPACE_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-jvm-memory",
    title: "JVM Memory",
    titleKey: "settings:TUTORIAL_JVM_MEMORY_TITLE",
    description: "View and refresh the details of used, free and maximum JVM memory.",
    descriptionKey: "settings:TUTORIAL_JVM_MEMORY_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-temp-directory",
    title: "Temp Directory",
    titleKey: "settings:TUTORIAL_TEMP_DIRECTORY_TITLE",
    description: "View the details and delete temporary directory.",
    descriptionKey: "settings:TUTORIAL_TEMP_DIRECTORY_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-cache-card",
    title: "Cache",
    titleKey: "settings:TUTORIAL_CACHE_CARD_TITLE",
    description: "Refresh and delete cache memory.",
    descriptionKey: "settings:TUTORIAL_CACHE_CARD_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-cached-reports",
    title: "Cached Reports",
    titleKey: "settings:TUTORIAL_CACHED_REPORTS_TITLE",
    description: "View and delete cached reports.",
    descriptionKey: "settings:TUTORIAL_CACHED_REPORTS_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-data-sources-cached",
    title: "DataSources Cached",
    titleKey: "settings:TUTORIAL_DATA_SOURCES_CACHED_TITLE",
    description: "View and delete the cached datasources.",
    descriptionKey: "settings:TUTORIAL_DATA_SOURCES_CACHED_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-license-details",
    title: "License Details",
    titleKey: "settings:TUTORIAL_LICENSE_DETAILS_TITLE",
    description: "Details of the Helical Insight license currently deployed.",
    descriptionKey: "settings:TUTORIAL_LICENSE_DETAILS_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-logger-settings",
    title: "Logger Settings",
    titleKey: "settings:TUTORIAL_LOGGER_SETTINGS_TITLE",
    description: "View / Change the logger settings from any of the 8 options.",
    descriptionKey: "settings:TUTORIAL_LOGGER_SETTINGS_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-reload-configurations",
    title: "Reload Configurations",
    titleKey: "settings:TUTORIAL_RELOAD_CONFIGURATIONS_TITLE",
    description: "Useful for making configuration changes in respective XML files.",
    descriptionKey: "settings:TUTORIAL_RELOAD_CONFIGURATIONS_DESC",
    moduleKey: "admin",
  },
];

const adminWithOrgItems = [
  {
    key: "hi-admin-sidebar",
    title: "Discover",
    titleKey: "settings:TUTORIAL_DISCOVER_TITLE",
    description: "Direct tutorial links and usage guides.",
    descriptionKey: "settings:TUTORIAL_DISCOVER_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-file-browser",
    title: "File Browser",
    titleKey: "settings:TUTORIAL_FILE_BROWSER_TITLE",
    description:
      "Click on Filebrowser to perform various operations like open, share, edit, delete etc on various files like reports, dashboards, metadata, export, save result etc.",
    descriptionKey: "settings:TUTORIAL_FILE_BROWSER_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-global-search",
    title: "Search",
    titleKey: "settings:TUTORIAL_GLOBAL_SEARCH_TITLE",
    description: "Search any resource in repository.",
    descriptionKey: "settings:TUTORIAL_GLOBAL_SEARCH_DESC",
    moduleKey: "adminWithOrg",
  },
  ...navbarItems.map((item) => ({ ...item, moduleKey: "adminWithOrg" })),
  {
    key: "hi-notifications",
    title: "Notifications",
    titleKey: "settings:TUTORIAL_NOTIFICATIONS_TITLE",
    description: "Click on notification icon to check Notifications.",
    descriptionKey: "settings:TUTORIAL_NOTIFICATIONS_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-tutorial-info",
    title: "Tutorial",
    titleKey: "settings:TUTORIAL_INFO_TITLE",
    description:
      "Click on tutorial icon to get quick overview of the current page you are present.",
    descriptionKey: "settings:TUTORIAL_INFO_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-help",
    title: "Help",
    titleKey: "settings:TUTORIAL_HELP_TITLE",
    description: "Link for training documents, videos and technical guides.",
    descriptionKey: "settings:TUTORIAL_HELP_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-recycle-bin",
    title: "Recycle Bin",
    titleKey: "settings:TUTORIAL_RECYCLE_BIN_TITLE",
    description: "A recycle bin features allows users to restore deleted files, folder, users or any other resources.",
    descriptionKey: "settings:TUTORIAL_RECYCLE_BIN_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-user-management",
    title: "User Management",
    titleKey: "settings:TUTORIAL_USER_MANAGEMENT_TITLE",
    description:
      "Add / delete/ edit users for various kind of organizations. Admin can add / edit users for only their own organization.",
    descriptionKey: "settings:TUTORIAL_USER_MANAGEMENT_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-management",
    title: "Management",
    titleKey: "settings:TUTORIAL_MANAGEMENT_TITLE",
    description:
      "The management of the application allows you to control and maintain the overall functionality and performance of the application. This includes tasks such as managing various storages, and import/export.",
    descriptionKey: "settings:TUTORIAL_MANAGEMENT_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-Schedule",
    title: "Schedule",
    titleKey: "settings:TUTORIAL_SCHEDULE_TITLE",
    description:
      "The Schedule section allows you to manage and view your schedule in an easy and intuitive way.",
    descriptionKey: "settings:TUTORIAL_SCHEDULE_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-plugins",
    title: "Plugins",
    titleKey: "settings:TUTORIAL_PLUGINS_TITLE",
    description:
      "The Plugin section allows you to add and manage additional functionality to your system. You can install, activate, deactivate, and delete plugins as needed.",
    descriptionKey: "settings:TUTORIAL_PLUGINS_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-audit",
    title: "Audit",
    titleKey: "settings:TUTORIAL_AUDIT_TITLE",
    description:
      "The Audit section allows you to review existing audit usage details with the same filters, search, export, and navigation behavior as before.",
    descriptionKey: "settings:TUTORIAL_AUDIT_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-instant-bi-admin",
    title: "Instant BI",
    titleKey: "settings:TUTORIAL_INSTANT_BI_ADMIN_TITLE",
    description:
      "Configure Instant BI providers, models, and developer settings.",
    descriptionKey: "settings:TUTORIAL_INSTANT_BI_ADMIN_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-configurations",
    title: "Configurations",
    titleKey: "settings:TUTORIAL_CONFIGURATIONS_TITLE",
    description:
      "Browse and edit System/Admin configuration files. Properties files open as key/value forms; XML and JSON files open as searchable editable trees.",
    descriptionKey: "settings:TUTORIAL_CONFIGURATIONS_DESC",
    moduleKey: "adminWithOrg",
  },
  {
    key: "hi-license-details",
    title: "License Details",
    titleKey: "settings:TUTORIAL_LICENSE_DETAILS_TITLE",
    description: "Details of the Helical Insight license currently deployed.",
    descriptionKey: "settings:TUTORIAL_LICENSE_DETAILS_DESC",
    moduleKey: "adminWithOrg",
  },
];

const roleUserItems = [
  {
    key: "hi-admin-sidebar",
    title: "Discover",
    titleKey: "settings:TUTORIAL_DISCOVER_TITLE",
    description: "Direct tutorial links and usage guides.",
    descriptionKey: "settings:TUTORIAL_DISCOVER_DESC",
    moduleKey: "roleUser",
  },
  {
    key: "hi-file-browser",
    title: "File Browser",
    titleKey: "settings:TUTORIAL_FILE_BROWSER_TITLE",
    description:
      "Click on Filebrowser to perform various operations like open, share, edit, delete etc on various files like reports, dashboards, metadata, export, save result etc.",
    descriptionKey: "settings:TUTORIAL_FILE_BROWSER_DESC",
    moduleKey: "roleUser",
  },
  {
    key: "hi-global-search",
    title: "Search",
    titleKey: "settings:TUTORIAL_GLOBAL_SEARCH_TITLE",
    description: "Search any resource in repository",
    descriptionKey: "settings:TUTORIAL_GLOBAL_SEARCH_DESC",
    moduleKey: "roleUser",
  },
  ...navbarItems
    .filter(
      (item) =>
        item.key !== "hi-navbar-data-sources" &&
        item.key !== "hi-navbar-metadata" &&
        item.key !== "hi-navbar-agent"
    )
    .map((item) => ({ ...item, moduleKey: "roleUser" })),
  {
    key: "hi-notifications",
    title: "Notifications",
    titleKey: "settings:TUTORIAL_NOTIFICATIONS_TITLE",
    description: "Click on notification icon to check Notifications.",
    descriptionKey: "settings:TUTORIAL_NOTIFICATIONS_DESC",
    moduleKey: "roleUser",
  },
  {
    key: "hi-tutorial-info",
    title: "Tutorial",
    titleKey: "settings:TUTORIAL_INFO_TITLE",
    description:
      "Click on tutorial icon to get quick overview of the current page you are present.",
    descriptionKey: "settings:TUTORIAL_INFO_DESC",
    moduleKey: "admin",
  },
  {
    key: "hi-help",
    title: "Help",
    titleKey: "settings:TUTORIAL_HELP_TITLE",
    description: "Link for training documents, videos and technical guides.",
    descriptionKey: "settings:TUTORIAL_HELP_DESC",
    moduleKey: "roleUser",
  },
  {
    key: "hi-user",
    title: "User",
    titleKey: "settings:TUTORIAL_USER_TITLE",
    description: "View the role assigned, profile assigned and the name of the loggedin user.",
    descriptionKey: "settings:TUTORIAL_USER_DESC",
    moduleKey: "roleUser",
  },
  {
    key: "hi-stats",
    title: "Stats",
    titleKey: "settings:TUTORIAL_STATS_TITLE",
    description:
      "View the number of reports dashboards and data sources the current loggedin user has access to.",
    descriptionKey: "settings:TUTORIAL_STATS_DESC",
    moduleKey: "roleUser",
  },
];

const datasourceItems = [
  {
    key: "hi-datasource",
    title: "Create/Edit/Delete/Share Data Sources",
    titleKey: "settings:TUTORIAL_DATASOURCE_TITLE",
    description: "Click on available database icon to Create/Edit/Delete/Share Data Sources.",
    descriptionKey: "settings:TUTORIAL_DATASOURCE_DESC",
    moduleKey: "datasource",
  },
];

const userModuleItems = [
  {
    key: "hr-report-viewer",
    title: "Report Viewer Area",
    titleKey: "settings:TUTORIAL_REPORT_VIEWER_TITLE",
    description: "Report viewing area.",
    descriptionKey: "settings:TUTORIAL_REPORT_VIEWER_DESC",
    moduleKey: "reportviewer",
  },
];

const designerItems = [
  {
    key: "hi-designer-save",
    title: "Save",
    titleKey: "common:SAVE",
    description: "Save or save as the created dashboard in folder of your choice.",
    descriptionKey: "settings:TUTORIAL_DESIGNER_SAVE_DESC",
    moduleKey: "designer",
  },
  {
    key: "hi-designer-refresh",
    title: "Refresh",
    titleKey: "common:REFRESH",
    description:
      "Refresh the cache memory of the dashboard to see real time data from the database.",
    descriptionKey: "settings:TUTORIAL_DESIGNER_REFRESH_DESC",
    moduleKey: "designer",
  },
  {
    key: "hi-designer-presentation",
    title: "Presentation Mode",
    titleKey: "settings:TUTORIAL_PRESENTATION_MODE_TITLE",
    description: "View the dashboard in full screen using presentation mode.",
    descriptionKey: "settings:TUTORIAL_DESIGNER_PRESENTATION_DESC",
    moduleKey: "designer",
  },
  {
    key: "hi-designer-tool-shelf",
    title: "Toggle Tool Shelf",
    titleKey: "settings:TUTORIAL_TOGGLE_TOOL_SHELF_TITLE",
    description: "Hide/Unhide Tool Shelf.",
    descriptionKey: "settings:TUTORIAL_TOGGLE_TOOL_SHELF_DESC",
    moduleKey: "designer",
  },
  {
    key: "hi-designer-dashboard-settings",
    title: "Dashboard Settings",
    titleKey: "settings:TUTORIAL_DASHBOARD_SETTINGS_TITLE",
    description: "Manage your dashboard layout, add header, text, image and other settings.",
    descriptionKey: "settings:TUTORIAL_DASHBOARD_SETTINGS_DESC",
    moduleKey: "designer",
  },
  {
    key: "hi-designer-reports",
    title: "Reports",
    titleKey: "settings:TUTORIAL_REPORTS_TITLE",
    description: "See list of Reports within folders which can be dragged dropped into the canvas for dashboard creation purposes.",
    descriptionKey: "settings:TUTORIAL_DESIGNER_REPORTS_DESC",
    moduleKey: "designer",
  },
  {
    key: "hi-designer-canvas",
    title: "Canvas",
    titleKey: "settings:TUTORIAL_CANVAS_TITLE",
    description:
      "Drag and drop Reports and select multiple reports to group them , filters and other components into this canvas and see the dashboard here.",
    descriptionKey: "settings:TUTORIAL_DESIGNER_CANVAS_DESC",
    moduleKey: "designer",
  },
];

const metadataItems = [
  {
    key: "hi-metadata-create",
    title: "Create",
    titleKey: "common:CREATE",
    description:
      "Create metadata with only selected tables, columns from saved datasource. Additionally you could also create / edit joins, create views and apply data security conditions.",
    descriptionKey: "settings:TUTORIAL_METADATA_CREATE_DESC",
    moduleKey: "metadata",
  },
  {
    key: "hi-metadata-edit",
    title: "Edit",
    titleKey: "common:EDIT",
    description: "Edit the already created metadata.",
    descriptionKey: "settings:TUTORIAL_METADATA_EDIT_DESC",
    moduleKey: "metadata",
  },
  {
    key: "hi-metadata-ds-list",
    title: "Connections",
    titleKey: "settings:TUTORIAL_CONNECTIONS_TITLE",
    description: "List of all the datasource connections available",
    descriptionKey: "settings:TUTORIAL_CONNECTIONS_DESC",
    moduleKey: "metadata",
  },
  {
    key: "hi-metadata-metadata-section",
    title: "Metadata Section",
    titleKey: "settings:TUTORIAL_METADATA_SECTION_TITLE",
    description:
      "List of all the tables added to metadata. Drag and drop tables here or right click on table and 'Add to Metadata'",
    descriptionKey: "settings:TUTORIAL_METADATA_SECTION_DESC",
    moduleKey: "metadata",
  },
  {
    key: "hi-metadata-editor-info",
    title: "Info",
    titleKey: "common:INFO",
    description: "Information about the connections whose tables are added to metadata",
    descriptionKey: "settings:TUTORIAL_METADATA_INFO_DESC",
    moduleKey: "metadata",
  },
  {
    key: "hi-metadata-editor-joins",
    title: "Joins",
    titleKey: "settings:TUTORIAL_JOINS_TITLE",
    description: "Joins between the tables added to metadata. Can add/delete/modify joins here",
    descriptionKey: "settings:TUTORIAL_JOINS_DESC",
    moduleKey: "metadata",
  },
  {
    key: "hi-metadata-editor-views",
    title: "Views",
    titleKey: "settings:TUTORIAL_VIEWS_TITLE",
    description:
      "Views can be used for creating reports with complex calculations and will appear in metadata as seperate table. Dynamic queries can be used for changing SQL on runtime based on various conditions like stored procedures.",
    descriptionKey: "settings:TUTORIAL_VIEWS_DESC",
    moduleKey: "metadata",
  },
  {
    key: "hi-metadata-editor-security",
    title: "Security",
    titleKey: "settings:SECURITY",
    description:
      "Implement row level data security based on loggedin users credentials. Implement row level, column level, table level data security.",
    descriptionKey: "settings:TUTORIAL_METADATA_SECURITY_DESC",
    moduleKey: "metadata",
  },
];

const agentItems = [
  {
    key: "hi-agent-metadata-shelf",
    title: "Metadata",
    titleKey: "settings:TUTORIAL_METADATA_TITLE",
    description:
      "Shows the name and path of the metadata file currently connected to this semantic model.",
    descriptionKey: "settings:TUTORIAL_AGENT_METADATA_SHELF_DESC",
    moduleKey: "agent",
  },
  {
    key: "hr-metadata",
    title: "Connect to Metadata",
    titleKey: "settings:TUTORIAL_CONNECT_TO_METADATA_TITLE",
    description:
      "Click on this and select the metadata from File Browser which will be used to build your semantic model.",
    descriptionKey: "settings:TUTORIAL_AGENT_CONNECT_METADATA_DESC",
    moduleKey: "agent",
  },
  {
    key: "hi-agent-fields-shelf",
    title: "Model",
    titleKey: "settings:TUTORIAL_MODEL_TITLE",
    description:
      "View and rename your semantic model, and drag fields from Metadata to build the Fields list used across your Business View.",
    descriptionKey: "settings:TUTORIAL_AGENT_FIELDS_SHELF_DESC",
    moduleKey: "agent",
  },
  {
    key: "hi-agent-tool-business-view",
    title: "Business View",
    titleKey: "settings:TUTORIAL_BUSINESS_VIEW_TITLE",
    description:
      "Organize your data into domains and topics. Domains group related business areas; topics hold fields that belong together.",
    descriptionKey: "settings:TUTORIAL_BUSINESS_VIEW_DESC",
    moduleKey: "agent",
  },
  {
    key: "hi-agent-tool-json",
    title: "JSON",
    titleKey: "settings:TUTORIAL_JSON_TITLE",
    description:
      "View and edit the raw JSON for this semantic model. Changes here update the model configuration directly.",
    descriptionKey: "settings:TUTORIAL_AGENT_JSON_DESC",
    moduleKey: "agent",
  },
  {
    key: "hi-agent-save",
    title: "Save",
    titleKey: "common:SAVE",
    description: "Save or Save As the semantic model to a folder of your choice.",
    descriptionKey: "settings:TUTORIAL_AGENT_SAVE_DESC",
    moduleKey: "agent",
  },
  {
    key: "hi-agent-layout",
    title: "Layout",
    titleKey: "settings:TUTORIAL_LAYOUT_TITLE",
    description:
      "Show or hide the Metadata, Fields and Tools shelves to customize your workspace.",
    descriptionKey: "settings:TUTORIAL_AGENT_LAYOUT_DESC",
    moduleKey: "agent",
  },
];

const helicalReportItems = [
  {
    key: "hr-metadata",
    title: "Connect to metadata",
    titleKey: "settings:TUTORIAL_CONNECT_TO_METADATA_TITLE",
    description:
      "Click on this and select the metadata from filebrowser which will be used for reporting purpose.",
    descriptionKey: "settings:TUTORIAL_HREPORT_CONNECT_METADATA_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hi-file-browser",
    title: "File Browser",
    titleKey: "settings:TUTORIAL_FILE_BROWSER_TITLE",
    description:
      "Click on this and select the metadata from File Browser which will be used for reporting purpose. In addition, the File Browser also provides functionality to view a list of existing saved reports, which can be opened in edit mode.",
    descriptionKey: "settings:TUTORIAL_HREPORT_FILE_BROWSER_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-generate-report",
    title: "Generate Report",
    titleKey: "settings:TUTORIAL_GENERATE_REPORT_TITLE",
    description: "Click on this to generate report.",
    descriptionKey: "settings:TUTORIAL_GENERATE_REPORT_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-save",
    title: "Save",
    titleKey: "common:SAVE",
    description: "Save or save as the report.",
    descriptionKey: "settings:TUTORIAL_HREPORT_SAVE_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-export",
    title: "Export",
    titleKey: "common:EXPORT",
    description: "Export the report/data in excel and CSV format.",
    descriptionKey: "settings:TUTORIAL_HREPORT_EXPORT_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-cache-refresh",
    title: "Cache",
    titleKey: "settings:TUTORIAL_CACHE_CARD_TITLE",
    description: "Refresh cache to see the report for the latest data from database.",
    descriptionKey: "settings:TUTORIAL_HREPORT_CACHE_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-report-share",
    title: "Share",
    titleKey: "common:SHARE",
    description: "Share the saved report with other users.",
    descriptionKey: "settings:TUTORIAL_HREPORT_SHARE_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-layout",
    title: "Layout",
    titleKey: "settings:TUTORIAL_LAYOUT_TITLE",
    description: "Enable / disable the components to be visible on the adhoc interface.",
    descriptionKey: "settings:TUTORIAL_HREPORT_LAYOUT_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-preview",
    title: "Preview",
    titleKey: "common:PREVIEW",
    description: "Preview the created report.",
    descriptionKey: "settings:TUTORIAL_HREPORT_PREVIEW_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-presentation",
    title: "Presentation Mode",
    titleKey: "settings:TUTORIAL_PRESENTATION_MODE_TITLE",
    description: "View the report in full screen presentation mode.",
    descriptionKey: "settings:TUTORIAL_HREPORT_PRESENTATION_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-viz",
    title: "Visualization",
    titleKey: "settings:TUTORIAL_VISUALIZATION_TITLE",
    description:
      "Created report can be seen in any of the format like tabular report, cross tabular report, axis or non axis chart, advanced chart, map etc.",
    descriptionKey: "settings:TUTORIAL_VISUALIZATION_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hi-new-tab",
    title: "New Tab",
    titleKey: "settings:TUTORIAL_NEW_TAB_TITLE",
    description: "Click on plus button to add new tab .",
    descriptionKey: "settings:TUTORIAL_HREPORT_NEW_TAB_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-columns-shelf",
    title: "Columns Shelf",
    titleKey: "settings:TUTORIAL_COLUMNS_SHELF_TITLE",
    description: "Add fields to columns shelf to generate Report.",
    descriptionKey: "settings:TUTORIAL_COLUMNS_SHELF_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-rows-shelf",
    title: "Rows Shelf",
    titleKey: "settings:TUTORIAL_ROWS_SHELF_TITLE",
    description: "Add fields to Rows shelf to generate Report.",
    descriptionKey: "settings:TUTORIAL_ROWS_SHELF_DESC",
    moduleKey: "hreport",
  },
  {
    key: "hr-editing-area",
    title: "Report Editing Area",
    titleKey: "settings:TUTORIAL_REPORT_EDITING_AREA_TITLE",
    description: "Report rendering area.",
    descriptionKey: "settings:TUTORIAL_REPORT_EDITING_AREA_DESC",
    moduleKey: "hreport",
  },
];

const instantBIItems = [
  {
    key: "hi-instant-bi-save",
    title: "Save",
    titleKey: "common:SAVE",
    description: "Save or save as your Instant BI report in a folder of your choice.",
    descriptionKey: "settings:TUTORIAL_INSTANT_BI_SAVE_DESC",
    moduleKey: "instantBI",
  },
  {
    key: "hi-instant-bi-open-instant",
    title: "Open Instant (Edit)",
    titleKey: "settings:TUTORIAL_OPEN_INSTANT_EDIT_TITLE",
    description:
      "Open an existing Instant BI report from the file browser to continue editing.",
    descriptionKey: "settings:TUTORIAL_OPEN_INSTANT_EDIT_DESC",
    moduleKey: "instantBI",
  },
  {
    key: "hi-instant-bi-metadata",
    title: "Connect Semantic Model",
    titleKey: "settings:TUTORIAL_CONNECT_SEMANTIC_MODEL_TITLE",
    description:
      "Select a semantic model from the file browser to connect your data source. The semantic model provides the metadata context for AI-powered analysis.",
    descriptionKey: "settings:TUTORIAL_CONNECT_SEMANTIC_MODEL_DESC",
    moduleKey: "instantBI",
  },
  {
    key: "hi-new-tab",
    title: "New Tab",
    titleKey: "settings:TUTORIAL_NEW_TAB_TITLE",
    description: "Click the plus button to add a new Instant BI report tab. Maximum 4 tabs can be created at once",
    descriptionKey: "settings:TUTORIAL_INSTANT_BI_NEW_TAB_DESC",
    moduleKey: "instantBI",
  },
  {
    key: "hi-instant-bi-editor-pane",
    title: "Input Pane",
    titleKey: "settings:TUTORIAL_INPUT_PANE_TITLE",
    description:
      "Type your natural language questions about your data here. Ask anything and the connected semantic model will analyze your data and generate insights.",
    descriptionKey: "settings:TUTORIAL_INPUT_PANE_DESC",
    moduleKey: "instantBI",
  },
  {
    key: "hi-instant-bi-agent-icon",
    title: "Semantic Model",
    titleKey: "settings:TUTORIAL_SEMANTIC_MODEL_TITLE",
    description:
      "Click the semantic model icon to connect or view your connected semantic model. A semantic model must be connected before you can send queries and receive AI-powered insights.",
    descriptionKey: "settings:TUTORIAL_INSTANT_BI_AGENT_ICON_DESC",
    moduleKey: "instantBI",
  },
  {
    key: "hi-instant-bi-send-query",
    title: "Send Query",
    titleKey: "settings:TUTORIAL_SEND_QUERY_TITLE",
    description:
      "Click the send icon or press Enter to submit your query after typing. Use Shift+Enter or Ctrl+Enter to add a new line in the editor.",
    descriptionKey: "settings:TUTORIAL_SEND_QUERY_DESC",
    moduleKey: "instantBI",
  },
];

const hcrTutorialItems = [
  {
    key: "hcr-tabs",
    title: "Tabs",
    titleKey: "settings:TUTORIAL_TABS_TITLE",
    description:
      "Create/Edit multiple reports at once. Click on + button to create new Canned Report. Maximum 4 tabs can be created at once",
    descriptionKey: "settings:TUTORIAL_HCR_TABS_DESC",
    moduleKey: "hcr",
  },
  {
    key: "hcr-preview",
    title: "Preview",
    titleKey: "common:PREVIEW",
    description:
      "User can view the designed report using preview. User can change the parameter values and export in different formats.",
    descriptionKey: "settings:TUTORIAL_HCR_PREVIEW_DESC",
    moduleKey: "hcr",
  },
  {
    key: "hcr-datasourcePane-propertyPane",
    title: "Datasource and Property panes",
    titleKey: "settings:TUTORIAL_HCR_PANES_TITLE",
    descriptionSections: [
      {
        headingKey: "settings:TUTORIAL_HCR_DATASOURCE_PANE_HEADING",
        bodyKey: "settings:TUTORIAL_HCR_DATASOURCE_PANE_BODY",
      },
      {
        headingKey: "settings:TUTORIAL_HCR_PROPERTY_PANE_HEADING",
        bodyKey: "settings:TUTORIAL_HCR_PROPERTY_PANE_BODY",
      },
    ],
    moduleKey: "hcr",
  },
  {
    key: "hcr-canvasArea",
    title: "Canvas area",
    titleKey: "settings:TUTORIAL_CANVAS_AREA_TITLE",
    description:
      "User can design the canned report by drag and drop and resize the components. Context menu will be available based on selected component.",
    descriptionKey: "settings:TUTORIAL_HCR_CANVAS_AREA_DESC",
    moduleKey: "hcr",
  },
  {
    key: "hcr-datasource",
    title: "Datasource",
    titleKey: "settings:TUTORIAL_DATASOURCE_SINGLE_TITLE",
    description:
      "User can manage datasource connections, datasets and parameters which can be used for report creation.",
    descriptionKey: "settings:TUTORIAL_HCR_DATASOURCE_DESC",
    moduleKey: "hcr",
  },
  {
    key: "hcr-reports",
    title: "Reports",
    titleKey: "settings:TUTORIAL_REPORTS_TITLE",
    description:
      "List of canned reports which can be used for report editing purposes.",
    descriptionKey: "settings:TUTORIAL_HCR_REPORTS_DESC",
    moduleKey: "hcr",
  },
];

const tutorialItems = {
  admin: adminItems,
  roleUser: roleUserItems,
  adminWithOrg: adminWithOrgItems,
  datasource: datasourceItems,
  designer: designerItems,
  metadata: metadataItems,
  hreport: helicalReportItems,
  reportviewer: userModuleItems,
  hcr: hcrTutorialItems,
  instantBI: instantBIItems,
  agent: agentItems,
};

export default tutorialItems;

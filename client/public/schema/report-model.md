# Helical Insight Report Model Guide & Schema Reference

A **Report Model** is a simple, human-readable blueprint (written in YAML or JSON) that tells Helical Insight **where to get data**, **how to filter it**, and **which charts or tables to display**.

> **Tip for Non-Code Users:** You do **not** have to memorize every property below. Copy the **Quick Start** template into the YAML editor and start typing — hover over any field name to read its plain-English description, and use suggestions (`Ctrl+Space` / typing) to fill in valid values automatically.

## How a Report Model Is Structured (4 Building Blocks)

Every standard report is made of four simple building blocks nested under `model:`:

1. **Identity & Profile** (`id`, `name`, `profile`) — Gives your report a title and chooses whether it is a standard Ad-Hoc report (`minimal`) or a paginated printable report (`detailed`).
2. **Data Source** (`dependency`) — Points to your Helical Insight `.metadata` or `.cube` file.
3. **Query & Columns** (`data`) — Holds the SQL (or MQL) query and lists each result column name and type in `data.fields`.
4. **Visuals** (`bands` -> `elements`) — Lists the charts, tables, KPI cards, or maps to display and connects columns to `x-axis`, `y-axis`, `color`, etc.

## Choosing the Right Report Profile

| Profile | Best For | Key Characteristics |
| :--- | :--- | :--- |
| `minimal` | Ad-Hoc Reports & Quick Visualizations | Vertical flow layout, uses the `Minimal` band, no page margins or widget coordinates needed. |
| `detailed` | Paginated Canned Reports (PDF/Print) | Supports `title`, `pageHeader`, `groupHeader`, `detail`, `footer` bands, page setup (`A4`, margins), and groups. |

> **Note:** In the Ad-Hoc Report Modal, `model.type` and `model.profile` are fixed to `report` and `minimal`. Applying a model with any other `type` or `profile` is rejected with a "cannot be changed" validation error.

## Quick Start: Minimal Report Model

Click **Copy** on the starter template below, paste it into the Report Model editor, and adjust the 4 highlighted parts for your own report:

```yaml
$schema: /schema/report-model
model:
  version: "1.0"
  name: Sales by Category
  type: report
  profile: minimal
  dependency:
    source: sample.metadata
    location: /Sample
  data:
    query: |-
      SELECT category, SUM(amount) AS total_amount
      FROM sales_table
      GROUP BY category
    fields:
      - name: category
        type: string
      - name: total_amount
        type: decimal
  bands:
    - name: Minimal
      label: Analysis Body
      elements:
        - id: primary-viz
          type: bar
          encodings:
            x-axis: category
            y-axis: total_amount
```

### How to customize this template
1. **Point to your metadata:** Update `model.dependency.source` (your `.metadata` or `.cube` filename) and `location` (its repository folder).
2. **Paste your SQL:** Replace `model.data.query` with your `SELECT ...` query.
3. **List your query columns:** In `model.data.fields`, list every column returned by your SQL along with its type (`string`, `integer`, `decimal`, `date`, `time`, `dateTime`, or `boolean`).
4. **Pick your chart & columns:** Under `bands[0].elements[0]`, set `type` (`bar`, `line`, `pie`, `table`, `card`, etc.) and map your columns under `encodings` (`x-axis`, `y-axis`, `color`, etc.).

---

## Schema Sections Overview

For easy reading, the full specification is broken into **9 sections**. Each section starts with a plain-language summary and quick-reference table, followed by its copyable schema block:

1. **Root Document & `ReportModel`** — Report title, ID, profile (`minimal`/`detailed`), theme, and export formats
2. **Data Source Dependency (`DependencyConfig`)** — Which `.metadata` or `.cube` file to use
3. **Dataset, Query & Fields (`DataConfig` & `FieldEntry`)** — SQL/MQL queries and column definitions
4. **Filters (`FilterItem`)** — Interactive filter widgets, operators, and default values
5. **Layout & Groups (`LayoutConfig` & `GroupConfig`)** — Spacing, printable page setup, and data groups
6. **Report Bands (`BandConfig`)** — Containers holding your charts and tables
7. **Visual Encodings & Colors (`RgbaColor`, `EncodingChannelValue`, `EncodingsMap`)** — Mapping columns to axes, colors, sizes, and tooltips
8. **Visualization Elements (`BandElement`)** — Charts, tables, KPI cards, maps, legends, axes, colors, and formatting
9. **Advanced Settings (`AdvanceConfig`)** — Optional custom CSS, scripts, subtotals, and drill-through navigation

## 1. Root Document & `ReportModel`

**In simple terms:** This is the **cover page** of your report. It tells Helical Insight which schema version you are using, gives your report a name, picks the report mode (`minimal` or `detailed`), and optionally sets visual themes and PDF/Excel export settings.

### Key Settings at a Glance

| Setting | What it controls | Common Values / Example | Required? |
| :--- | :--- | :--- | :--- |
| `$schema` | Links this file to built-in validation and editor help | `/schema/report-model` | Recommended |
| `model.version` | Schema contract version | `"1.0"` | Optional (defaults to `"1.0"`) |
| `model.name` | Human-readable report title | `Sales by Category` | Optional |
| `model.type` | Top-level document kind | `report` | Optional (defaults to `report`) |
| `model.profile` | Controls available layout and band capabilities | `minimal`, `detailed` | Optional (defaults to `minimal`) |
| `model.theme` | Report color palette and theme preset | `default`, `{ preset: "ocean" }` | Optional |
| `model.export` | Default export formats when downloading | `["pdf", "csv", "xlsx", "png"]` | Optional |

### Technical Schema Definition

```yaml
$schema: https://json-schema.org/draft/2020-12/schema
$id: /schema/report-model
title: Helical Insight Canonical Isomorphic Report Model
description: Complete JSON Schema Draft 2020-12 representation of the Canonical Isomorphic Report Model (v1.0) shared across Helical Insight Ad-Hoc Reports (profile minimal) and Canned Reports (profile detailed).
type: object
required:
  - model
additionalProperties: false
properties:
  $schema:
    type: string
    format: uri-reference
    description: Local application schema reference URL for validating and documenting the Helical Insight Report Model.
    default: /schema/report-model
    examples:
      - /schema/report-model
  model:
    $ref: "#/$defs/ReportModel"
$defs:
  ReportModel:
    type: object
    description: Root canonical Report Model container holding identity, theme, dependency, data, filters, layout, groups, bands, advance settings, and export configuration.
    additionalProperties: false
    patternProperties:
      ^_:
        description: Internal or backend passthrough property (keys prefixed with _ or __) preserved across Report Spec round-trips.
    properties:
      version:
        oneOf:
          - type: string
          - type: number
        description: Report Model schema contract version. Defaults to "1.0" during normalization when omitted.
        default: "1.0"
        examples:
          - "1.0"
      name:
        type: string
        description: Display name of the report. Maps to reportInfo.reportName on apply when no report UUID is locked. Default untitled names matching "Untitled <N>" are omitted on export.
        examples:
          - Travel Cost by Destination
      type:
        type: string
        description: Top-level document kind. Only report is supported.
        enum:
          - report
        default: report
        examples:
          - report
      profile:
        type: string
        description: Capability profile controlling layout mode, allowed bands, and available sections.
        enum:
          - minimal
          - detailed
        default: minimal
        examples:
          - minimal
      theme:
        type:
          - object
          - string
          - "null"
        description: Visual theme reference or theme configuration object applied to the report.
        properties:
          name:
            type: string
            description: Named theme identifier.
            examples:
              - corporate
          primaryColor:
            type: string
            description: Primary accent hex or CSS color for the report theme.
            examples:
              - "#546CE6"
          palette:
            type: array
            description: Ordered list of theme palette colors.
            items:
              type: string
            examples:
              - - "#546CE6"
                - "#10B981"
                - "#F59E0B"
        examples:
          - name: corporate
            primaryColor: "#546CE6"
      dependency:
        $ref: "#/$defs/DependencyConfig"
      data:
        $ref: "#/$defs/DataConfig"
      filters:
        type: array
        description: List of interactive, date, relative, custom SQL, or cascading report filters applied to the dataset.
        items:
          $ref: "#/$defs/FilterItem"
        examples:
          - - id: travel_type
              field: travel_details.travel_type
              label: Travel Type
              type: multi-select
              operator: in
              values:
                - Domestic
      filterExpression:
        type: array
        description: Boolean filter combination expressions synchronized with setFilterExpression(...) in the pre-fetch script.
        items:
          type: string
        examples:
          - - 1 AND 2
      layout:
        $ref: "#/$defs/LayoutConfig"
      groups:
        type: array
        description: Data grouping definitions used by paginated detailed reports and referenced by bands[].groupRef.
        items:
          $ref: "#/$defs/GroupConfig"
        examples:
          - - id: customerGroup
              name: customer_id
      bands:
        type: array
        description: Ordered structural and visualization bands containing report elements.
        items:
          $ref: "#/$defs/BandConfig"
        examples:
          - - name: Minimal
              label: Analysis Body
              elements:
                - id: primary-viz
                  type: bar
                  encodings:
                    x-axis: destination
                    y-axis: sum_travel_cost
      advance:
        $ref: "#/$defs/AdvanceConfig"
      advanced:
        $ref: "#/$defs/AdvanceConfig"
        description: Legacy alias for model.advance. Automatically normalized to model.advance by normalizeUnifiedModelInput.
      export:
        oneOf:
          - type: object
            properties:
              format:
                type: string
                description: Target export file format.
                enum:
                  - pdf
                  - csv
                  - xls
                  - xlsx
                  - png
                  - jpg
                  - jpeg
                  - svg
                  - html
                  - docx
                  - rtf
                  - xml
                examples:
                  - pdf
              includeFilters:
                type: boolean
                description: Whether active filter values are included in the exported output.
                examples:
                  - true
          - type: array
          - type: string
          - type: "null"
        description: Export settings controlling output format and filter inclusion.
        examples:
          - format: pdf
            includeFilters: true
      extensions:
        type:
          - object
          - array
          - string
          - "null"
        description: Profile-specific extension configuration.
    allOf:
      - if:
          properties:
            profile:
              const: minimal
          required:
            - profile
        then:
          properties:
            bands:
              items:
                properties:
                  name:
                    enum:
                      - header
                      - Minimal
                      - detail
                      - footer
      - if:
          properties:
            profile:
              const: detailed
          required:
            - profile
        then:
          properties:
            bands:
              items:
                properties:
                  name:
                    enum:
                      - title
                      - pageHeader
                      - columnHeader
                      - header
                      - groupHeader
                      - detail
                      - groupFooter
                      - columnFooter
                      - pageFooter
                      - lastPageFooter
                      - footer
                      - summary
                      - noData
```

## 2. Data Source Dependency (`DependencyConfig`)

**In simple terms:** Tells the report **where your tables and columns live** inside Helical Insight's repository (either a `.metadata` file or a `.cube` OLAP model). Without this, the system does not know which database metadata to use.

### Key Settings at a Glance

| Setting | What it controls | Common Values / Example | Required? |
| :--- | :--- | :--- | :--- |
| `source` | Name of the metadata or cube file | `travel_data.metadata` or `sales.cube` | Recommended |
| `location` | Repository folder path (always use forward slashes `/`) | `/Travel` or `/Public/Sales` | Recommended |
| `type` | Set to `cube` only when using an OLAP Cube; omit for metadata | `cube` (or omit) | Optional |

### Technical Schema Definition

```yaml
$defs:
  DependencyConfig:
    type: object
    description: Metadata or Cube dependency reference resolving tables, columns, and database functions for the report.
    additionalProperties: false
    properties:
      source:
        type: string
        description: Metadata filename (*.metadata) or Cube filename (*.cube). Extensions are auto-appended when omitted.
        examples:
          - travel_data.metadata
      location:
        type: string
        description: Repository directory path containing the metadata or cube file.
        examples:
          - /Travel
      type:
        type: string
        description: Dependency resource type. Set to "cube" for OLAP/Cube sources; omit for standard metadata files.
        enum:
          - cube
        examples:
          - cube
```

## 3. Dataset, Query & Fields (`DataConfig` & `FieldEntry`)

**In simple terms:** This is **what data to fetch** and **what columns come back**. You either write a SQL query (`query` / `sql`) or choose drag-and-drop shelf columns (`mql`), then list each output column in `fields` with its data type so charts know which columns are text, numbers, or dates.

### Key Settings at a Glance

| Setting | What it controls | Common Values / Example | Required? |
| :--- | :--- | :--- | :--- |
| `data.query` | Your SQL query (`SELECT ...`) or named query | Multiline SQL starting with `SELECT` or `WITH` | Yes (for SQL reports) |
| `data.mode` | How data is queried (`sql`, `mql`, or `query`) | `sql`, `mql`, `query` (auto-detected if omitted) | Optional |
| `data.fields` | Exact list of column names returned by your query | `- name: destination` + `type: string` | Recommended (needed by charts) |
| `fields[].type` | Data type of each column | `string`, `integer`, `decimal`, `date`, `time`, `dateTime`, `boolean` | Optional (defaults to `string`) |
| `data.limit` | Maximum number of rows to fetch | `100` | Optional |
| `data.distinct` | Removes duplicate rows when `true` | `true` or `false` | Optional |
| `data.mql` | Drag-and-drop column/row/measure shelves instead of raw SQL | `{ columns: [...], rows: [...] }` | Optional |

### Technical Schema Definition

```yaml
$defs:
  DataConfig:
    type: object
    description: Dataset query definition, result field descriptors, MQL shelves, execution limits, and query options.
    additionalProperties: false
    properties:
      query:
        oneOf:
          - type: string
            description: Backend-generated SQL statement (SELECT or WITH) or named query reference string.
          - type: object
            description: Legacy MQL query object ({ columns, rows }) normalized to data.mql.
        description: Backend-generated SQL statement (SELECT/WITH), named query reference string, or legacy MQL object.
        examples:
          - SELECT destination, SUM(travel_cost) AS sum_travel_cost FROM travel_details GROUP BY destination
      mode:
        type: string
        description: Query execution strategy. Inferred automatically from data.mql, data.sql, or data.query when omitted.
        enum:
          - query
          - sql
          - mql
        default: query
        examples:
          - sql
      sql:
        type: string
        description: Legacy inline SQL string. Automatically recognized as "sql" mode when present.
        examples:
          - SELECT * FROM travel_details
      mql:
        type: object
        description: Explicit Metadata Query Language (MQL) shelf definition with columns, rows, and measures.
        properties:
          columns:
            type: array
            description: Column shelf dimensions or measures.
            items:
              $ref: "#/$defs/FieldEntry"
            examples:
              - - travel_details.destination
          rows:
            type: array
            description: Row shelf measures or dimensions.
            items:
              $ref: "#/$defs/FieldEntry"
            examples:
              - - field: travel_details.travel_cost
                  aggregation: sum
          measures:
            type: object
            description: Measure-values shelf configuration.
            properties:
              enabled:
                type: boolean
                description: Enables Measure Name and Measure Value multi-measure rendering.
                default: false
                examples:
                  - true
              items:
                type: array
                description: List of fields placed on the measures shelf.
                items:
                  $ref: "#/$defs/FieldEntry"
      datasource:
        type: string
        description: Datasource identifier commonly used in detailed Canned Report models.
        examples:
          - sales_warehouse
      source:
        type: string
        description: Fallback metadata or cube source filename when model.dependency.source is omitted.
        examples:
          - travel_data.metadata
      location:
        type: string
        description: Fallback metadata or cube directory path when model.dependency.location is omitted.
        examples:
          - /Travel
      sourceType:
        type: string
        description: Optional source type hint; set to "cube" for cube sources.
        enum:
          - cube
        examples:
          - cube
      type:
        type: string
        description: Optional data source type hint; set to "cube" for cube sources.
        enum:
          - cube
        examples:
          - cube
      fields:
        type: array
        description: Ordered schema descriptors for the SQL result columns returned by data.query.
        items:
          type: object
          required:
            - name
          additionalProperties: false
          properties:
            name:
              type: string
              description: Exact SQL output column or alias name returned in the query result set.
              examples:
                - destination
            type:
              type: string
              description: Normalized canonical data type of the result column.
              enum:
                - string
                - integer
                - decimal
                - date
                - time
                - dateTime
                - boolean
              default: string
              examples:
                - string
        examples:
          - - name: destination
              type: string
            - name: sum_travel_cost
              type: decimal
      calculations:
        type: array
        description: Calculated field definitions attached to the data block.
        items:
          type: object
      datasets:
        type: array
        description: Secondary or multi-dataset definitions attached to the data block.
        items:
          type: object
      limit:
        oneOf:
          - type: number
            description: Maximum numeric row limit (use -1 for full).
          - type: string
            enum:
              - full
            description: Fetches all rows without sample row limit.
        description: Maximum row limit for query execution. Defaults to 1000 (omitted when 1000). Use "full" or -1 to fetch all rows.
        default: 1000
        examples:
          - 1000
          - full
      options:
        type: object
        description: Backend query generation options.
        properties:
          limitBy:
            type: number
            description: Row limit applied when sample mode is active.
            default: 1000
            examples:
              - 500
          sample:
            type: string
            description: Query sampling mode.
            enum:
              - sample
              - full
            default: sample
            examples:
              - sample
          prependTableNameToAlias:
            type: boolean
            description: Prepends physical table names to generated SQL output aliases when enabled.
            default: false
            examples:
              - false
  FieldEntry:
    oneOf:
      - type: string
        description: Shorthand column reference without aggregation or custom modifiers.
        examples:
          - travel_details.destination
      - type: object
        description: Structured metadata column, custom SQL formula, or frontend measure entry.
        anyOf:
          - required:
              - field
          - required:
              - column
          - required:
              - expression
          - required:
              - kind
          - required:
              - name
        properties:
          field:
            type: string
            description: Metadata column reference.
            examples:
              - travel_details.travel_cost
          column:
            type: string
            description: Alternative column reference key accepted on input.
            examples:
              - travel_details.travel_cost
          as:
            type: string
            description: Display alias or SQL SELECT output alias for the column.
            examples:
              - total_cost
          alias:
            type: string
            description: Alternative alias key accepted on input.
            examples:
              - total_cost
          name:
            type: string
            description: Name of a custom SQL formula or frontend measure field.
            examples:
              - Profit Margin
          expression:
            type: string
            description: SQL formula expression for a custom calculated field.
            examples:
              - SUM(revenue) - SUM(cost)
          kind:
            type: string
            description: Frontend virtual measure placeholder kind.
            enum:
              - measureName
              - measureValue
            examples:
              - measureValue
          dataType:
            type: string
            description: Data type for custom SQL formula fields.
            enum:
              - text
              - numeric
              - date
              - dateTime
              - time
              - boolean
            examples:
              - numeric
          aggregation:
            oneOf:
              - type: string
                enum:
                  - sum
                  - avg
                  - average
                  - mean
                  - count
                  - min
                  - max
                  - distinct
                  - countdistinct
              - type: array
                items:
                  type: string
            description: Aggregate function applied to the column.
            examples:
              - sum
          groupBy:
            type: boolean
            description: Explicitly includes (true) or opts out (false) from SQL GROUP BY.
            examples:
              - true
          function:
            type: string
            description: Database function expression applied to this field.
            examples:
              - UPPER(destination)
          applyBeforeAggregate:
            type: boolean
            description: Applies the database function before aggregation rather than after.
            default: false
            examples:
              - true
          sort:
            type: string
            description: Sort direction applied to the field.
            enum:
              - asc
              - desc
            examples:
              - desc
          orderByColumn:
            type: boolean
            description: Uses this field as an ORDER BY column.
            default: false
            examples:
              - true
          showOrderByColumn:
            type: boolean
            description: Displays the order-by column in the output.
            default: false
            examples:
              - false
          hidden:
            type: boolean
            description: Hides the field from visual rendering.
            default: false
            examples:
              - true
          includeInResult:
            type: boolean
            description: When paired with hidden true, keeps the field in the SQL SELECT result set while hiding it visually.
            default: false
            examples:
              - true
          continuous:
            type: boolean
            description: Marks the field as continuous.
            examples:
              - true
          discrete:
            type: boolean
            description: Marks the field as discrete.
            examples:
              - true
          floatingType:
            type: string
            description: Explicit Helical Insight continuity classification (uses codebase spelling "continous").
            enum:
              - continous
              - discrete
              - ""
            examples:
              - continous
          geo:
            type: string
            description: Geographic role used by MapChart visualizations and GeoJSON loading.
            enum:
              - lat
              - long
              - city
              - state
              - country
              - world
            examples:
              - country
```

## 4. Filters (`FilterItem`)

**In simple terms:** Adds **interactive filter controls** (like dropdowns, date pickers, search boxes, or numeric ranges) so report viewers can slice the data without editing the SQL query. You can also combine multiple filters using `model.filterExpression` (for example, `1 AND (2 OR 3)`).

### Key Settings at a Glance

| Setting | What it controls | Common Values / Example | Required? |
| :--- | :--- | :--- | :--- |
| `id` | Unique identifier for this filter | `travel_type` | Yes (one of `id`/`field`/`name`/`label`) |
| `field` | Column or field being filtered | `travel_details.travel_type` | Recommended |
| `label` | Display label shown next to the filter box in the UI | `Travel Type` | Optional |
| `type` | Filter widget shown to the user | `select`, `multi-select`, `single-select`, `date`, `date-time`, `date-range`, `date-time-range`, `input`, `range` | Optional |
| `operator` | Comparison rule applied to selected values | `equals`, `notEquals`, `in`, `notIn`, `gt`, `gte`, `lt`, `lte`, `between`, `contains`, `startsWith`, `endsWith`, `isNull` | Optional (defaults to `in`) |
| `values` / `value` | Pre-selected filter value(s) | `["Domestic", "International"]` or `[]` | Optional |
| `required` | Forces the user to pick a value before the report runs | `true` or `false` | Optional |

### Technical Schema Definition

```yaml
$defs:
  FilterItem:
    type: object
    description: Filter definition controlling query WHERE or HAVING criteria, UI filter widget type, relative dates, and cascading.
    anyOf:
      - required:
          - id
      - required:
          - field
      - required:
          - name
      - required:
          - label
    properties:
      id:
        type: string
        description: Unique filter identifier (also used as fallback field reference when field is omitted).
        examples:
          - travel_type
      field:
        type: string
        description: Target metadata column or result field name.
        examples:
          - travel_details.travel_type
      as:
        type: string
        description: Filter display alias.
        examples:
          - Travel Type
      label:
        type: string
        description: User-facing filter label shown in the UI.
        examples:
          - Travel Type
      name:
        type: string
        description: Filter name (defaults to "Custom Filter" for custom expression filters).
        examples:
          - Custom Filter
      expression:
        type: string
        description: Custom SQL expression when defining a custom filter instead of a metadata column.
        examples:
          - travel_cost > 1000
      type:
        type: string
        description: Canonical UI filter control type.
        enum:
          - select
          - multi-select
          - single-select
          - date
          - date-time
          - date-range
          - date-time-range
          - input
          - range
        examples:
          - multi-select
      filterType:
        type: string
        description: Legacy HReport filter control type (auto-mapped from canonical type when omitted).
        enum:
          - multiSelect
          - singleSelect
          - date
          - dateTime
          - dateRange
          - dateTimeRange
          - input
        examples:
          - multiSelect
      operator:
        type: string
        description: Comparison operator applied to filter values. Defaults to "in" (or "equals" for select/single-select, "between" for date ranges).
        enum:
          - equals
          - notEquals
          - in
          - notIn
          - gt
          - gte
          - lt
          - lte
          - between
          - notBetween
          - inRange
          - notInRange
          - contains
          - notContains
          - startsWith
          - notStartsWith
          - endsWith
          - notEndsWith
          - after
          - before
          - onOrBefore
          - onOrAfter
          - isNull
          - isNotNull
          - custom
        default: in
        examples:
          - in
      values:
        type: array
        description: Selected filter values or relative date tokens.
        examples:
          - - Domestic
            - International
      value:
        oneOf:
          - type: string
          - type: number
          - type: boolean
          - type: array
        description: Shorthand single filter value; normalized to values array.
        examples:
          - Domestic
      required:
        type: boolean
        description: Marks the filter as mandatory before running the report.
        default: false
        examples:
          - true
      customCondition:
        type: string
        description: Custom SQL condition snippet when operator is "custom".
      relative:
        type: boolean
        description: Enables relative date calculation for filter values.
        default: false
        examples:
          - true
      datePart:
        type: string
        description: Date or time extraction part applied to date filter columns.
        enum:
          - individual
          - date
          - time
          - year
          - quarter
          - month
          - day
          - hour
          - minute
          - second
        default: individual
        examples:
          - month
      dateValuesType:
        type: string
        description: Input mode for date filter values.
        enum:
          - select
          - datePicker
        examples:
          - datePicker
      function:
        type: string
        description: Database function expression applied to the filter column.
      aggregation:
        oneOf:
          - type: string
          - type: array
        description: Aggregation applied before filtering.
      groupBy:
        oneOf:
          - type: boolean
          - type: array
        description: Enables GROUP BY on the filter column.
      customValue:
        type: boolean
        description: Marks manually entered custom filter values.
        default: false
      encloseInQuotes:
        type: boolean
        description: Controls SQL string quoting of custom filter values.
      exclude:
        type: boolean
        description: Negates the filter match to exclude selected values.
        default: false
      ignore:
        type: boolean
        description: Disables or ignores this filter during query execution.
        default: false
      hideInViewMode:
        type: boolean
        description: Hides the filter UI control when viewing the report.
        default: false
      valuesMode:
        type: string
        description: Value population mode for filter dropdowns.
        default: custom
        examples:
          - custom
      format:
        type: string
        description: Date or time format pattern (defaults to YYYY-MM-DD for date, HH:mm:ss for time, YYYY-MM-DD HH:mm:ss for dateTime).
        default: YYYY-MM-DD HH:mm:ss
        examples:
          - YYYY-MM-DD
      customDisplayDateFormats:
        type: array
        description: Custom display date formats for date filters.
        default: []
      anchor:
        type: object
        description: Anchor configuration for relative date calculations.
        additionalProperties: false
        properties:
          anchorDate:
            type: string
            default: YYYY-MM-DD HH:mm:ss
            description: Reference anchor date format or timestamp.
          isAnchor:
            type: boolean
            default: false
            description: Enables custom anchor date.
          active:
            type: number
            default: 1
            description: Active relative date mode index.
          relativePart:
            type: string
            default: ""
            description: Relative date part token.
          part:
            type: string
            default: ""
            description: Anchor granularity part.
          value:
            type: number
            default: 0
            description: Anchor offset value.
          direction:
            type: string
            default: ""
            description: Anchor offset direction.
          lastInput:
            type: number
            default: 3
            description: Default trailing window count.
          nextInput:
            type: number
            default: 3
            description: Default leading window count.
      cascade:
        oneOf:
          - type: array
            items:
              type: object
              properties:
                filter:
                  type: string
                  description: Target parent filter identifier or label.
                operator:
                  type: string
                  default: AND
                  description: Logical operator joining cascading filters.
          - type: object
            properties:
              isEnabled:
                type: boolean
              filters:
                type: array
                items:
                  type: object
              filtersCount:
                type: number
        description: Cascading parent filter dependencies.
      mapping:
        type: object
        description: Display and value column mapping and sorting for filter dropdown lists.
        properties:
          isEnabled:
            type: boolean
            default: true
            description: Enables display and value mapping.
          unique:
            type: boolean
            default: true
            description: Selects distinct filter values.
          isDefaultFunction:
            type: boolean
            default: true
            description: Uses default mapping DB function.
          valueAliasName:
            type: string
            default: random
            description: Internal value column alias.
          valueDisplayMap:
            type: array
            default: []
            description: Explicit value-to-display mappings.
          valueDBFuntionInfo:
            type: object
            default: {}
            description: Legacy DB function metadata (exact codebase spelling).
          orderBy:
            type: object
            description: Sort order for filter display and value columns.
            properties:
              display:
                type: string
                default: asc
                description: Sort direction for display column.
              value:
                type: string
                default: none
                description: Sort direction for value column.
          displayColumn:
            oneOf:
              - type: string
              - type: object
            description: Column providing display labels.
          valueColumn:
            oneOf:
              - type: string
              - type: object
            description: Column providing filter values.
          displayDBfunctionsDefinition:
            type: string
            description: DB function applied to display column.
          valueDBfunctionsDefinition:
            type: string
            description: DB function applied to value column.
          DisplayDBFunction:
            type: object
            description: Parsed AST for display DB function.
          valueDBFunction:
            type: object
            description: Parsed AST for value DB function.
```

## 5. Layout & Groups (`LayoutConfig` & `GroupConfig`)

**In simple terms:** Controls **spacing, paper size, and data grouping**. Standard Ad-Hoc reports (`minimal`) simply flow vertically and rarely need this section. Paginated printable reports (`detailed`) use `layout.page` for paper setup and `groups` to repeat headers/subtotals per category (for example, per customer or region).

### Key Settings at a Glance

| Setting | What it controls | Common Values / Example | Required? |
| :--- | :--- | :--- | :--- |
| `layout.flow` | Arrangement direction in `minimal` reports | `vertical` | Optional |
| `layout.gap` | Space in pixels between elements | `16` | Optional |
| `layout.page.size` | Paper size for `detailed` printable reports | `A4`, `Letter` | Required for `detailed` |
| `layout.page.orientation` | Page direction | `portrait` or `landscape` | Optional (`portrait`) |
| `layout.page.margins` | Top, bottom, left, right page spacing | `{ top: 15, bottom: 15, left: 12, right: 12 }` | Optional |
| `groups[].id` / `name` | Defines a data group linked from `groupHeader` / `groupFooter` bands | `id: customerGroup`, `name: customer_id` | Optional |

### Technical Schema Definition

```yaml
$defs:
  LayoutConfig:
    type: object
    description: Layout settings for flow (minimal), or paginated page setup (detailed).
    additionalProperties: false
    properties:
      flow:
        type: string
        description: Flow layout direction for minimal profile models.
        examples:
          - vertical
      gap:
        type: number
        description: Spacing gap in pixels between elements in flow layouts.
        examples:
          - 16
      page:
        type: object
        description: Page geometry and margins required for paginated detailed reports.
        additionalProperties: false
        properties:
          size:
            type: string
            description: Paper size identifier.
            examples:
              - A4
          orientation:
            type: string
            description: Page orientation.
            enum:
              - portrait
              - landscape
            default: portrait
            examples:
              - portrait
          unit:
            type: string
            description: Measurement unit for page dimensions and margins.
            examples:
              - mm
          margins:
            type: object
            description: Page margins.
            additionalProperties: false
            properties:
              top:
                type: number
                description: Top margin.
                examples:
                  - 15
              bottom:
                type: number
                description: Bottom margin.
                examples:
                  - 15
              left:
                type: number
                description: Left margin.
                examples:
                  - 12
              right:
                type: number
                description: Right margin.
                examples:
                  - 12
  GroupConfig:
    type: object
    description: Report data group definition referenced by groupHeader and groupFooter bands via groupRef.
    additionalProperties: false
    anyOf:
      - required:
          - id
      - required:
          - name
    properties:
      id:
        type: string
        description: Unique group identifier matched by bands[].groupRef.
        examples:
          - customerGroup
      name:
        type: string
        description: Group name or grouping field reference.
        examples:
          - customer_id
```

## 6. Report Bands (`BandConfig`)

**In simple terms:** Bands are the **visual sections (rows/containers)** of your report. In `minimal` Ad-Hoc reports, almost every chart or table lives inside one band named `Minimal`. In `detailed` paginated reports, you can split content across `title`, `pageHeader`, `header`, `groupHeader`, `detail`, `groupFooter`, `footer`, and `summary`.

### Key Settings at a Glance

| Setting | What it controls | Common Values / Example | Required? |
| :--- | :--- | :--- | :--- |
| `name` | Section slot name | `Minimal` (Ad-Hoc), `header`, `detail`, `footer`, `title`, `pageHeader`, `groupHeader`, `groupFooter`, `summary` | **Yes** |
| `label` | Friendly section title for readability | `Analysis Body` | Optional |
| `height` | Section height (used in `detailed` profile) | `120` | Optional |
| `groupRef` | Connects a `groupHeader`/`groupFooter` band to a group in `model.groups` | `customerGroup` | Optional |
| `elements` | List of charts, tables, cards, maps, or labels inside this band | Array of visualization objects | Recommended |

### Technical Schema Definition

```yaml
$defs:
  BandConfig:
    type: object
    description: Report band container holding positioned or flow elements.
    required:
      - name
    additionalProperties: false
    properties:
      name:
        type: string
        description: Band section identifier. Standard HReport models use "header" and "Minimal"; detailed reports support paginated bands.
        enum:
          - Minimal
          - title
          - pageHeader
          - columnHeader
          - header
          - groupHeader
          - detail
          - groupFooter
          - columnFooter
          - pageFooter
          - lastPageFooter
          - footer
          - summary
          - noData
        examples:
          - Minimal
      label:
        type: string
        description: Human-readable band label.
        examples:
          - Analysis Body
      height:
        type: number
        description: Band height in layout units used by the detailed profile.
        examples:
          - 120
      groupRef:
        type: string
        description: References an id or name from model.groups[] for groupHeader or groupFooter bands.
        examples:
          - customerGroup
      elements:
        type: array
        description: Visualizations, tables, text blocks, fields, or structural elements placed inside this band.
        items:
          $ref: "#/$defs/BandElement"
```

## 7. Visual Encodings & Colors (`RgbaColor`, `EncodingChannelValue`, `EncodingsMap`)

**In simple terms:** Think of `encodings` as **"which column goes where on my chart."** Instead of memorizing chart-library internals, you map your query columns to intuitive visual roles like Horizontal Axis (`x-axis`), Vertical Axis (`y-axis`), Slice/Legend Color (`color`), Bubble Size (`size`), Data Labels (`label`), and Hover Tooltips (`tooltip`).

### Key Settings at a Glance

| Channel / Setting | What it does on a chart | Example | Required? |
| :--- | :--- | :--- | :--- |
| `x-axis` | Categories, dates, or columns shown left-to-right (or columns shelf) | `x-axis: category` | Depends on chart |
| `y-axis` | Numbers / metrics measured vertically (or rows shelf) | `y-axis: total_amount` | Depends on chart |
| `color` | Splits bars/lines/pie slices by a category or colors by metric intensity | `color: region` | Optional |
| `size` | Scales bubble/point/treemap sizes by a numeric field | `size: quantity` | Optional |
| `label` | Prints values directly onto bars, points, or slices | `label: total_amount` | Optional |
| `tooltip` | Extra columns shown when hovering the mouse over a data point | `tooltip: [profit, discount]` | Optional |
| `shape` | Changes marker icons/shapes by category in scatter or map charts | `shape: category` | Optional |
| `detail` | Breaks data into finer granularity without adding colors/axes | `detail: order_id` | Optional |
| `RgbaColor` | Color tone with Red/Green/Blue (`0–255`) and transparency (`a: 0–1`) | `{ r: 51, g: 122, b: 183, a: 1 }` | Optional |

### Technical Schema Definition

```yaml
$defs:
  RgbaColor:
    type: object
    description: RGBA color object with r, g, b (0-255) and alpha a (0-1).
    additionalProperties: false
    properties:
      r:
        type: number
        description: Red channel (0-255).
      g:
        type: number
        description: Green channel (0-255).
      b:
        type: number
        description: Blue channel (0-255).
      a:
        type: number
        description: Alpha opacity (0-1).
  EncodingChannelValue:
    oneOf:
      - type: string
        description: Output field alias name from data.fields[] bound to this encoding channel.
      - $ref: "#/$defs/FieldEntry"
      - type: array
        description: Multiple fields bound to this encoding channel.
        items:
          $ref: "#/$defs/FieldEntry"
  EncodingsMap:
    type: object
    description: Grammar of Graphics (GoG) visual channel mappings.
    additionalProperties: false
    properties:
      x-axis:
        $ref: "#/$defs/EncodingChannelValue"
        description: Horizontal axis or column shelf fields.
      y-axis:
        $ref: "#/$defs/EncodingChannelValue"
        description: Vertical axis or row shelf measure or dimension fields.
      color:
        $ref: "#/$defs/EncodingChannelValue"
        description: Color mark encoding fields for grouping or heat intensity.
      size:
        $ref: "#/$defs/EncodingChannelValue"
        description: Size mark encoding fields for bubbles, points, or treemap tiles.
      label:
        $ref: "#/$defs/EncodingChannelValue"
        description: Data label mark encoding fields.
      tooltip:
        $ref: "#/$defs/EncodingChannelValue"
        description: Tooltip mark encoding fields displayed on hover.
      shape:
        $ref: "#/$defs/EncodingChannelValue"
        description: Shape mark encoding fields for point, scatter, or map markers.
      detail:
        $ref: "#/$defs/EncodingChannelValue"
        description: Detail granularity mark encoding fields without visual channel mapping.
```

## 8. Visualization Elements (`BandElement`)

**In simple terms:** Each item inside `bands[].elements[]` is a **single chart, table, KPI card, map, text heading, or data field** shown in your report. Pick what to show via `type`, connect your columns via `encodings` (or `columns` for tables), and customize look-and-feel with `title`, `legend`, `axes`, `colors`, `formatting`, `referenceLines`, and `options`.

### Key Settings at a Glance

| Setting | What it controls | Common Values / Example | Required? |
| :--- | :--- | :--- | :--- |
| `type` | Visualization widget type | `bar`, `line`, `area`, `pie`, `doughnut`, `table`, `pivot`, `card`, `kpi`, `scatter`, `treemap`, `radar`, `gridChart`, `map`, `text`, `field` | **Yes** |
| `id` | Unique name for this chart/widget across all bands | `primary-viz` | Recommended |
| `encodings` | Maps query columns to `x-axis`, `y-axis`, `color`, `size`, etc. | `{ x-axis: category, y-axis: total_amount }` | For charts/KPIs |
| `columns` | Column list for `table` elements | `["category", "total_amount"]` | For tables |
| `position` | Element coordinates & size (used in the `detailed` profile) | `{ x: 0, y: 0, width: 6, height: 4 }` | For `detailed` |
| `title` / `subtitle` | Chart heading text & styling | `"Sales Overview"` | Optional |
| `legend` | Show/hide legend and its position (`top`, `bottom`, `left`, `right`) | `{ show: true, legendPosition: "right" }` | Optional |
| `axes` | Axis titles, rotation, number formats, gridlines, min/max bounds | Axis configuration object | Optional |
| `colors` | Custom color palette and conditional threshold highlighting | Palette list or conditional rules | Optional |
| `formatting` | Currency symbols, decimal places, prefixes/suffixes | Number & date format rules | Optional |
| `referenceLines` | Target, average, min, or max benchmark lines on charts | Threshold reference lines | Optional |
| `options` | Chart-specific tweaks (`options.bar`, `options.line`, `options.table`, `options.card`, `options.radial`, `options.map`, etc.) | `{ bar: { barType: "stacked" } }` | Optional |

### Technical Schema Definition

```yaml
$defs:
  BandElement:
    type: object
    description: Visualization widget, table, text label, field binding, or structural element inside a band.
    required:
      - type
    allOf:
      - if:
          properties:
            type:
              const: field
        then:
          required:
            - field
    properties:
      id:
        type: string
        description: Element identifier.
        examples:
          - primary-viz
      type:
        type: string
        description: Visualization chart type or structural band element type.
        enum:
          - table
          - gridTable
          - s2
          - s2Chart
          - pivot
          - syncChart
          - bar
          - chart
          - antcharts
          - line
          - area
          - point
          - scatter
          - pie
          - arc
          - doughnut
          - donut
          - waterfall
          - radar
          - progress
          - relation
          - treemap
          - calendar
          - wordCloud
          - gridChart
          - gridBar
          - gridLine
          - gridArea
          - gridPoint
          - gridTick
          - gridPie
          - gridArc
          - gridDoughnut
          - gridHeatmap
          - gridText
          - card
          - kpi
          - trendCard
          - antCard
          - map
          - mapChart
          - mapPoint
          - mapLine
          - mapHeatmap
          - vf
          - text
          - field
          - image
          - pageBreak
        examples:
          - bar
      subType:
        type: string
        description: Sub-visualization variant.
        examples:
          - line
      dualAxis:
        type: boolean
        description: Enables dual-axis combination mode and routes rendering to GridChart.
        default: false
        examples:
          - true
      value:
        type: string
        description: Text content for "text" elements.
        examples:
          - Travel Cost by Destination
      field:
        type: string
        description: Bound data field name (required when element type is "field").
        examples:
          - customer_name
      position:
        type: object
        description: Explicit coordinates and dimensions for the detailed profile.
        additionalProperties: false
        properties:
          x:
            type: number
            description: Horizontal coordinate or grid column.
          y:
            type: number
            description: Vertical coordinate or grid row.
          width:
            type: number
            description: Element width.
          height:
            type: number
            description: Element height.
      style:
        type: object
        description: Typography and box styling for text or header elements.
        properties:
          show:
            type: boolean
            description: Displays the title or text element.
            default: false
          value:
            type: string
            description: Text value override.
          padding:
            type: number
            description: Padding in pixels.
            default: 0
          fontSize:
            type: number
            description: Font size in pixels.
            examples:
              - 18
          bold:
            type: boolean
            description: Renders text in bold.
            examples:
              - true
          fontColor:
            $ref: "#/$defs/RgbaColor"
            description: Text color in RGBA format.
          alignment:
            type: string
            description: Horizontal alignment.
            default: center
            examples:
              - left
              - center
              - right
          position:
            type: string
            description: Vertical placement.
            default: top
            examples:
              - top
              - bottom
      columns:
        type: array
        description: Column definitions for "table" elements.
        items:
          oneOf:
            - type: string
              description: Result field name.
            - type: object
              properties:
                field:
                  type: string
                  description: Bound result field name.
                label:
                  type: string
                  description: Column header label.
                width:
                  type: number
                  description: Column width.
                format:
                  type: string
                  description: Cell display format string.
      encodings:
        $ref: "#/$defs/EncodingsMap"
      series:
        type: array
        description: Per-measure series overrides for multi-series or dual-axis charts.
        items:
          type: object
          additionalProperties: false
          properties:
            field:
              type: string
              description: Target measure field alias.
              examples:
                - avg_margin
            type:
              type: string
              description: Per-series chart mark type.
              examples:
                - line
            viz:
              type: string
              description: Fallback sub-type in dualAxis mode.
              default: line
              examples:
                - line
            color:
              type: string
              description: Series hex or CSS color override.
              examples:
                - "#F59E0B"
            encodings:
              $ref: "#/$defs/EncodingsMap"
      title:
        oneOf:
          - type: string
          - type: object
        description: Visualization title shorthand string or styling object.
      subtitle:
        oneOf:
          - type: string
          - type: object
        description: Visualization subtitle shorthand string or styling object.
      colors:
        type: object
        description: Theme palette, conditional color formatting, and series color palette overrides.
        additionalProperties: false
        properties:
          theme:
            type: object
            description: Chart color theme configuration.
            additionalProperties: false
            properties:
              colorPalette:
                type: array
                default: []
                description: Theme palette colors.
              customColors:
                type: array
                default: []
                description: User-defined custom color list.
              enableCustomColors:
                type: boolean
                default: false
                description: Enables customColors over paletteName.
              paletteName:
                type: string
                default: ""
                description: Selected palette name.
          conditional:
            type: object
            description: Conditional color rules mapped to properties.formatColor.
            additionalProperties: false
            properties:
              field:
                type: string
                description: Target field alias for conditional coloring.
              defaultColor:
                $ref: "#/$defs/RgbaColor"
                description: Default color when no condition matches.
              showAll:
                type: boolean
                default: false
                description: Applies conditional color across all series.
              dataColors:
                type: array
                default: []
                description: Data color rule tuples.
              formatColorStyle:
                type: string
                default: ""
                description: Conditional color style mode.
              minimum:
                $ref: "#/$defs/RgbaColor"
                description: Gradient minimum color.
              maximum:
                $ref: "#/$defs/RgbaColor"
                description: Gradient maximum color.
              backgroundColor:
                type: boolean
                default: false
                description: Applies color to cell background.
              enableSteps:
                type: boolean
                default: false
                description: Enables stepped color buckets.
              steps:
                oneOf:
                  - type: number
                  - type: "null"
                default: null
                description: Number of stepped color buckets.
              enableReverse:
                type: boolean
                default: false
                description: Reverses gradient color scale.
              minValue:
                type: number
                default: 0
                description: Scale minimum threshold.
              maxValue:
                type: number
                default: 0
                description: Scale maximum threshold.
              centerValue:
                type: number
                default: 0
                description: Diverging midpoint threshold.
              enableAdvanceSteps:
                type: boolean
                default: false
                description: Enables custom step breakpoints.
          palette:
            type: object
            description: Custom series and category color map (chartColorPalette).
      axes:
        type: object
        description: Axis ranges, grid lines, synchronization, and axis title visibility.
        additionalProperties: false
        properties:
          fields:
            type: array
            default: []
            description: Per-axis range and visibility configuration.
            items:
              type: object
              properties:
                field:
                  type: string
                  description: Target axis field alias.
                data:
                  type: object
                  description: Axis range settings.
                  properties:
                    hide:
                      type: boolean
                      default: false
                      description: Hides this axis.
                    minRange:
                      oneOf:
                        - type: number
                        - type: string
                      default: ""
                      description: Explicit axis minimum value.
                    maxRange:
                      oneOf:
                        - type: number
                        - type: string
                      default: ""
                      description: Explicit axis maximum value.
                    gridLines:
                      type: array
                      default: []
                      description: Axis grid line configuration.
                    synchronize:
                      type: boolean
                      default: false
                      description: Synchronizes axis scale.
                    showAxisName:
                      type: boolean
                      default: false
                      description: Displays axis name.
                    showGridChartAxisName:
                      type: boolean
                      default: true
                      description: Displays axis name on GridChart.
                    applyRangeOn:
                      type: string
                      description: Target field alias to apply range on.
          gridLines:
            type: array
            default: []
            description: Top-level grid line settings.
          synchronize:
            type: boolean
            default: false
            description: Synchronizes dual axes.
          showAxisName:
            type: boolean
            default: false
            description: Displays axis titles on standard charts.
          showGridChartAxisName:
            type: boolean
            default: true
            description: Displays axis titles on GridChart.
      labels:
        type: object
        description: Data label placement, rotation, offset, and typography.
        additionalProperties: false
        properties:
          rotateLabels:
            type: boolean
            default: false
            description: Rotates axis or data labels.
          labelsColor:
            type: object
            default: {}
            description: Label color overrides.
          position:
            type: string
            default: middle
            description: Label placement position.
          offsetX:
            type: number
            default: 0
            description: Horizontal pixel offset.
          offsetY:
            type: number
            default: 0
            description: Vertical pixel offset.
          fontSize:
            type: number
            default: 12
            description: Label font size in pixels.
      legend:
        type: object
        description: Chart legend visibility and placement.
        additionalProperties: false
        properties:
          show:
            type: boolean
            description: Controls whether the legend is displayed.
            examples:
              - true
              - false
          legendPosition:
            type: string
            default: right
            description: Legend docking position.
            examples:
              - bottom
      formatting:
        type: object
        description: Numeric, date, time, and dateTime field display formatting rules.
        additionalProperties: false
        properties:
          showAll:
            type: boolean
            default: false
            description: Applies formatting rules across all matching fields.
          formatFields:
            type: array
            default: []
            description: Per-field formatting overrides.
            items:
              type: object
              properties:
                field:
                  type: string
                  description: Target field alias to format.
                values:
                  type: object
                  description: Numeric, date, time, or dateTime format options preserving exact codebase keys.
                  properties:
                    thousandSperator:
                      type: boolean
                      default: false
                      description: Enables thousand separator grouping (exact codebase spelling).
                    decimalPlace:
                      type: number
                      default: 2
                      description: Decimal precision digits.
                    prefix:
                      type: string
                      default: ""
                      description: Numeric prefix string.
                    suffix:
                      type: string
                      default: ""
                      description: Numeric suffix string.
                    displayUnits:
                      type: string
                      default: None
                      description: Abbreviation units.
                    percentage:
                      type: boolean
                      default: false
                      description: Displays numeric value as percentage.
                    numberCustom:
                      type: string
                      default: ""
                      description: Custom number format mask.
                    day:
                      type: string
                      default: dayNumWithZero
                      description: Day format token.
                    week:
                      type: string
                      default: none
                      description: Week format token.
                    month:
                      type: string
                      default: monthNumWithZero
                      description: Month format token.
                    quarter:
                      type: string
                      default: none
                      description: Quarter format token.
                    year:
                      type: string
                      default: 4digit
                      description: Year format token.
                    dateSeperator:
                      type: string
                      default: "-"
                      description: Date separator character (exact codebase spelling).
                    dateCustom:
                      type: string
                      default: ""
                      description: Custom date format pattern.
                    hour:
                      type: string
                      default: 24hr
                      description: Hour format token.
                    minute:
                      type: string
                      default: mintuesNumber
                      description: Minute format token (exact codebase spelling).
                    second:
                      type: string
                      default: secondsNumber
                      description: Second format token.
                    milliSecond:
                      type: string
                      default: milliSecondsNumber
                      description: Millisecond format token.
                    timeSeperator:
                      type: string
                      default: ":"
                      description: Time separator character (exact codebase spelling).
                    timeCustom:
                      type: string
                      default: ""
                      description: Custom time format pattern.
                    apply:
                      type: array
                      items:
                        type: string
                      description: UI surfaces where formatting is applied.
                    isApplyClicked:
                      type: boolean
                      default: false
                      description: Tracks explicit format apply state.
                    autoFormatting:
                      type: boolean
                      description: Enables automatic formatting presets.
                    enableCustomFormatting:
                      type: boolean
                      default: false
                      description: Enables custom format string.
      referenceLines:
        type: array
        description: Horizontal or vertical reference lines plotted across the chart.
        items:
          type: object
          properties:
            field:
              type: string
              description: Target measure alias or "All".
              examples:
                - All
                - sum_travel_cost
            display:
              type: string
              description: Optional display name when different from field.
            referenceType:
              type: string
              default: Line
              description: Reference marker type.
            value:
              oneOf:
                - type: number
                - type: string
              default: ""
              description: Threshold value where the reference line is drawn.
              examples:
                - 50000
            enabled:
              type: boolean
              default: true
              description: Enables rendering of this reference line.
            isStatic:
              type: boolean
              default: true
              description: Uses a static constant value rather than a dynamic aggregation.
      options:
        type: object
        description: Chart-specific and feature-specific visualization options across all 16 OPTION_PROP_GROUPS.
        additionalProperties: false
        properties:
          bar:
            type: object
            description: Bar chart options.
            additionalProperties: false
            properties:
              barType:
                type: string
                default: stacked
                description: Bar arrangement mode.
              maxBarWidth:
                type: number
                default: 180
                description: Maximum bar width in pixels.
              autoFit:
                type: boolean
                default: true
                description: Automatically scales bar width to available space.
          line:
            type: object
            description: Line chart options.
            additionalProperties: false
            properties:
              smooth:
                type: boolean
                default: false
                description: Renders curved spline lines when true.
          radial:
            type: object
            description: Pie, doughnut, and arc chart options.
            additionalProperties: false
            properties:
              showRadial:
                type: boolean
                default: false
                description: Shows radial display.
              showRadialLabel:
                type: boolean
                default: false
                description: Shows radial labels.
              showRadialValue:
                type: boolean
                default: false
                description: Shows radial numeric values.
              showDoughnutTitle:
                type: boolean
                default: false
                description: Displays center title inside doughnut chart.
              doughnutTitle:
                type: string
                default: ""
                description: Center doughnut title text.
              doughnutPrefixType:
                type: string
                default: selectIcon
                description: Doughnut prefix type.
              doughnutSuffixType:
                type: string
                default: selectIcon
                description: Doughnut suffix type.
              doughnutPrefix:
                type: string
                default: ""
                description: Doughnut prefix text or icon.
              doughnutSuffix:
                type: string
                default: ""
                description: Doughnut suffix text or icon.
              chartType:
                type: string
                default: Arc
                description: Radial chart style.
          card:
            type: object
            description: KPI Card and Trend Card options.
            additionalProperties: false
            properties:
              showTitle:
                type: boolean
                default: true
                description: Shows KPI card title.
              title:
                type: string
                default: ""
                description: Custom KPI card title.
              prefixType:
                type: string
                default: selectIcon
                description: Card prefix type.
              suffixType:
                type: string
                default: selectIcon
                description: Card suffix type.
              prefix:
                type: string
                default: ""
                description: Card value prefix.
              suffix:
                type: string
                default: ""
                description: Card value suffix.
              prefixColor:
                $ref: "#/$defs/RgbaColor"
                description: Card prefix color.
              suffixColor:
                $ref: "#/$defs/RgbaColor"
                description: Card suffix color.
              isTrend:
                type: boolean
                default: false
                description: Enables trend comparison mode.
              displayTrend:
                type: array
                items:
                  type: string
                default:
                  - trend
                  - value
                description: Trend card displayed metrics.
              trendPagination:
                type: number
                default: 2
                description: Trend card pagination limit.
              trendPrefix:
                type: string
                default: vs.
                description: Trend comparison prefix text.
              trendPrefixPosition:
                type: string
                default: center
                description: Trend prefix alignment.
              cardView:
                type: string
                default: entireView
                description: Card sizing mode.
              cardWidth:
                type: number
                default: 0
                description: Explicit card width.
              cardHeight:
                type: number
                default: 0
                description: Explicit card height.
          table:
            type: object
            description: Standard Table pagination and scroll options.
            additionalProperties: false
            properties:
              recordsPerPage:
                type: number
                default: 10
                description: Rows displayed per table page.
              horizontalScroll:
                type: boolean
                default: false
                description: Enables horizontal scrolling.
              fetchAllRecords:
                type: boolean
                default: false
                description: Fetches all records instead of paging.
              showHiddenFields:
                type: boolean
                default: false
                description: Displays hidden fields in the table.
              disableDefaultOptions:
                type: boolean
                default: false
                description: Disables default table menu options.
          crosstab:
            type: object
            description: Pivot and GridTable totals and collapse options.
            additionalProperties: false
            properties:
              showGrandTotals:
                type: boolean
                default: false
                description: Shows grand totals.
              showRowGrandTotals:
                type: boolean
                default: false
                description: Shows row grand totals.
              showColumnGrandTotals:
                type: boolean
                default: false
                description: Shows column grand totals.
              showSubTotals:
                type: boolean
                default: false
                description: Shows subtotals.
              showRowSubTotals:
                type: boolean
                default: false
                description: Shows row subtotals.
              showColumnSubTotals:
                type: boolean
                default: false
                description: Shows column subtotals.
              grandTotalsPosition:
                type: string
                default: Bottom
                description: Placement of grand totals.
              subTotalsPosition:
                type: string
                default: Auto
                description: Placement of subtotals.
              crosstabCollapse:
                type: string
                default: None
                description: Default expand or collapse state.
          map:
            type: object
            description: MapChart viewport and geographic role options.
            additionalProperties: false
            properties:
              mapStyle:
                type: string
                default: normal
                description: Base map tile style.
              longitude:
                type: number
                default: 0
                description: Initial map center longitude.
              latitude:
                type: number
                default: 0
                description: Initial map center latitude.
              zoom:
                type: number
                default: 2
                description: Initial map zoom level.
              geographicRoles:
                type: object
                description: Mapping of field aliases to geographic roles used for GeoJSON loading.
                additionalProperties:
                  type: string
                  enum:
                    - city
                    - state
                    - country
                    - world
          progress:
            type: object
            description: Progress, ring, and gauge chart options.
            additionalProperties: false
            properties:
              isStatic:
                type: boolean
                default: true
                description: Uses a static numeric target when true, or a dynamic field alias when false.
              target:
                oneOf:
                  - type: number
                  - type: string
                default: 0
                description: Target value or field alias when isStatic is false.
              chartType:
                type: string
                default: ring
                description: Progress indicator style.
              showTargetAndValue:
                type: boolean
                default: false
                description: Displays both target and actual value.
              statisticType:
                type: string
                default: percentage
                description: Statistic calculation mode.
              20%:
                $ref: "#/$defs/RgbaColor"
                description: Color for 0-20% range.
              40%:
                $ref: "#/$defs/RgbaColor"
                description: Color for 20-40% range.
              60%:
                $ref: "#/$defs/RgbaColor"
                description: Color for 40-60% range.
              80%:
                $ref: "#/$defs/RgbaColor"
                description: Color for 60-80% range.
              100%:
                $ref: "#/$defs/RgbaColor"
                description: Color for 80-100% range.
          radar:
            type: object
            description: Radar chart options.
            additionalProperties: false
            properties:
              radarChartType:
                type: string
                default: area
                description: Radar rendering mode.
          shape:
            type: object
            description: Map and scatter marker shape options.
            additionalProperties: false
            properties:
              mapDefaultShape:
                type: string
                default: circle
                description: Default marker shape.
              mapShowAllShapes:
                type: boolean
                default: false
                description: Displays all available shape markers.
          charts:
            type: object
            description: Chart data-window pagination options.
            additionalProperties: false
            properties:
              enablePagination:
                type: boolean
                default: false
                description: Enables chart slice pagination.
              starts:
                type: number
                default: 0
                description: Start index.
              ends:
                type: number
                default: 10
                description: End index.
          relationChart:
            type: object
            description: Relation and Treemap chart options.
            additionalProperties: false
            properties:
              chartType:
                type: string
                default: treemap
                description: Relation visualization layout.
          canvas:
            type: object
            description: Report canvas size and alignment options.
            additionalProperties: false
            properties:
              width:
                type: number
                default: 0
                description: Canvas width (0 for auto).
              height:
                type: number
                default: 0
                description: Canvas height (0 for auto).
              view:
                type: string
                default: standard
                description: Canvas fit mode.
              align:
                type: string
                default: center
                description: Canvas alignment.
          tooltip:
            type: object
            description: Hover tooltip visibility and template options.
            additionalProperties: false
            properties:
              showTooltip:
                type: boolean
                default: true
                description: Enables chart hover tooltips.
              tooltipTemplate:
                type: string
                default: ""
                description: Custom HTML or Liquid tooltip template.
              isTemplateEdited:
                type: boolean
                default: false
                description: Tracks manual tooltip template edits.
              enableTemplate:
                type: boolean
                default: false
                description: Activates custom tooltipTemplate.
          filter:
            type: object
            description: Filter pane styling options.
            additionalProperties: false
            properties:
              filterHeaderBGColor:
                $ref: "#/$defs/RgbaColor"
                description: Filter header background color.
              filterHeaderTitleColor:
                $ref: "#/$defs/RgbaColor"
                description: Filter header title text color.
              filterBGColor:
                $ref: "#/$defs/RgbaColor"
                description: Filter body background color.
              filterListItemColor:
                $ref: "#/$defs/RgbaColor"
                description: Filter list item text color.
              filterListItemFontSize:
                type: number
                default: 14
                description: Filter list item font size.
              filterHeaderFontSize:
                type: number
                default: 12
                description: Filter header font size.
          cache:
            type: object
            description: Report query caching configuration.
            additionalProperties: false
            properties:
              isCacheEnabled:
                type: boolean
                default: false
                description: Enables cached report query execution.
              interval:
                type: string
                default: "00:00:01"
                description: Cache refresh interval (HH:mm:ss).
      customChart:
        type: object
        description: Custom VF or JavaScript visualization configuration.
        additionalProperties: false
        properties:
          selected:
            type: boolean
            default: false
            description: Marks custom chart mode as selected.
          drawer:
            type: boolean
            default: false
            description: Custom chart editor drawer visibility.
          code:
            type: string
            default: ""
            description: Custom chart script code.
          applied:
            type: boolean
            default: false
            description: Applies custom chart rendering.
```

## 9. Advanced Settings (`AdvanceConfig`)

**In simple terms:** Optional power-user settings for **custom branding, interactivity, and drill-through navigation**. Leave this section out unless you want custom CSS styling, JavaScript lifecycle hooks, clickable drill-down/drill-through reports, subtotals, or viewer toolbar defaults.

### Key Settings at a Glance

| Setting | What it controls | Common Values / Example | Required? |
| :--- | :--- | :--- | :--- |
| `styles` | Custom CSS stylesheet string or object applied to the report container | `".hi-report-container { padding: 12px; }"` | Optional |
| `scripts` | Custom JavaScript hooks (`preExecution`, `preFetch`, `postFetch`, `postExecution`) | `{ postExecution: "..." }` | Optional |
| `analytics` | Analytical toggles such as subtotals | `{ subTotals: true }` | Optional |
| `drill` | Configures drill-down filtering or drill-through links to another report | `{ drillDown: true, drillThrough: false }` | Optional |
| `ui` | Viewer UI flags (`interactiveMode`, `showAllVisualizations`, `tableRecordsPerPage`) | `{ interactiveMode: true, tableRecordsPerPage: 10 }` | Optional |

### Technical Schema Definition

```yaml
$defs:
  AdvanceConfig:
    type: object
    description: Advanced report customization including CSS styles, lifecycle scripts, analytics, drill-down and drill-through, and UI behavior.
    additionalProperties: false
    properties:
      styles:
        oneOf:
          - type: string
            description: Shorthand custom CSS string.
          - type: object
            properties:
              css:
                type: string
                description: Active CSS stylesheet.
              saved:
                type: string
                description: Saved stylesheet snapshot.
              custom:
                type: string
                description: Additional custom CSS.
        description: Custom CSS styles as a shorthand string or structured object.
        examples:
          - ".hi-report-container { padding: 12px; }"
      scripts:
        type: object
        description: JavaScript lifecycle hooks executed during report rendering and query execution.
        additionalProperties: false
        properties:
          preExecution:
            type: string
            description: Script executed before report rendering.
          preFetch:
            type: string
            description: Script executed before fetching data (hosts setFilterExpression).
          postFetch:
            type: string
            description: Script executed after query data is fetched.
          postExecution:
            type: string
            description: Script executed after visualization renders.
          custom:
            type: array
            description: Additional custom script entries.
            items:
              type: object
      analytics:
        oneOf:
          - type: object
            additionalProperties:
              type: boolean
            description: Compact map of enabled analytics keys.
          - type: array
            items:
              type: object
            description: Array of analytics configuration entries.
        description: Analytics toggles such as subTotals.
        examples:
          - subTotals: true
      drill:
        type: object
        description: Drill-down and drill-through navigation configuration.
        additionalProperties: false
        properties:
          drillDown:
            type: boolean
            default: false
            description: Enables drill-down interactivity.
          drillThrough:
            type: boolean
            default: false
            description: Enables drill-through to target reports.
          drillDownList:
            type: array
            default: []
            description: Configured drill-down filter definitions.
          currentDrillDown:
            type: string
            default: ""
            description: Active drill-down level.
          drillThroughList:
            type: array
            default: []
            description: Configured drill-through target reports and parameter mappings.
          enableDrillthroughReportLink:
            type: boolean
            default: false
            description: Enables clickable drill-through links in report cells.
      ui:
        type: object
        description: Report viewer UI flags and table page size.
        additionalProperties: false
        properties:
          interactiveMode:
            type: boolean
            default: false
            description: Enables interactive click actions.
          toolbarConfig:
            type: object
            description: Viewer toolbar configuration.
            properties:
              selectable:
                type: boolean
                default: false
                description: Enables selectable items in the toolbar.
          showAllVisualizations:
            type: boolean
            default: true
            description: Displays all visualizations in the picker.
          showHiddenColumns:
            type: boolean
            default: false
            description: Shows hidden column fields.
          showHiddenRows:
            type: boolean
            default: false
            description: Shows hidden row fields.
          tableRecordsPerPage:
            type: number
            default: 10
            description: Default table page size.
```

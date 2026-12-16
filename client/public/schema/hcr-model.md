# Helical Insight HCR Model Guide & Schema Reference

An **HCR Model** is a portable YAML or JSON blueprint for a **Helical Canned Report (HCR)**. It describes the report datasets, parameters, page layout, bands, and the tables, crosstabs, charts, text, images, and lines placed inside those bands.

> **Tip for Non-Code Users:** You do not have to memorize every property. Copy the **Quick Start** model into the HCR editor, replace the SQL and field names, then use suggestions (`Ctrl+Space`), hover descriptions, and `Ctrl+Click` on `$schema` to open this guide.

The examples in this guide use the travel sample: `Query1` reads `travel_details`, and `Query2` reads `dimdate` from the `SampleTravelDataDerby` datasource. `Query1` is a subdataset used by report elements; `Query2` is the separate main dataset.

## YAML and JSON Envelopes

HCR YAML uses the canonical documentation envelope:

```yaml
$schema: /schema/hcr-model
model:
  # HCR model body
```

HCR JSON is exported **without** the envelope. The JSON root is the model body itself (`version`, `type`, `profile`, `data`, `filters`, `layout`, `bands`). The editor format toggle converts between the wrapped YAML form and the unwrapped JSON form automatically.

## Quick Start: Complete HCR Model

The model below is a complete, valid HCR model with one main dataset, one subdataset, one filter, a title band, and a table. Copy it into the YAML editor and adjust the queries, fields, filter settings, and positions.

```yaml
$schema: /schema/hcr-model
model:
  version: '1.0'
  type: report
  profile: detailed
  data:
    - id: 1
      name: Query1
      query: 'select * from "travel_details"'
      datasource:
        id: '1'
        name: SampleTravelDataDerby
        type: global.jdbc
      fields:
        - name: travel_id
          type: Integer
        - name: travel_date
          type: Timestamp
        - name: travel_type
          type: String
        - name: travel_medium
          type: String
        - name: source_id
          type: Integer
        - name: source
          type: String
        - name: destination_id
          type: Integer
        - name: destination
          type: String
        - name: travel_cost
          type: Integer
        - name: mode_of_payment
          type: String
        - name: booking_platform
          type: String
        - name: travelled_by
          type: Integer
      groups:
        - name: travel_date
          expression: $F{travel_date}
        - name: travel_type
          expression: $F{travel_type}
      subDataset: true
    - id: 2
      name: Query2
      query: 'select * from "dimdate"'
      datasource:
        id: '1'
        name: SampleTravelDataDerby
        type: global.jdbc
      fields:
        - name: dim_id
          type: Integer
        - name: fiscal_year
          type: Date
        - name: modified_date
          type: Timestamp
        - name: date_key
          type: String
        - name: day_number
          type: String
        - name: fiscal_month_name
          type: String
        - name: fiscal_month_label
          type: String
        - name: created_date
          type: String
        - name: created_time
          type: String
        - name: rating
          type: String
      mainDataset: true
  filters:
    - id: 1
      name: TravelType
      dataType: String
      control: select
      multiple: true
      query: 'select distinct "travel_type" from "travel_details"'
      datasource:
        id: '1'
        name: SampleTravelDataDerby
        type: global.jdbc
  layout:
    title: Travel Details
    page:
      size: A4
      orientation: portrait
      margin:
        top: 20
        right: 20
        bottom: 20
        left: 20
  bands:
    - name: title
      label: Title
      elements:
        - id: travel-title
          type: text
          position:
            x: 0
            y: 0
            width: 555
            height: 36
          value: Travel Details
          style:
            fontSize: 20
            bold: true
            horizontalAlign: center
            fontFill: '#1f2933'
    - name: detail
      label: 'Detail'
      elements:
        - id: travel-table
          type: table
          position:
            x: 0
            y: 50
            width: 555
            height: 220
          dataset: 1
          columns:
            - field: travel_id
              label: Travel ID
            - field: travel_date
              label: Travel Date
              width: 143
            - field: travel_type
              label: Travel Type
            - field: travel_medium
              label: Travel Medium
          groupBy:
            - travel_date
            - travel_type
          bands:
            columnHeader: true
```

### How to customize this model

1. Replace each `data[].query` with your SQL and list every returned column in `fields`.
2. Mark exactly one separate query as `mainDataset: true`. Mark datasets used by tables, charts, and crosstabs as `subDataset: true`.
3. Change the filter control, or remove `filters` entries you do not need.
4. Update `columns` and group fields to match your fields.
5. Adjust `position` coordinates so elements fit inside the page width and band height.

## Root Structure

Every HCR model has exactly these seven root properties:

| Property | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `version` | string | Yes | Schema version. Must be `"1.0"`. |
| `type` | string | Yes | Document type. Must be `report`. |
| `profile` | string | Yes | Must be `detailed`. HCR models do not support `minimal`. |
| `data` | array | Yes | Datasets and their query, fields, groups, calculations, and parameters. |
| `filters` | array | Yes | Report parameters and their input controls. Use `[]` for no filters. |
| `layout` | object | Yes | Page setup, title, styles, calculations, and preview settings. |
| `bands` | array | Yes | Ordered report bands containing visual elements. |

The YAML envelope also accepts `$schema: /schema/hcr-model`. The HCR editor adds it when exporting YAML and strips the envelope when parsing.

## Datasets: `data`

Each dataset is addressed by its `id`. Report elements refer to that ID through their `dataset` property. A dataset is either the report's main dataset or a reusable subdataset, never both. Tables, charts, and crosstabs must reference subdatasets; they cannot reference the main dataset.

| Property | Description |
| :--- | :--- |
| `id` | Dataset identifier, referenced by filters and elements. |
| `name` | Dataset display name. |
| `query` | SQL text or a query configuration object. |
| `datasource` | Optional `{ id, name, type }` datasource descriptor. |
| `fields` | Array of `{ name, type }` column definitions. |
| `groups` | Array of `{ name, expression }` grouping expressions. |
| `calculations` | Dataset-level calculations. |
| `parameters` | Mapping parameters available to the dataset. |
| `mainDataset` | Marks the single primary report dataset. It is not used by report elements. |
| `subDataset` | Marks the dataset as reusable by tables, charts, and crosstabs. |
| `limit` | Set to `false` to disable the query limit. |

### Field Types

Use these exact model type names in `fields[].type`, calculation types, and filter `dataType` values:

```text
Boolean, Byte, Double, Float, Integer, Long, Short, String,
BigDecimal, BigInteger, Date, Time, Timestamp, Collection, UtilDate
```

### Subdataset Example

`Query1` is a subdataset over `travel_details`. Tables, charts, and crosstabs can reference it through `dataset: 1`.

```yaml
data:
  - id: 1
    name: Query1
    query: 'select * from "travel_details"'
    datasource:
      id: '1'
      name: SampleTravelDataDerby
      type: global.jdbc
    fields:
      - name: travel_id
        type: Integer
      - name: travel_date
        type: Timestamp
      - name: travel_type
        type: String
      - name: travel_medium
        type: String
      - name: source_id
        type: Integer
      - name: source
        type: String
      - name: destination_id
        type: Integer
      - name: destination
        type: String
      - name: travel_cost
        type: Integer
      - name: mode_of_payment
        type: String
      - name: booking_platform
        type: String
      - name: travelled_by
        type: Integer
    groups:
      - name: travel_date
        expression: $F{travel_date}
      - name: travel_type
        expression: $F{travel_type}
    subDataset: true
```

### Main Dataset Example

`Query2` is the separate main dataset and reads from `dimdate`. Report elements should not reference it; use a subdataset such as `Query1` for element data.

```yaml
data:
  - id: 2
    name: Query2
    query: 'select * from "dimdate"'
    datasource:
      id: '1'
      name: SampleTravelDataDerby
      type: global.jdbc
    fields:
      - name: dim_id
        type: Integer
      - name: fiscal_year
        type: Date
      - name: modified_date
        type: Timestamp
      - name: date_key
        type: String
      - name: day_number
        type: String
      - name: fiscal_month_name
        type: String
      - name: fiscal_month_label
        type: String
      - name: created_date
        type: String
      - name: created_time
        type: String
      - name: rating
        type: String
    mainDataset: true
```

### Calculation Example

Calculations can appear in a dataset or in `layout.calculations`. Calculations are referenced from text and chart expressions with `$V{calculationName}`.

```yaml
layout:
  calculations:
    - name: Count_dim_id1
      type: Integer
      calculation: Count
      expression: $F{dim_id}
      resetType: Report
```

### Group Example

```yaml
groups:
  - name: travel_date
    expression: $F{travel_date}
  - name: travel_type
    expression: $F{travel_type}
```

## Filters: `filters`

Each filter becomes a report parameter. Use `control` to choose the input widget.

| Control | Widget |
| :--- | :--- |
| `input` | Free text input. |
| `date` | Date picker. |
| `date range` | Start/end date picker. |
| `date and time` | Date and time picker. |
| `date and time range` | Start/end date and time picker. |
| `select` | Query-based dropdown list. |

| Property | Description |
| :--- | :--- |
| `id` | Filter identifier. |
| `name` | Parameter name used in query expressions. |
| `dataType` | One of the HCR field types. |
| `control` | Input widget from the table above. |
| `multiple` | Allows more than one selected value. |
| `disabled` | Renders the filter disabled. |
| `defaultValue` | Scalar default value. |
| `delimiters` | Optional `{ open, close }` delimiters. |
| `query` | Query text or configuration for a `select` control. |
| `datasource` | Datasource used by the filter query. |
| `appliesTo` | Array of `{ queryId, mappingExpression }` mappings. |

### Input Filter Example

`Parameter1` is a String input filter.

```yaml
filters:
  - id: 1
    name: Parameter1
    dataType: String
    control: input
```

### Select Filter Example

```yaml
filters:
  - id: 2
    name: TravelType
    dataType: String
    control: select
    multiple: true
    query: 'select distinct travel_type from "travel_details"'
    datasource:
      id: '1'
      name: SampleTravelDataDerby
      type: global.jdbc
    appliesTo:
      - queryId: 1
        mappingExpression: $F{travel_type}
```

### Date Range Filter Example

```yaml
filters:
  - id: 3
    name: TravelDate
    dataType: Timestamp
    control: date range
    defaultValue: '2015-09-01'
    appliesTo:
      - queryId: 1
        mappingExpression: $F{travel_date}
```

## Layout: `layout`

`layout` controls the printable page and report-wide styles.

| Property | Description |
| :--- | :--- |
| `title` | Report title stored in the layout. |
| `page.size` | `A3`, `A4`, `A5`, `Legal`, `Letter`, or `Tabloid`. |
| `page.orientation` | `portrait` or `landscape`. |
| `page.width`, `page.height` | Custom page dimensions in points. |
| `page.margin` | `{ top, right, bottom, left }` page margins. |
| `pageProperties` | Additional page-level options. |
| `calculations` | Report-level calculations. |
| `styles` | Named page, table, and crosstab styles. |
| `selectStyle` | Selected named page style. |
| `previewParameters` | `{ showParameters: false }` to hide the parameter panel in preview. |
| `groupProperties` | Group selection and options. |

### Page Layout Example

```yaml
layout:
  title: 'Untitled 1'
  page:
    size: A4
    orientation: portrait
    margin:
      top: 20
      right: 20
      bottom: 20
      left: 20
  previewParameters:
    showParameters: true
```

### Table Style Example

Named table and crosstab styles are stored in `layout.styles`. Element-level `style` objects are written directly on the element.

```yaml
layout:
  styles:
    - styleName: TABLE_TH
      tableId: travel-table
      borders: '1px solid #000103'
      lineStyles: '1px solid #000000'
      fill: '#F0F8FF'
      fontFill: '#000000'
      fontSize: 10
      appliesTo: tableHeaderFooter
```

## Bands: `bands`

Bands are rendered in this order when present:

```text
title, pageHeader, columnHeader, detail, columnFooter, summary,
lastPageFooter, noData, pageFooter, floating
```

Additional valid band names are `header`, `footer`, `groupHeader`, and `groupFooter`.

Each band requires a `name` and an `elements` array. `label` is optional.

```yaml
bands:
  - name: title
    label: 'Title'
    elements: []
  - name: detail
    label: 'Detail'
    elements: []
```

## Elements

Every element requires a unique `id` and a `type`.

| Type | Purpose |
| :--- | :--- |
| `table` | Detail table bound to a dataset. |
| `crosstab` | Cross-tabulation with rows, columns, and measures. |
| `chart` | Bar, line, pie, and other charts. |
| `text` | Static text or an expression. |
| `image` | Image from a path or resource ID. |
| `line` | Horizontal or vertical separator. |
| `pageBreak` | Forces a new page. |

### Common Element Properties

| Property | Description |
| :--- | :--- |
| `position` | `{ x, y, width, height }` in report units. |
| `style` | Inline style object. |
| `printRepeatedValues` | Repeats values in grouped tables. |

Quote the YAML key `'y'` when writing coordinates because `y` is reserved by some YAML parsers.

### Text Element

`value` writes static text. `expression` evaluates a field, variable, or calculation.

```yaml
- id: trip-count-label
  type: text
  position:
    x: 0
    'y': 0
    width: 200
    height: 24
  value: Date records
  style:
    bold: true
    fontSize: 12
```

```yaml
- id: trip-count-value
  type: text
  position:
    x: 220
    'y': 0
    width: 160
    height: 24
  expression: $V{Count_dim_id1}
  style:
    pattern: $#,##0
    horizontalAlign: right
```

### Table Element

Table columns use plain field names. `groupBy` repeats the column header and values for each group.

```yaml
- id: travel-table
  type: table
  position:
    x: 0
    'y': 50
    width: 555
    height: 220
  dataset: 1
  columns:
    - field: travel_id
      label: 'Travel ID'
      width: 120
    - field: travel_date
      label: 'Travel Date'
      width: 143
    - field: travel_type
      label: 'Travel Type'
    - field: travel_medium
      label: 'Travel Medium'
  groupBy:
    - travel_date
    - travel_type
  bands:
    columnHeader: true
    groupHeader: true
  tableConfig:
    addTableHeader: true
    addColumnHeader: true
```

### Crosstab Element

Crosstab `rows` and `columns` define the grouping axes. `measures` are aggregated with `aggregate`.

```yaml
- id: travel-crosstab
  type: crosstab
  position:
    x: 0
    'y': 50
    width: 555
    height: 300
  dataset: 1
  rows:
    - field: source
    - field: destination
  columns:
    - field: travel_type
    - field: travel_medium
  measures:
    - field: travel_id
      aggregate: Sum
    - field: source_id
      aggregate: Sum
  totals:
    grand:
      enabled: true
      position: bottom
    sub:
      enabled: true
      position: top
    measureHeaders: true
    totalsHeaders: true
```

### Chart Element

Chart field expressions use HCR expression syntax such as `$F{field}` and `$V{calculation}`.

This chart reads from the `Query1` subdataset.

```yaml
- id: travel-chart
  type: chart
  position:
    x: 67.11
    'y': 194
    width: 270
    height: 120
  dataset: 1
  chartType: bar
  xField: $F{travel_type}
  yField: $F{travel_id}
  colorField: $F{travel_type}
  labelField: $F{travel_type}
  theme: default
  style:
    title:
      expression: 'Travel by Type'
      fontSize: 12
      bold: true
      position: top
    legend:
      showLegend: true
      position: Bottom
    color:
      backColor: '#f8e71c'
      backgroundAlpha: 1
      foregroundAlpha: 1
      orientation: Horizontal
      seriesColors:
        - '#f8e71c'
        - '#417505'
        - '#d0021b'
        - '#417505'
        - '#f5a623'
        - '#6DC8EC'
        - '#945FB9'
        - '#FF9845'
        - '#1E9493'
        - '#FF99C3'
```

A second example uses `Query1` travel fields and includes the full chart style configuration:

```yaml
- id: node-3c1c4b3c-56f2-49f7-b0b5-3ae446478afc
  type: chart
  position:
    x: 0
    'y': 0
    width: 270
    height: 120
  dataset: 1
  chartType: bar
  xField: $F{travel_type}
  yField: $F{travel_id}
  colorField: $F{travel_type}
  style:
    title:
      expression: ''
      color: '#000000'
      fontSize: 10
      bold: false
      italic: false
      underline: false
      strikeThrough: false
      position: top
    subTitle:
      expression: ''
      color: '#000000'
      fontSize: 10
      bold: false
      italic: false
      underline: false
      strikeThrough: false
    legend:
      showLegend: true
      position: bottom
      foreColor: '#000000'
      backColor: '#fefefe'
      fontSize: 10
      bold: false
      italic: false
      underline: false
      strikeThrough: false
    label:
      color: '#000000'
      backgroundColor: '#fefefe'
      fontFamily: SansSerif
      fontSize: 10
      bold: false
      italic: false
      underline: false
      strikeThrough: false
      showLabels: true
    color:
      backColor: '#FFFFFF'
      backgroundAlpha: 1
      foregroundAlpha: 1
      orientation: Vertical
      seriesColors:
        - '#5B8FF9'
        - '#5AD8A6'
        - '#5D7092'
        - '#F6BD16'
        - '#6F5EF9'
        - '#6DC8EC'
        - '#945FB9'
        - '#FF9845'
        - '#1E9493'
        - '#FF99C3'
```

### Image Element

Use `imagePath` for a file path or `imageResourceId` for an uploaded report resource.

```yaml
- id: company-logo
  type: image
  position:
    x: 0
    'y': 0
    width: 120
    height: 60
  imagePath: /resources/company-logo.png
  style:
    scaleImage: RetainShape
    horizontalImageAlign: left
```

### Line Element

```yaml
- id: separator-line
  type: line
  position:
    x: 0
    'y': 40
    width: 555
    height: 1
  style:
    lineStyles: '1px solid #f8e71c'
```

### Page Break Element

```yaml
- id: page-break
  type: pageBreak
  position:
    x: 0
    'y': 0
    width: 0
    height: 0
```

## Inline Element Style Reference

Common element style properties include:

| Property | Description |
| :--- | :--- |
| `fontSize`, `fontFamily` | Text size and font family. |
| `bold`, `italic`, `underline`, `strikeThrough` | Text emphasis. |
| `fontFill` | Text color. |
| `fill` | Background color. |
| `horizontalAlign` | `left`, `center`, or `right`. |
| `verticalAlign` | `top`, `middle`, or `bottom`. |
| `borders` | Border string or per-side object. |
| `padding` | Number or per-side object. |
| `pattern` | Numeric or date format pattern. |
| `blankWhenNull` | Hide null values. |
| `printWhenDetailOverflows` | Print repeated detail content. |

```yaml
style:
  fontSize: 12
  fontFamily: DejaVu Sans
  bold: true
  italic: true
  fontFill: '#bd10e0'
  fill: '#b8e986'
  horizontalAlign: left
  verticalAlign: top
  borders: '1px solid #000103'
  lineStyles: '1px solid #f8e71c'
  padding: 1
  pattern: $#,##0
```

## Validation and Editor Help

The HCR editor validates the model against the HCR schema and the HCR contract:

- `version` must be `"1.0"`.
- `type` must be `report`.
- `profile` must be `detailed`.
- `data`, `filters`, and `bands` must be arrays.
- `layout` must be an object.
- Band elements must use a supported HCR element type.
- YAML `$schema` must be `/schema/hcr-model`.

Use `Ctrl+Space` for suggestions, hover a key for its description, and `Ctrl+Click` the `$schema` value to open this HCR guide.

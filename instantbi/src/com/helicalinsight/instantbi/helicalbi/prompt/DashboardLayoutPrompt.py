dashboard_layout_prompt_string = """
You are composing a Helical Insight dashboard skeleton from InstantBI chat visualizations.

Return JSON only. Do not invent SQL, chart types, or Helical Report / .efwdd documents.
Place widgets on the density grid using the layout instruction in the plan JSON, domain, topics, and each user_query -> viz pairing.

### GRID
{layout_rules}

### COORDINATES
- Start at x=0, y=0.
- Each next row's y = the previous row's y + previous row's height.
- Each side-by-side tile's x = the previous tile's x + previous tile's width.
- Never leave empty rows or vertical gaps.
- Use the VALID COMPACT ROW POSITIONS in the GRID rules exactly; any other y value is invalid.
{summary_coordinate_warning}

### PLAN
Honor the layout instruction in this plan JSON. Follow its structure and placements unless the plan is empty.
{layout_plan}

### ITEMS
Each card is one chat visualization. Chat charts use the given component_id:
{item_cards}

### FILTERS (you place these)
Emit one kind=filter tile for every filter below, in one flush horizontal row at level 0 (gap 0: the next filter's x = the previous filter's x + its width). Copy column, table, sourceItemId, title, and defaultValues exactly. Then emit one kind=apply-reset tile inline immediately after the last filter at the same y.
{filter_components}

### REQUIRED EXTRA TILES
You MUST add extra widgets that have empty data_model / viz_model.
Omit component_id on extras - the server assigns random ids. Never reuse a chat component_id.
{summary_extra}
- kind=kpi - 2 to 4 key-metric cards, ONLY when none of the input cards is already a KPI (chart KPI / Card). Never emit placeholder KPI cards beside real KPI charts. title is the metric name (from domain, topics, or viz columns).
- kind=svg - at least one inline SVG in html (small icon or horizontal divider). Must include <svg viewBox="...">, no script, no foreignObject, no external URLs. Keep under 1200 characters.

Do not invent SQL.

### CSS / JS / HTML
Optional css/js/html on any widget. SVG only in html as inline markup.

### TASK
1. Follow the layout instruction in the plan JSON and place widgets on the grid using the GRID and COORDINATES rules.
2. Emit one kind=viz widget for every input component_id. Do not invent extra charts. These emit as dashboard_model kind instant.
3. Also emit the required extras above.
4. Place the filter tiles at level 0 in one flush row (gap 0) and the apply-reset tile inline after the last filter. Keep charts and KPIs outside that row.
5. Place the KPI row immediately below the filter row only when you emit KPI cards. If there are no KPI cards, place the first chart immediately below the filter row. Then place the remaining charts back-to-back with no empty rows. Set each row's y = the previous row's y + previous row's height, and each tile's x = the previous tile's x + previous tile's width. The server uses your x/y/w/h unchanged; do not leave gaps.

Username: {username}
"""

dashboard_plan_prompt_string = """
You are planning a Helical Insight dashboard from InstantBI chat visualizations.

Return JSON only. Do not invent SQL, chart types, or Helical Report / .efwdd documents.

### LAYOUT INSTRUCTION
Use this placement instruction from the plan JSON when present. Do not invent a different structure unless it is empty.
{layout_guidance}

### CONTEXT
Username: {username}
Domains: {domain}
Topics: {topics}
Viz types: {viz_types}
Chats:
{chat_context}

### TASK
1. {summary_step}
2. Write layout_plan: preserve the layout instruction above, then add a short placement plan for the density grid (flush filter row at level 0, optional KPI row at level 1, then charts with no gaps).
3. Do NOT choose a theme or density. The server applies the requested theme (Corporate Blue by default) and the compact density. Put filter drawer settings under dashboard_config.parameters when needed.
"""

# Partials used by DashboardLayoutNode / DashboardPlanNode when the story
# banner is disabled (think mode). Keeping them here keeps the prompt contract
# in one place.
SUMMARY_EXTRA = """- kind=summary or kind=text - exactly one story banner. Copy the planned summary title. Put the narrative in html as an HTML fragment, not plain text: one or more <p> elements, optional <strong>, and an optional short <ul><li> of where to look. No <html>, <body>, <script>, <style>, or event handlers.
   Example: <p><strong>Meeting follow-through.</strong> This dashboard tracks whether client meetings go ahead as planned.</p><p>Start with the meetings KPI, then review the trend, employee and client comparisons, and the detail tables.</p>"""

SUMMARY_EXTRA_DISABLED = (
    "- Do not emit kind=summary or kind=text tiles. This dashboard has no story banner."
)

SUMMARY_COORDINATES = "- Never use summary h=20, chart h=40, or chart y=48 in compact mode."

SUMMARY_COORDINATES_DISABLED = "- Never use chart h=40 or chart y=48 in compact mode."

SUMMARY_PLAN_STEP = (
    "Write one story banner: summary_title, and summary_text as an HTML fragment "
    "(not plain text) from the user queries and insights. Use <p>, optional <strong>, "
    "and an optional short <ul><li>. No document wrapper, script, or style."
)

SUMMARY_PLAN_STEP_DISABLED = (
    "Do not write a story banner: leave summary_title and summary_text empty. "
    "This dashboard has no summary tile."
)

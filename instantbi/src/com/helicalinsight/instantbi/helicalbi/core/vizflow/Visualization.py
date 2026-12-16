import logging

from langchain_core.output_parsers import PydanticOutputParser
from langchain_core.prompts import PromptTemplate

from helicalbi.common.ChatManager import get_last_n_viz, add_viz_response
from helicalbi.common.LlmInvokeHelper import invoke_structured
from helicalbi.common.configuration import llm
from helicalbi.model.ModelState import ModelState
from helicalbi.model.output.viz.VizResponse import get_visualization_response_model
from helicalbi.prompt.FormatInstruction import (
    brief_format_instructions,
    format_instruction_string,
)
logger = logging.getLogger(__name__)


class Visualization:
    def process_flow(self, state: ModelState):
        logger.info("Visualization flow started")
        if state.get("skip"):
            return state

        user_query = state.get("query", "")

        sql = state["sql"]
        data_json = state["sql_result"]
        if isinstance(data_json, str) and data_json.startswith("Not"):
            state["skip"] = True
            return state
        data = data_json["data"]
        data_md = data_json["metadata"]
        data = data[:10]

        content = "Not generated"
        # Capture the plan's viz_hint before the selection LLM overwrites it.
        planned_hint = str(
            state.get("planned_viz_hint") or state.get("viz_hint") or ""
        ).strip()
        try:
            previous_viz = get_last_n_viz(state["thread_id"])

            parser = PydanticOutputParser(pydantic_object=get_visualization_response_model())
            prompt = PromptTemplate(
                template=format_instruction_string,
                input_variables=["domain", "topics", "user_question", "sql",
                                 "data_types", "previous_viz"],
                partial_variables={"format_instructions": brief_format_instructions(parser.pydantic_object)},
            )
            response, _ = invoke_structured(
                prompt,
                llm,
                parser,
                {
                    "domain": state["domain"],
                    "topics": state["topics"],
                    "user_question": user_query,
                    "sql": sql,
                    "data_types": data_md,
                    "previous_viz": previous_viz,
                    "chat_history": [],
                },
                state=state,
            )

            # state["Visualization"]=prompt_text

            state["visualization"] = ""
            state["vf_title"] = response.visualization_title
            state["viz_hint"] = response.visualization_type
            state["viz_reason"] = getattr(response, "reason", "") or ""

            # The plan's viz_hint (from the strategy slot) wins over this
            # pick when it is compatible with the actual data shape; the
            # deterministic filler also receives it as planned_viz_hint.
            if planned_hint:
                try:
                    from helicalbi.viz._chart_selection import (
                        infer_chart_shape,
                        possible_chart_options,
                    )
                    from helicalbi.viz.viz_model_fill import resolve_chart_name

                    resolved = resolve_chart_name(planned_hint)
                    dims, measures, ordered = infer_chart_shape(data_md)
                    compatible = {
                        opt.visualization_type
                        for opt in possible_chart_options(dims, measures, ordered)
                    }
                    if resolved in compatible:
                        state["viz_hint"] = resolved
                    state["planned_viz_hint"] = planned_hint
                except Exception:
                    logger.exception("Planned viz hint restore failed")

            add_viz_response(state["thread_id"], response)
        except Exception:
            logger.exception("Visualization flow failed")

        return state

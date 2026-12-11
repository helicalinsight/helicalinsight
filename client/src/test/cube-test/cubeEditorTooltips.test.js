import {
  CUBE_EDITOR_TOOLTIPS,
  AGENT_EDITOR_TOOLTIPS,
  getCubeEditorTooltipText,
} from "../../components/hi-cube/cubeEditorTooltips";

describe("cubeEditorTooltips", () => {
  it("exposes domain and topic description tooltips for agent", () => {
    expect(AGENT_EDITOR_TOOLTIPS["Domain Description"]).toBe(
      "cube:AGENT_TOOLTIP_DOMAIN_DESCRIPTION",
    );
    expect(AGENT_EDITOR_TOOLTIPS["Topic Description"]).toBe(
      "cube:AGENT_TOOLTIP_TOPIC_DESCRIPTION",
    );
    expect(getCubeEditorTooltipText("Domain Description", "agent")).toMatch(
      /domain/i,
    );
    expect(getCubeEditorTooltipText("Topic Description", "agent")).toMatch(
      /topic/i,
    );
  });

  it("exposes delete tooltips for domain, topic, and field-from-topic", () => {
    expect(AGENT_EDITOR_TOOLTIPS["Delete Domain"]).toBe(
      "cube:AGENT_TOOLTIP_DELETE_DOMAIN",
    );
    expect(AGENT_EDITOR_TOOLTIPS["Delete Topic"]).toBe(
      "cube:AGENT_TOOLTIP_DELETE_TOPIC",
    );
    expect(AGENT_EDITOR_TOOLTIPS["Remove field from topic"]).toBe(
      "cube:AGENT_TOOLTIP_REMOVE_FIELD_FROM_TOPIC",
    );
    expect(getCubeEditorTooltipText("Delete Domain", "agent")).toMatch(
      /domain/i,
    );
    expect(getCubeEditorTooltipText("Delete Topic", "agent")).toMatch(
      /topic/i,
    );
    expect(
      getCubeEditorTooltipText("Remove field from topic", "agent"),
    ).toMatch(/Fields list/i);
  });

  it("exposes Format tooltip for cube and agent field menus", () => {
    expect(CUBE_EDITOR_TOOLTIPS.Format).toBe("cube:TOOLTIP_FORMAT");
    expect(AGENT_EDITOR_TOOLTIPS.Format).toBe("cube:AGENT_TOOLTIP_FORMAT");
    expect(getCubeEditorTooltipText("Format", "cube")).toMatch(
      /numeric|display|format/i,
    );
    expect(getCubeEditorTooltipText("Format", "agent")).toMatch(
      /numeric|display|format/i,
    );
  });

  describe("getCubeEditorTooltipText", () => {
    it("returns agent-specific tooltip when variant is agent", () => {
      expect(getCubeEditorTooltipText("Domain Description", "agent")).toMatch(
        /domain covers|business area/i,
      );
      expect(getCubeEditorTooltipText("Delete Domain", "agent")).toMatch(
        /Removes this domain/i,
      );
    });

    it("falls back to cube tooltip when agent key is missing", () => {
      expect(getCubeEditorTooltipText("Fields", "agent")).toMatch(
        /Semantic Model|drag and drop/i,
      );
      expect(getCubeEditorTooltipText("Partition", "agent")).toBe(
        getCubeEditorTooltipText("Partition", "cube"),
      );
    });

    it("returns empty string for unknown or empty labels", () => {
      expect(getCubeEditorTooltipText("Unknown Label", "agent")).toBe("");
      expect(getCubeEditorTooltipText("", "agent")).toBe("");
      expect(getCubeEditorTooltipText(null)).toBe("");
    });
  });
});

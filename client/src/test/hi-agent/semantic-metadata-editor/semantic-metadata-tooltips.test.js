import {
  SEMANTIC_TOOLTIPS,
  getSemanticTooltipText,
} from "../../../components/hi-agent/components/semantic-metadata-editor/semantic-metadata-tooltips";

describe("semantic-metadata-tooltips", () => {
  it("it should SEMANTIC_TOOLTIPS exposes expected domain keys", () => {
    expect(SEMANTIC_TOOLTIPS["Business Domain(s)"]).toBe(
      "agent:TOOLTIP_BUSINESS_DOMAINS",
    );
    expect(SEMANTIC_TOOLTIPS.Formula).toBe("agent:TOOLTIP_FORMULA");
    expect(getSemanticTooltipText("Business Domain(s)")).toMatch(
      /business domain/i,
    );
    expect(getSemanticTooltipText("Formula")).toMatch(/calculation/i);
  });

  describe("getSemanticTooltipText", () => {
    it(" it should returns tooltip text for a known label", () => {
      expect(getSemanticTooltipText("Metric name")).toMatch(
        /descriptive name|measuring/i,
      );
      expect(getSemanticTooltipText("Metric name")).not.toBe(
        SEMANTIC_TOOLTIPS["Metric name"],
      );
    });

    it("it should returns empty string for unknown or empty labels", () => {
      expect(getSemanticTooltipText("Unknown Label")).toBe("");
      expect(getSemanticTooltipText("")).toBe("");
      expect(getSemanticTooltipText(null)).toBe("");
    });
  });
});

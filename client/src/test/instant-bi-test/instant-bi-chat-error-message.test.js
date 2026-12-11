import {
  formatInstantBIChatErrorMessage,
} from "../../components/hi-instant-bi/utils/instant-bi-requests";

describe("formatInstantBIChatErrorMessage", () => {
  test("reads message from status-zero response body", () => {
    expect(
      formatInstantBIChatErrorMessage({
        message: "LLM is not configured.",
        error: "LLM is not configured.",
      })
    ).toBe("LLM is not configured.");
  });

  test("joins array error payloads", () => {
    expect(
      formatInstantBIChatErrorMessage({
        error: ["Failed to fetch model.", "Connection refused"],
      })
    ).toBe("Failed to fetch model.; Connection refused");
  });

  test("returns empty string when there is no error text", () => {
    expect(formatInstantBIChatErrorMessage({})).toBe("");
    expect(formatInstantBIChatErrorMessage(null)).toBe("");
  });
});

import { getRtlPlacement } from "../../i18n/direction";

describe("getRtlPlacement", () => {
  test.each([
    ["left", "left"],
    ["right", "right"],
    ["topLeft", "topLeft"],
    ["topRight", "topRight"],
    ["bottomLeft", "bottomLeft"],
    ["bottomRight", "bottomRight"],
    ["leftTop", "leftTop"],
    ["rightTop", "rightTop"],
    ["leftBottom", "leftBottom"],
    ["rightBottom", "rightBottom"],
    ["top", "top"],
    ["bottom", "bottom"],
  ])("preserves placement %s in LTR (en)", (input, expected) => {
    expect(getRtlPlacement(input, "en")).toBe(expected);
  });

  test.each([
    ["left", "right"],
    ["right", "left"],
    ["topLeft", "topRight"],
    ["topRight", "topLeft"],
    ["bottomLeft", "bottomRight"],
    ["bottomRight", "bottomLeft"],
    ["leftTop", "rightTop"],
    ["rightTop", "leftTop"],
    ["leftBottom", "rightBottom"],
    ["rightBottom", "leftBottom"],
    ["top", "top"],
    ["bottom", "bottom"],
  ])("mirrors placement %s -> %s in RTL (ar)", (input, expected) => {
    expect(getRtlPlacement(input, "ar")).toBe(expected);
  });

  test("falls back to document.documentElement.dir when lng is omitted", () => {
    const prevDir = document.documentElement.dir;
    try {
      document.documentElement.dir = "ltr";
      expect(getRtlPlacement("bottomRight")).toBe("bottomRight");

      document.documentElement.dir = "rtl";
      expect(getRtlPlacement("bottomRight")).toBe("bottomLeft");
      expect(getRtlPlacement("topLeft")).toBe("topRight");
      expect(getRtlPlacement("top")).toBe("top");
    } finally {
      document.documentElement.dir = prevDir;
    }
  });
});

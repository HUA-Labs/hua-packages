import { describe, expect, it } from "vitest";
import { merge } from "../utils";

describe("merge dependency regressions", () => {
  it("lets axis spacing override an earlier logical side", () => {
    expect(merge("ps-2 pe-3", "px-4")).toBe("px-4");
  });

  it("treats max-h-none as a replacement for an earlier height limit", () => {
    expect(merge("max-h-96", "max-h-none")).toBe("max-h-none");
  });

  it("keeps font size when replacing an arbitrary color", () => {
    expect(
      merge("text-lg text-red-500", "text-[color(display-p3_1_0_0)]"),
    ).toBe("text-lg text-[color(display-p3_1_0_0)]");
  });
});

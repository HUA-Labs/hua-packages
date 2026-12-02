import { describe, expect, it } from "vitest";
import {
  applyEasing,
  easeOut,
  getEasing,
  isValidEasing,
  safeApplyEasing,
} from "../../utils/easing";

describe("inherited easing names", () => {
  it.each(["constructor", "toString", "valueOf", "__proto__"])(
    "treats inherited object key %s as an unknown easing",
    (name) => {
      expect(isValidEasing(name)).toBe(false);
      expect(getEasing(name)).toBe(easeOut);
      expect(applyEasing(0.5, name)).toBe(0.75);
      expect(safeApplyEasing(0.5, name)).toBe(0.75);
    },
  );
});

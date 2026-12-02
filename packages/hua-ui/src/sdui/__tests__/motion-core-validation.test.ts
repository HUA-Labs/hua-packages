import { describe, expect, it } from "vitest";
import { validateSDUIPageSchemaV1WithMotionCore } from "../motion-core-validation";

const page = (root: Record<string, unknown>): Record<string, unknown> => ({
  schemaVersion: "1.1.0",
  id: "motion-core-backed-page",
  root,
});

describe("validateSDUIPageSchemaV1WithMotionCore", () => {
  it("validates SDUI motion intents against the package-owned motion-core catalog", () => {
    const errors = validateSDUIPageSchemaV1WithMotionCore(
      page({
        id: "hero",
        type: "Card",
        motion: {
          intent: "fade",
          trigger: "visible",
          profile: "hua",
          reducedMotion: "fade-only",
          target: "web",
        },
      }),
    );

    expect(errors).toEqual([]);
  });

  it("fails closed for intents that are absent from motion-core metadata", () => {
    const errors = validateSDUIPageSchemaV1WithMotionCore(
      page({
        id: "hero",
        type: "Card",
        motion: { intent: "spin" },
      }),
    );

    expect(errors).toContain(
      'root.motion.intent "spin" is not in the motion catalog',
    );
  });

  it("does not treat manifest-only target support as executable runtime support", () => {
    const errors = validateSDUIPageSchemaV1WithMotionCore(
      page({
        id: "sequence",
        type: "Card",
        motion: { intent: "orchestration", target: "native" },
      }),
    );

    expect(errors).toContain(
      'root.motion.target "native" is not executable for intent "orchestration"',
    );
  });
});

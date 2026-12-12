import { describe, expect, it } from "vitest";
import { validateSDUIPageSchemaV1 } from "../validation";
import { getSDUIWebMotionPlan } from "../web-motion-validation";

const page = (webMotion?: unknown) => ({
  id: "page",
  schemaVersion: "1.2.0",
  root: {
    id: "section",
    type: "Section",
    children: [
      { id: "line", type: "Box", props: { "aria-hidden": true } },
      { id: "group", type: "Box", children: [{ id: "item", type: "Box" }] },
    ],
  },
  webMotion,
});
const stagger = { nodeId: "group", intent: "stagger", trigger: "visible" };
const fade = { nodeId: "item", intent: "fade", trigger: "mount" };
const progress = {
  nodeId: "line",
  sourceId: "section",
  intent: "progress",
  trigger: "scroll",
};

describe("common SDUI Web motion", () => {
  it("uses the same installed plan for authoring and authored child order", () => {
    const document = page([stagger, progress]);
    const plan = getSDUIWebMotionPlan(document);
    expect(plan.errors).toEqual([]);
    expect(plan.staggerChildren.get("group")).toEqual(["item"]);
    expect(plan.effects[1]).toMatchObject({ start: 0.1, end: 0.9 });
    expect(
      validateSDUIPageSchemaV1(document, {
        validateWebMotion: (schema) => getSDUIWebMotionPlan(schema).errors,
      }),
    ).toEqual([]);
    expect(validateSDUIPageSchemaV1(document)).toEqual([
      "webMotion: requires the installed Web motion validator",
    ]);
  });

  it("refuses conflicting writers, including a direct stagger child", () => {
    const plan = getSDUIWebMotionPlan(page([fade, stagger]));
    expect(plan.errors).toEqual([
      'webMotion[1]: multiple motion writers on node "item"',
    ]);
    expect(plan.effects).toEqual([]);
    expect(plan.staggerChildren.size).toBe(0);
  });

  it("rejects cross-section and reversed progress ranges and unknown motion options", () => {
    const plan = getSDUIWebMotionPlan(
      page([
        { ...progress, sourceId: "group" },
        { ...progress, start: 0.8, end: 0.2 },
        { ...fade, easing: "linear" },
      ]),
    );
    expect(plan.errors).toEqual([
      "webMotion[0].sourceId: must name the target's parent Section",
      "webMotion[1].end: must be greater than start",
      'webMotion[2]: unexpected Web motion field "easing"',
    ]);
    expect(plan.effects).toEqual([]);
  });

  it("checks the decoration after constraints override the authored props", () => {
    const document = page([progress]);
    const line = {
      ...document.root.children[0],
      constraints: {
        hidden: false,
        role: "region",
        label: "Delivery progress",
      },
    };
    document.root.children.splice(0, 1, line);
    expect(getSDUIWebMotionPlan(document).effects).toEqual([]);
    expect(getSDUIWebMotionPlan(document).errors).toEqual([
      "webMotion[0].nodeId: requires a decorative Box leaf with aria-hidden=true",
    ]);
    line.constraints.hidden = true;
    expect(getSDUIWebMotionPlan(document).errors).toEqual([]);
  });

  it("keeps a document without the new field and refuses the field on V1.1", () => {
    const legacy = { ...page(), schemaVersion: "1.1.0" };
    expect(validateSDUIPageSchemaV1(legacy)).toEqual([]);
    expect(
      getSDUIWebMotionPlan({ ...legacy, webMotion: [fade] }).errors,
    ).toEqual(['webMotion: requires schemaVersion "1.2.0"']);
  });
});

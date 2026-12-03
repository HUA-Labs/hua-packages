import { describe, expect, it } from "vitest";
import {
  validateSDUIPageSchemaV1,
  type SDUIMotionProjectionCatalogLike,
} from "../validation";

const motionCatalog = {
  intents: [
    {
      id: "fade",
      supportsReducedMotionStrategy: true,
      support: {
        web: { level: "direct" },
        native: { level: "direct" },
      },
    },
    {
      id: "orchestration",
      supportsReducedMotionStrategy: true,
      support: {
        web: { level: "direct" },
        native: { level: "manifest-only" },
      },
    },
  ],
} satisfies SDUIMotionProjectionCatalogLike;

const page = (
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  schemaVersion: "1.0.0",
  id: "motion-page",
  root: {
    id: "root",
    type: "Card",
  },
  ...overrides,
});

const withRoot = (root: Record<string, unknown>): Record<string, unknown> =>
  page({ schemaVersion: "1.1.0", root });

describe("validateSDUIPageSchemaV1", () => {
  it("keeps motion absent as valid for existing 1.0.0 V1 artifacts", () => {
    expect(validateSDUIPageSchemaV1(page())).toEqual([]);
  });

  it("reports malformed node records and continues validating siblings", () => {
    const invalid = page({
      root: {
        id: "form",
        type: "Box",
        children: [
          null,
          { id: "email", type: "Input", props: "invalid" },
          {
            id: "email",
            type: "Input",
            props: { className: "p-4" },
            children: [[], 42],
          },
        ],
      },
    });

    expect(validateSDUIPageSchemaV1(invalid)).toEqual([
      "root.children[0]: node must be an object",
      'root.children[1]: "props" must be an object',
      "root.children[2].children[0]: node must be an object",
      "root.children[2].children[1]: node must be an object",
      'Duplicate node ID: "email"',
      'Node "email": contains legacy "props.className" (use "style")',
    ]);
  });

  it("rejects malformed children, style, and event containers", () => {
    expect(
      validateSDUIPageSchemaV1(
        page({
          root: {
            id: "root",
            type: "Box",
            children: { id: "label", type: "Label", children: "Email" },
            style: [],
            events: [],
          },
        }),
      ),
    ).toEqual([
      'root: "children" must be a string or an array of nodes',
      'root: "style" must be an object',
      'root: "events" must be an object',
    ]);
  });

  it("reports invalid IDs alongside legacy fields and sibling issues", () => {
    expect(
      validateSDUIPageSchemaV1(
        page({
          root: {
            id: "root",
            type: "Box",
            children: [
              {
                id: { toString: null },
                type: "Input",
                props: { className: "p-4" },
              },
              { id: "sibling" },
            ],
          },
        }),
      ),
    ).toEqual([
      'root.children[0]: "id" must be a string',
      'root.children[1]: missing required field "type"',
      'Node "unknown": contains legacy "props.className" (use "style")',
    ]);
  });

  it("reports a non-object root", () => {
    expect(validateSDUIPageSchemaV1(page({ root: [] }))).toEqual([
      "root: node must be an object",
    ]);
  });

  it("accepts a 1.1.0 node with one catalog-backed motion intent", () => {
    const errors = validateSDUIPageSchemaV1(
      withRoot({
        id: "hero-card",
        type: "Card",
        style: { source: "p-4 rounded-lg" },
        motion: {
          intent: "fade",
          trigger: "visible",
          profile: "hua",
          reducedMotion: "fade-only",
          target: "web",
          disabled: false,
        },
      }),
      { motionProjectionCatalog: motionCatalog },
    );

    expect(errors).toEqual([]);
  });

  it("accepts a 1.1.0 node with multiple motion intents", () => {
    const errors = validateSDUIPageSchemaV1(
      withRoot({
        id: "hero-card",
        type: "Card",
        motion: [
          { intent: "fade", trigger: "visible", target: "web" },
          { intent: "orchestration", trigger: "load", target: "web" },
        ],
      }),
      { motionProjectionCatalog: motionCatalog },
    );

    expect(errors).toEqual([]);
  });

  it("fails closed when 1.0.0 artifacts include motion", () => {
    const errors = validateSDUIPageSchemaV1(
      page({
        root: {
          id: "legacy-card",
          type: "Card",
          motion: { intent: "fade" },
        },
      }),
      { motionProjectionCatalog: motionCatalog },
    );

    expect(errors).toContain(
      'root: "motion" requires schemaVersion >= "1.1.0"',
    );
  });

  it("fails closed when motion is present without a projection catalog", () => {
    const errors = validateSDUIPageSchemaV1(
      withRoot({
        id: "hero-card",
        type: "Card",
        motion: { intent: "fade" },
      }),
    );

    expect(errors).toContain(
      'root: "motion" requires a motion intent projection catalog from @hua-labs/motion-core',
    );
  });

  it("resolves motion.intent only through the supplied projection catalog", () => {
    const errors = validateSDUIPageSchemaV1(
      withRoot({
        id: "hero-card",
        type: "Card",
        motion: { intent: "spin" },
      }),
      { motionProjectionCatalog: motionCatalog },
    );

    expect(errors).toContain(
      'root.motion.intent "spin" is not in the motion catalog',
    );
  });

  it("rejects invalid motion vocabulary", () => {
    const errors = validateSDUIPageSchemaV1(
      withRoot({
        id: "hero-card",
        type: "Card",
        motion: {
          intent: "fade",
          trigger: "scroll",
          profile: "custom",
          reducedMotion: "none",
          target: "mcp",
          disabled: "false",
        },
      }),
      { motionProjectionCatalog: motionCatalog },
    );

    expect(errors).toEqual(
      expect.arrayContaining([
        'root.motion.trigger must be one of "mount", "visible", "hover", "press", "focus", "load"',
        'root.motion.profile must be one of "neutral", "hua"',
        'root.motion.reducedMotion must be one of "skip", "fade-only", "minimal"',
        'root.motion.target must be one of "web", "native"',
        "root.motion.disabled must be a boolean",
      ]),
    );
  });

  it("rejects hook names, callbacks, keyframes, raw code, and style strings in motion", () => {
    const errors = validateSDUIPageSchemaV1(
      withRoot({
        id: "hero-card",
        type: "Card",
        style: { source: "p-4" },
        motion: {
          intent: "fade",
          hook: "useFadeIn",
          onComplete: "() => alert('done')",
          keyframes: [{ opacity: 0 }, { opacity: 1 }],
          style: "animate-fade-in",
          source: "fade-in",
        },
      }),
      { motionProjectionCatalog: motionCatalog },
    );

    expect(errors).toEqual(
      expect.arrayContaining([
        'root.motion: unexpected motion field "hook"',
        'root.motion: unexpected motion field "onComplete"',
        'root.motion: unexpected motion field "keyframes"',
        'root.motion: unexpected motion field "style"',
        'root.motion: unexpected motion field "source"',
      ]),
    );
    expect(errors).not.toContain('root: "style.source" must be a string');
  });

  it("blocks manifest-only native motion support while allowing executable web support", () => {
    expect(
      validateSDUIPageSchemaV1(
        withRoot({
          id: "web-sequence",
          type: "Card",
          motion: { intent: "orchestration", target: "web" },
        }),
        { motionProjectionCatalog: motionCatalog },
      ),
    ).toEqual([]);

    expect(
      validateSDUIPageSchemaV1(
        withRoot({
          id: "native-sequence",
          type: "Card",
          motion: { intent: "orchestration", target: "native" },
        }),
        { motionProjectionCatalog: motionCatalog },
      ),
    ).toContain(
      'root.motion.target "native" is not executable for intent "orchestration"',
    );
  });

  it("validates nested child motion with the same version and projection contract", () => {
    const errors = validateSDUIPageSchemaV1(
      withRoot({
        id: "root",
        type: "Section",
        children: [
          {
            id: "child",
            type: "Card",
            motion: { intent: "unknown" },
          },
        ],
      }),
      { motionProjectionCatalog: motionCatalog },
    );

    expect(errors).toContain(
      'root.children[0].motion.intent "unknown" is not in the motion catalog',
    );
  });

  it("admits only one non-empty string trigger for the SDUI Tooltip adapter", () => {
    expect(
      validateSDUIPageSchemaV1(
        withRoot({
          id: "tooltip",
          type: "Tooltip",
          children: "Open help",
        }),
      ),
    ).toEqual([]);

    for (const children of [
      undefined,
      "",
      " \n\t ",
      [],
      [{ id: "action", type: "Button", children: "Do it" }],
      [
        { id: "first", type: "Text", children: "First" },
        { id: "second", type: "Text", children: "Second" },
      ],
    ]) {
      const errors = validateSDUIPageSchemaV1(
        withRoot({
          id: "tooltip",
          type: "Tooltip",
          ...(children === undefined ? {} : { children }),
        }),
      );

      expect(errors).toContain(
        "root: Tooltip requires exactly one non-empty string child trigger",
      );
    }
  });
});

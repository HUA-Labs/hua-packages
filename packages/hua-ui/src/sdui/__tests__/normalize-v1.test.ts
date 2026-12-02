/**
 * Schema V1 Normalize — Round-trip & Validation Tests
 *
 * Tests the normalizeToV1 pipeline:
 * 1. EditorNode → SDUINodeV1 (export)
 * 2. SDUINodeV1 → EditorNode (import)
 * 3. Round-trip: export → import → export = identical
 * 4. Validation: no legacy fields, unique IDs
 */
import { describe, it, expect } from "vitest";
import { parse } from "@hua-labs/dot";
import type { SDUINodeV1, SDUIPageSchemaV1 } from "../types";

// Since normalize-v1.ts lives in apps/hue and has app-specific imports,
// we test the core logic by re-implementing the critical transforms here
// as pure functions operating on the canonical types.

// ============================================
// Helpers (mirror normalize-v1 logic for testing)
// ============================================

interface MockEditorNode {
  id: string;
  type: string;
  props?: Record<string, unknown>;
  children?: MockEditorNode[] | string;
  dot?: string;
  condition?: {
    rules: Array<{ field: string; operator: string; value?: unknown }>;
    operator?: "and" | "or";
  };
  actions?: Record<
    string,
    Array<{
      id: string;
      type: string;
      config: Record<string, unknown>;
      disabled?: boolean;
      onSuccess?: unknown[];
      onError?: unknown[];
    }>
  >;
  when?: { path: string; operator: string; value?: unknown };
  on?: Record<string, { type: string; payload?: Record<string, unknown> }>;
  each?: { of: string; as?: string; indexAs?: string; key?: string };
  constraints?: Record<string, unknown>;
  collapsed?: boolean;
  locked?: boolean;
}

function normalizeNodeToV1(node: MockEditorNode): SDUINodeV1 {
  const v1: SDUINodeV1 = { id: node.id, type: node.type };

  // Props — strip className
  if (node.props) {
    const { className, ...cleanProps } = node.props as Record<
      string,
      unknown
    > & { className?: string };
    let mergedDotSource: string | undefined;
    if (className) {
      const existing = node.dot ?? "";
      mergedDotSource = existing ? `${existing} ${className}` : className;
    }

    if (Object.keys(cleanProps).length > 0) {
      v1.props = cleanProps;
    }

    // Style
    const dotSource = mergedDotSource ?? node.dot;
    if (dotSource) {
      v1.style = { source: dotSource, tokens: parse(dotSource) };
    }
  } else if (node.dot) {
    v1.style = { source: node.dot, tokens: parse(node.dot) };
  }

  // Condition → when
  if (node.condition) {
    v1.when = {
      rules: node.condition.rules.map((r) => ({
        field: r.field,
        operator: r.operator as SDUINodeV1["when"] extends {
          rules: Array<infer R>;
        }
          ? R extends { operator: infer O }
            ? O
            : never
          : never,
        value: r.value,
      })),
      operator: node.condition.operator ?? "and",
    };
  } else if (node.when) {
    v1.when = {
      rules: [
        {
          field: node.when.path,
          operator: node.when.operator as never,
          value: node.when.value,
        },
      ],
      operator: "and",
    };
  }

  // Actions → events
  if (node.actions) {
    const mapping: Array<[string, string]> = [
      ["onClick", "click"],
      ["onSubmit", "submit"],
      ["onChange", "change"],
      ["onFocus", "focus"],
      ["onBlur", "blur"],
      ["onHover", "hover"],
      ["onLoad", "load"],
    ];
    const events: Record<string, unknown[]> = {};
    for (const [editorKey, v1Key] of mapping) {
      const acts = (node.actions as Record<string, unknown[]>)[editorKey];
      if (acts?.length) {
        events[v1Key] = acts;
      }
    }
    if (Object.keys(events).length > 0) {
      v1.events = events as SDUINodeV1["events"];
    }
  } else if (node.on) {
    const events: Record<string, unknown[]> = {};
    for (const [key, action] of Object.entries(node.on)) {
      events[key] = [
        {
          id: `legacy-${key}`,
          type: action.type,
          config: action.payload ?? {},
        },
      ];
    }
    if (Object.keys(events).length > 0) {
      v1.events = events as SDUINodeV1["events"];
    }
  }

  // Children
  if (node.children !== undefined) {
    if (typeof node.children === "string") {
      v1.children = node.children;
    } else {
      v1.children = node.children.map(normalizeNodeToV1);
    }
  }

  if (node.each) v1.each = node.each;
  if (node.constraints)
    v1.constraints = node.constraints as SDUINodeV1["constraints"];

  return v1;
}

function importNodeFromV1(node: SDUINodeV1): MockEditorNode {
  const editor: MockEditorNode = { id: node.id, type: node.type };

  if (node.props) editor.props = node.props;

  // Style → dot
  if (node.style?.source) {
    editor.dot = node.style.source;
  } else if (node.style?.tokens?.length) {
    editor.dot = node.style.tokens.map((t) => t.raw).join(" ");
  }

  // when → condition
  if (node.when) {
    editor.condition = {
      rules: node.when.rules.map((r) => ({
        field: r.field,
        operator: r.operator,
        value: r.value,
      })),
      operator: node.when.operator ?? "and",
    };
  }

  // events → actions
  if (node.events) {
    const mapping: Array<[string, string]> = [
      ["click", "onClick"],
      ["submit", "onSubmit"],
      ["change", "onChange"],
      ["focus", "onFocus"],
      ["blur", "onBlur"],
      ["hover", "onHover"],
      ["load", "onLoad"],
    ];
    const handlers: Record<string, unknown[]> = {};
    for (const [v1Key, editorKey] of mapping) {
      const acts = (node.events as Record<string, unknown[]>)[v1Key];
      if (acts?.length) handlers[editorKey] = acts;
    }
    if (Object.keys(handlers).length > 0) {
      editor.actions = handlers as MockEditorNode["actions"];
    }
  }

  // Children
  if (node.children !== undefined) {
    if (typeof node.children === "string") {
      editor.children = node.children;
    } else {
      editor.children = node.children.map(importNodeFromV1);
    }
  }

  if (node.each) editor.each = node.each;
  if (node.constraints) editor.constraints = node.constraints;

  return editor;
}

function collectV1Ids(node: SDUINodeV1): string[] {
  const ids: string[] = [node.id];
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      ids.push(...collectV1Ids(child));
    }
  }
  return ids;
}

function validateNodeIds(node: SDUINodeV1): string[] {
  const ids = collectV1Ids(node);
  const seen = new Set<string>();
  const dupes: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) dupes.push(id);
    seen.add(id);
  }
  return dupes;
}

function validateNoLegacyFields(node: SDUINodeV1): string[] {
  const violations: string[] = [];
  const raw = node as Record<string, unknown>;
  if ("key" in raw) violations.push(`node ${node.id}: has legacy "key" field`);
  if ("dot" in raw) violations.push(`node ${node.id}: has legacy "dot" field`);
  if ("on" in raw) violations.push(`node ${node.id}: has legacy "on" field`);
  if (node.props && "className" in node.props)
    violations.push(`node ${node.id}: has legacy "props.className"`);
  if (Array.isArray(node.children)) {
    for (const child of node.children)
      violations.push(...validateNoLegacyFields(child));
  }
  return violations;
}

// ============================================
// Tests
// ============================================

describe("normalizeNodeToV1", () => {
  it("converts basic EditorNode with id, type, props", () => {
    const editor: MockEditorNode = {
      id: "btn1",
      type: "Button",
      props: { variant: "primary", size: "lg" },
    };

    const v1 = normalizeNodeToV1(editor);

    expect(v1.id).toBe("btn1");
    expect(v1.type).toBe("Button");
    expect(v1.props).toEqual({ variant: "primary", size: "lg" });
    expect(v1.style).toBeUndefined();
    expect(v1.when).toBeUndefined();
    expect(v1.events).toBeUndefined();
  });

  it("strips editor-only fields (collapsed, locked)", () => {
    const editor: MockEditorNode = {
      id: "box1",
      type: "Box",
      collapsed: true,
      locked: true,
    };

    const v1 = normalizeNodeToV1(editor);

    expect(v1).not.toHaveProperty("collapsed");
    expect(v1).not.toHaveProperty("locked");
  });

  it("converts dot string to style.source + style.tokens", () => {
    const editor: MockEditorNode = {
      id: "card1",
      type: "Card",
      dot: "p-4 flex items-center bg-primary-500",
    };

    const v1 = normalizeNodeToV1(editor);

    expect(v1.style).toBeDefined();
    expect(v1.style!.source).toBe("p-4 flex items-center bg-primary-500");
    expect(v1.style!.tokens).toHaveLength(4);
    expect(v1.style!.tokens![0].prefix).toBe("p");
    expect(v1.style!.tokens![0].value).toBe("4");
    expect(v1.style!.tokens![1].value).toBe("flex");
  });

  it("strips className from props and merges into style", () => {
    const editor: MockEditorNode = {
      id: "sec1",
      type: "Section",
      props: { className: "rounded-lg shadow", variant: "default" },
      dot: "p-4",
    };

    const v1 = normalizeNodeToV1(editor);

    expect(v1.props).toEqual({ variant: "default" });
    expect(v1.props).not.toHaveProperty("className");
    expect(v1.style!.source).toBe("p-4 rounded-lg shadow");
  });

  it("converts editor Condition to V1 when (group)", () => {
    const editor: MockEditorNode = {
      id: "alert1",
      type: "Alert",
      condition: {
        rules: [
          { field: "user.isLoggedIn", operator: "eq", value: true },
          { field: "user.role", operator: "eq", value: "admin" },
        ],
        operator: "and",
      },
    };

    const v1 = normalizeNodeToV1(editor);

    expect(v1.when).toBeDefined();
    expect(v1.when!.rules).toHaveLength(2);
    expect(v1.when!.rules[0].field).toBe("user.isLoggedIn");
    expect(v1.when!.operator).toBe("and");
  });

  it("wraps legacy single SDUICondition (when) into V1 group", () => {
    const editor: MockEditorNode = {
      id: "banner1",
      type: "Box",
      when: { path: "notice.visible", operator: "eq", value: true },
    };

    const v1 = normalizeNodeToV1(editor);

    expect(v1.when).toBeDefined();
    expect(v1.when!.rules).toHaveLength(1);
    expect(v1.when!.rules[0].field).toBe("notice.visible");
    expect(v1.when!.operator).toBe("and");
  });

  it("converts editor EventHandlers (Phase 3) to V1 events", () => {
    const editor: MockEditorNode = {
      id: "form1",
      type: "Box",
      actions: {
        onClick: [
          { id: "act1", type: "navigate", config: { path: "/home" } },
          { id: "act2", type: "analytics", config: { event: "click_cta" } },
        ],
        onSubmit: [
          {
            id: "act3",
            type: "api",
            config: { endpoint: "/submit", method: "POST" },
          },
        ],
      },
    };

    const v1 = normalizeNodeToV1(editor);

    expect(v1.events).toBeDefined();
    expect(v1.events!.click).toHaveLength(2);
    expect(v1.events!.submit).toHaveLength(1);
    expect(v1.events!.click![0].id).toBe("act1");
    expect(v1.events!.click![0].type).toBe("navigate");
  });

  it("converts legacy on handlers to V1 events", () => {
    const editor: MockEditorNode = {
      id: "link1",
      type: "Link",
      on: {
        click: { type: "navigate", payload: { path: "/about" } },
      },
    };

    const v1 = normalizeNodeToV1(editor);

    expect(v1.events).toBeDefined();
    expect(v1.events!.click).toHaveLength(1);
    expect(v1.events!.click![0].type).toBe("navigate");
    expect(v1.events!.click![0].config).toEqual({ path: "/about" });
  });

  it("recursively converts children", () => {
    const editor: MockEditorNode = {
      id: "root",
      type: "Box",
      dot: "p-4",
      children: [
        { id: "child1", type: "Text", children: "Hello" },
        {
          id: "child2",
          type: "Box",
          dot: "mt-2",
          children: [
            {
              id: "grandchild1",
              type: "Button",
              props: { variant: "primary" },
            },
          ],
        },
      ],
    };

    const v1 = normalizeNodeToV1(editor);

    expect(Array.isArray(v1.children)).toBe(true);
    const children = v1.children as SDUINodeV1[];
    expect(children).toHaveLength(2);
    expect(children[0].id).toBe("child1");
    expect(children[0].children).toBe("Hello");
    expect(children[1].style!.source).toBe("mt-2");

    const grandchildren = children[1].children as SDUINodeV1[];
    expect(grandchildren[0].id).toBe("grandchild1");
  });

  it("passes through each and constraints", () => {
    const editor: MockEditorNode = {
      id: "list1",
      type: "Box",
      each: { of: "items", as: "item", key: "id" },
      constraints: { role: "list", label: "Item list" },
    };

    const v1 = normalizeNodeToV1(editor);

    expect(v1.each).toEqual({ of: "items", as: "item", key: "id" });
    expect(v1.constraints).toEqual({ role: "list", label: "Item list" });
  });
});

describe("importNodeFromV1", () => {
  it("converts basic V1 node to EditorNode", () => {
    const v1: SDUINodeV1 = {
      id: "btn1",
      type: "Button",
      props: { variant: "primary" },
    };

    const editor = importNodeFromV1(v1);

    expect(editor.id).toBe("btn1");
    expect(editor.type).toBe("Button");
    expect(editor.props).toEqual({ variant: "primary" });
  });

  it("converts style.source back to dot", () => {
    const v1: SDUINodeV1 = {
      id: "card1",
      type: "Card",
      style: {
        source: "p-4 bg-white rounded-lg",
        tokens: parse("p-4 bg-white rounded-lg"),
      },
    };

    const editor = importNodeFromV1(v1);

    expect(editor.dot).toBe("p-4 bg-white rounded-lg");
  });

  it("reconstructs dot from tokens when source is absent", () => {
    const tokens = parse("flex items-center gap-2");
    const v1: SDUINodeV1 = {
      id: "row1",
      type: "Box",
      style: { tokens },
    };

    const editor = importNodeFromV1(v1);

    expect(editor.dot).toBe("flex items-center gap-2");
  });

  it("converts V1 when to editor condition", () => {
    const v1: SDUINodeV1 = {
      id: "alert1",
      type: "Alert",
      when: {
        rules: [{ field: "user.role", operator: "eq", value: "admin" }],
        operator: "and",
      },
    };

    const editor = importNodeFromV1(v1);

    expect(editor.condition).toBeDefined();
    expect(editor.condition!.rules).toHaveLength(1);
    expect(editor.condition!.rules[0].field).toBe("user.role");
  });

  it("converts V1 events to editor actions", () => {
    const v1: SDUINodeV1 = {
      id: "form1",
      type: "Box",
      events: {
        click: [{ id: "act1", type: "navigate", config: { path: "/home" } }],
        submit: [{ id: "act2", type: "api", config: { endpoint: "/submit" } }],
      },
    };

    const editor = importNodeFromV1(v1);

    expect(editor.actions).toBeDefined();
    expect(editor.actions!.onClick).toHaveLength(1);
    expect(editor.actions!.onSubmit).toHaveLength(1);
  });
});

describe("Round-trip: export → import → export", () => {
  it("produces identical V1 output after round-trip", () => {
    const original: MockEditorNode = {
      id: "root",
      type: "Section",
      dot: "p-4 rounded-lg bg-primary-50",
      condition: {
        rules: [{ field: "notice.visible", operator: "eq", value: true }],
        operator: "and",
      },
      children: [
        {
          id: "title",
          type: "Text",
          props: { variant: "lead" },
          constraints: { role: "heading", level: 2 },
          children: "{{ notice.title }}",
        },
        {
          id: "actions",
          type: "Box",
          dot: "flex gap-2 mt-4",
          actions: {
            onClick: [
              { id: "nav1", type: "navigate", config: { path: "/details" } },
            ],
          },
          children: [
            {
              id: "btn1",
              type: "Button",
              props: { variant: "primary" },
              children: "Details",
            },
          ],
        },
      ],
    };

    // Export → V1
    const v1First = normalizeNodeToV1(original);

    // Import → EditorNode
    const imported = importNodeFromV1(v1First);

    // Export again → V1
    const v1Second = normalizeNodeToV1(imported);

    // Should be identical
    expect(v1Second).toEqual(v1First);
  });

  it("round-trip preserves each binding", () => {
    const original: MockEditorNode = {
      id: "list",
      type: "Box",
      dot: "space-y-2",
      each: { of: "items", as: "item", indexAs: "idx", key: "id" },
      children: [
        { id: "item-text", type: "Text", children: "{{ item.name }}" },
      ],
    };

    const v1 = normalizeNodeToV1(original);
    const imported = importNodeFromV1(v1);
    const v1Again = normalizeNodeToV1(imported);

    expect(v1Again).toEqual(v1);
    expect(v1.each).toEqual({
      of: "items",
      as: "item",
      indexAs: "idx",
      key: "id",
    });
  });

  it("round-trip preserves text children", () => {
    const original: MockEditorNode = {
      id: "heading",
      type: "Text",
      dot: "text-2xl font-bold",
      children: "Hello, {{ user.name }}!",
    };

    const v1 = normalizeNodeToV1(original);
    expect(v1.children).toBe("Hello, {{ user.name }}!");

    const imported = importNodeFromV1(v1);
    expect(imported.children).toBe("Hello, {{ user.name }}!");
  });
});

describe("Node ID validation", () => {
  it("detects no duplicates in valid tree", () => {
    const v1: SDUINodeV1 = {
      id: "root",
      type: "Box",
      children: [
        { id: "a", type: "Text", children: "A" },
        { id: "b", type: "Text", children: "B" },
      ],
    };

    expect(validateNodeIds(v1)).toEqual([]);
  });

  it("detects duplicate IDs", () => {
    const v1: SDUINodeV1 = {
      id: "root",
      type: "Box",
      children: [
        { id: "dup", type: "Text", children: "A" },
        { id: "dup", type: "Text", children: "B" },
      ],
    };

    expect(validateNodeIds(v1)).toEqual(["dup"]);
  });

  it("collects all IDs from nested tree", () => {
    const v1: SDUINodeV1 = {
      id: "root",
      type: "Box",
      children: [
        {
          id: "parent",
          type: "Box",
          children: [{ id: "child", type: "Text", children: "Hi" }],
        },
      ],
    };

    const ids = collectV1Ids(v1);
    expect(ids).toEqual(["root", "parent", "child"]);
  });
});

describe("Legacy field validation", () => {
  it("passes clean V1 node", () => {
    const v1: SDUINodeV1 = {
      id: "clean",
      type: "Box",
      style: { source: "p-4", tokens: parse("p-4") },
    };

    expect(validateNoLegacyFields(v1)).toEqual([]);
  });

  it("detects legacy key field", () => {
    const v1 = {
      id: "test",
      type: "Box",
      key: "test",
    } as unknown as SDUINodeV1;
    const violations = validateNoLegacyFields(v1);
    expect(violations).toContain('node test: has legacy "key" field');
  });

  it("detects legacy dot field", () => {
    const v1 = { id: "test", type: "Box", dot: "p-4" } as unknown as SDUINodeV1;
    const violations = validateNoLegacyFields(v1);
    expect(violations).toContain('node test: has legacy "dot" field');
  });

  it("detects legacy className in props", () => {
    const v1: SDUINodeV1 = {
      id: "test",
      type: "Box",
      props: { className: "foo" },
    };
    const violations = validateNoLegacyFields(v1);
    expect(violations).toContain('node test: has legacy "props.className"');
  });

  it("detects legacy fields in nested children", () => {
    const v1 = {
      id: "root",
      type: "Box",
      children: [
        {
          id: "child",
          type: "Text",
          on: { click: {} },
        } as unknown as SDUINodeV1,
      ],
    } as SDUINodeV1;

    const violations = validateNoLegacyFields(v1);
    expect(violations).toContain('node child: has legacy "on" field');
  });
});

describe("Page-level normalize", () => {
  it("wraps node in SDUIPageSchemaV1 envelope", () => {
    const root: MockEditorNode = {
      id: "root",
      type: "Box",
      dot: "p-4",
      children: [{ id: "text", type: "Text", children: "Hello" }],
    };

    const v1Root = normalizeNodeToV1(root);
    const page: SDUIPageSchemaV1 = {
      schemaVersion: "1.0.0",
      id: "test-page",
      title: "Test Page",
      meta: { targets: ["web"] },
      data: { greeting: "Hello" },
      root: v1Root,
    };

    expect(page.schemaVersion).toBe("1.0.0");
    expect(page.id).toBe("test-page");
    expect(page.root.id).toBe("root");
    expect(page.root.style!.source).toBe("p-4");
    expect(validateNoLegacyFields(page.root)).toEqual([]);
  });
});

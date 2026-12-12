import { describe, it, expect } from "vitest";
import {
  getByPath,
  setByPath,
  evaluateCondition,
  evaluateConditionGroup,
  resolveProps,
  resolveTextBindings,
  resolveDotString,
  resolveSDUIStyleIntentSource,
  normalizeV1ActionForRuntime,
  normalizeV1EventsForRuntime,
  resolveSDUINodeRuntimeFields,
  iterateEach,
} from "../core";
import type {
  SDUIActionV1,
  SDUIConditionGroup,
  SDUIConditionRule,
  SDUIEventMap,
  SDUINodeV1,
} from "../types";

function tokens(...rawValues: string[]) {
  return rawValues.map((raw) => ({
    raw,
    variants: [],
    prefix: "",
    value: raw,
    negative: false,
    important: false,
  }));
}

describe("getByPath", () => {
  const data = { user: { profile: { name: "Kim" } }, count: 42 };

  it("resolves nested path", () => {
    expect(getByPath(data, "user.profile.name")).toBe("Kim");
  });

  it("resolves top-level path", () => {
    expect(getByPath(data, "count")).toBe(42);
  });

  it("returns undefined for missing path", () => {
    expect(getByPath(data, "user.missing.field")).toBeUndefined();
  });

  it("returns undefined for completely missing root", () => {
    expect(getByPath(data, "nonexistent")).toBeUndefined();
  });
});

describe("setByPath", () => {
  it("sets nested value immutably", () => {
    const original = { user: { name: "Kim" } };
    const result = setByPath(original, "user.name", "Lee");
    expect(result.user).toEqual({ name: "Lee" });
    expect(original.user.name).toBe("Kim"); // immutable
  });

  it("creates intermediate objects", () => {
    const result = setByPath({}, "a.b.c", 1);
    expect(getByPath(result, "a.b.c")).toBe(1);
  });

  it("sets top-level value", () => {
    const result = setByPath({ x: 1 }, "x", 2);
    expect(result.x).toBe(2);
  });
});

describe("evaluateCondition", () => {
  const data = { score: 7, active: true, name: "test" };

  it("eq", () => {
    expect(
      evaluateCondition({ path: "score", operator: "eq", value: 7 }, data),
    ).toBe(true);
    expect(
      evaluateCondition({ path: "score", operator: "eq", value: 8 }, data),
    ).toBe(false);
  });

  it("neq", () => {
    expect(
      evaluateCondition({ path: "score", operator: "neq", value: 5 }, data),
    ).toBe(true);
  });

  it("gt / gte / lt / lte", () => {
    expect(
      evaluateCondition({ path: "score", operator: "gt", value: 5 }, data),
    ).toBe(true);
    expect(
      evaluateCondition({ path: "score", operator: "gt", value: 7 }, data),
    ).toBe(false);
    expect(
      evaluateCondition({ path: "score", operator: "gte", value: 7 }, data),
    ).toBe(true);
    expect(
      evaluateCondition({ path: "score", operator: "lt", value: 10 }, data),
    ).toBe(true);
    expect(
      evaluateCondition({ path: "score", operator: "lte", value: 7 }, data),
    ).toBe(true);
  });

  it("exists / notExists", () => {
    expect(evaluateCondition({ path: "score", operator: "exists" }, data)).toBe(
      true,
    );
    expect(
      evaluateCondition({ path: "missing", operator: "exists" }, data),
    ).toBe(false);
    expect(
      evaluateCondition({ path: "missing", operator: "notExists" }, data),
    ).toBe(true);
  });
});

describe("evaluateConditionGroup", () => {
  const data = {
    label: "Ready for review",
    tags: ["review"],
    emptyItems: [],
    emptyDetails: {},
    count: 0,
  };
  const rules: Array<[SDUIConditionRule, boolean]> = [
    [{ field: "label", operator: "contains", value: "for" }, true],
    [{ field: "tags", operator: "contains", value: "review" }, true],
    [{ field: "tags", operator: "contains", value: "private" }, false],
    [{ field: "tags", operator: "notContains", value: "private" }, true],
    [{ field: "missing", operator: "notContains", value: "private" }, true],
    [{ field: "label", operator: "startsWith", value: "Ready" }, true],
    [{ field: "label", operator: "endsWith", value: "draft" }, false],
    [{ field: "emptyItems", operator: "empty" }, true],
    [{ field: "emptyDetails", operator: "empty" }, true],
    [{ field: "missing", operator: "empty" }, true],
    [{ field: "count", operator: "notEmpty" }, true],
    [{ field: "emptyItems", operator: "notEmpty" }, false],
  ];

  it.each(rules)("evaluates %o as %s", (rule, expected) => {
    expect(evaluateConditionGroup({ rules: [rule] }, data)).toBe(expected);
  });

  it("treats an empty group as unconditional", () => {
    expect(evaluateConditionGroup({ rules: [] }, data)).toBe(true);
    expect(evaluateConditionGroup({ operator: "or", rules: [] }, data)).toBe(
      true,
    );
  });

  it("keeps malformed groups hidden even when an earlier OR rule matches", () => {
    const condition = {
      operator: "or",
      rules: [{ field: "label", operator: "exists" }, null],
    } as unknown as SDUIConditionGroup;

    expect(evaluateConditionGroup(condition, data)).toBe(false);
    expect(
      evaluateConditionGroup(
        {
          rules: [
            {
              field: "label",
              operator: "startsWith",
              value: { toString: null },
            },
          ],
        },
        data,
      ),
    ).toBe(false);
  });
});

describe("resolveProps", () => {
  const data = { user: { name: "Kim", age: 25 }, color: "blue" };

  it("resolves full binding", () => {
    const result = resolveProps({ name: "{{ user.name }}" }, data);
    expect(result.name).toBe("Kim");
  });

  it("resolves partial binding in string", () => {
    const result = resolveProps({ label: "Hello, {{ user.name }}!" }, data);
    expect(result.label).toBe("Hello, Kim!");
  });

  it("resolves nested objects", () => {
    const result = resolveProps({ nested: { val: "{{ color }}" } }, data);
    expect(result.nested).toEqual({ val: "blue" });
  });

  it("resolves arrays", () => {
    const result = resolveProps({ items: [{ v: "{{ color }}" }] }, data);
    expect(result.items).toEqual([{ v: "blue" }]);
  });

  it("passes non-string values through", () => {
    const result = resolveProps({ num: 42, bool: true }, data);
    expect(result).toEqual({ num: 42, bool: true });
  });
});

describe("resolveTextBindings", () => {
  const data = { name: "Sum", version: 2 };

  it("replaces single binding", () => {
    expect(resolveTextBindings("Hello {{ name }}", data)).toBe("Hello Sum");
  });

  it("replaces multiple bindings", () => {
    expect(resolveTextBindings("{{ name }} v{{ version }}", data)).toBe(
      "Sum v2",
    );
  });

  it("returns empty string for missing path", () => {
    expect(resolveTextBindings("Hi {{ missing }}", data)).toBe("Hi ");
  });

  it("returns original string if no bindings", () => {
    expect(resolveTextBindings("plain text", data)).toBe("plain text");
  });
});

describe("resolveDotString", () => {
  const data = { emotion: { color: "cyan-500" }, size: "lg" };

  it("resolves single binding in dot string", () => {
    expect(resolveDotString("bg-{{ emotion.color }}", data)).toBe(
      "bg-cyan-500",
    );
  });

  it("resolves multiple bindings", () => {
    expect(
      resolveDotString("bg-{{ emotion.color }} text-{{ size }}", data),
    ).toBe("bg-cyan-500 text-lg");
  });

  it("returns empty for missing path", () => {
    expect(resolveDotString("bg-{{ missing }}/20", data)).toBe("bg-/20");
  });

  it("returns original if no bindings", () => {
    expect(resolveDotString("p-4 flex gap-2", data)).toBe("p-4 flex gap-2");
  });
});

describe("resolveSDUIStyleIntentSource", () => {
  it("prefers V1 style.source and resolves data bindings", () => {
    expect(
      resolveSDUIStyleIntentSource(
        {
          source: "grid grid-cols-{{ columns }} gap-4",
          tokens: tokens("flex", "gap-2"),
        },
        { columns: 3 },
      ),
    ).toBe("grid grid-cols-3 gap-4");
  });

  it("falls back to canonical V1 token raw values", () => {
    expect(
      resolveSDUIStyleIntentSource(
        { tokens: tokens("grid", "grid-cols-3", "gap-4") },
        {},
      ),
    ).toBe("grid grid-cols-3 gap-4");
  });

  it("returns undefined for empty style intent", () => {
    expect(resolveSDUIStyleIntentSource({}, {})).toBeUndefined();
  });
});

describe("normalizeV1ActionForRuntime", () => {
  const action = (overrides: Partial<SDUIActionV1> = {}): SDUIActionV1 => ({
    id: "action-1",
    type: "navigate",
    config: { path: "/next" },
    ...overrides,
  });

  it("maps supported V1 action types to the legacy runtime payload shape", () => {
    expect(normalizeV1ActionForRuntime(action())).toEqual({
      type: "navigate",
      payload: { path: "/next" },
    });
  });

  it("preserves unsupported V1 action intent as a custom runtime action", () => {
    expect(
      normalizeV1ActionForRuntime(
        action({ type: "toast", config: { message: "Saved" } }),
      ),
    ).toEqual({
      type: "custom",
      payload: {
        id: "action-1",
        type: "toast",
        config: { message: "Saved" },
      },
    });
  });

  it("skips disabled and conditional V1 actions", () => {
    expect(
      normalizeV1ActionForRuntime(action({ disabled: true })),
    ).toBeUndefined();
    expect(
      normalizeV1ActionForRuntime(
        action({
          condition: {
            rules: [{ field: "ready", operator: "eq", value: true }],
          },
        }),
      ),
    ).toBeUndefined();
  });
});

describe("normalizeV1EventsForRuntime", () => {
  it("maps click, submit, and change events to legacy runtime handlers", () => {
    const events: SDUIEventMap = {
      click: [{ id: "open", type: "navigate", config: { path: "/docs" } }],
      submit: [{ id: "save", type: "api", config: { url: "/api/save" } }],
      change: [
        {
          id: "set",
          type: "setState",
          config: { path: "form.name", value: "Ada" },
        },
      ],
      focus: [{ id: "focus", type: "custom", config: { name: "ignored" } }],
    };

    expect(normalizeV1EventsForRuntime(events)).toEqual({
      click: { type: "navigate", payload: { path: "/docs" } },
      submit: { type: "api", payload: { url: "/api/save" } },
      change: {
        type: "setState",
        payload: { path: "form.name", value: "Ada" },
      },
    });
  });

  it("uses the first enabled unconditional action for each supported event", () => {
    expect(
      normalizeV1EventsForRuntime({
        click: [
          { id: "disabled", type: "navigate", config: {}, disabled: true },
          { id: "enabled", type: "navigate", config: { path: "/ok" } },
        ],
      }),
    ).toEqual({
      click: { type: "navigate", payload: { path: "/ok" } },
    });
  });
});

describe("resolveSDUINodeRuntimeFields", () => {
  it("preserves legacy dot and on fields", () => {
    expect(
      resolveSDUINodeRuntimeFields(
        {
          type: "Button",
          dot: "bg-{{ color }}",
          on: { click: { type: "navigate", payload: { path: "/legacy" } } },
        },
        { color: "cyan-500" },
      ),
    ).toEqual({
      dot: "bg-cyan-500",
      on: { click: { type: "navigate", payload: { path: "/legacy" } } },
    });
  });

  it("resolves canonical V1 style and event fields for the legacy renderer", () => {
    const node: SDUINodeV1 = {
      id: "cta",
      type: "Button",
      style: { source: "px-4 text-{{ tone }}" },
      events: {
        click: [{ id: "go", type: "navigate", config: { path: "/v1" } }],
      },
    };

    expect(resolveSDUINodeRuntimeFields(node, { tone: "cyan-600" })).toEqual({
      dot: "px-4 text-cyan-600",
      on: { click: { type: "navigate", payload: { path: "/v1" } } },
    });
  });
});

describe("iterateEach", () => {
  const data = {
    emotions: [
      { id: "joy", value: 0.8 },
      { id: "calm", value: 0.6 },
    ],
    title: "Report",
  };

  it("returns scoped data for each item", () => {
    const result = iterateEach({ of: "emotions" }, data);
    expect(result).toHaveLength(2);
    expect(result[0].scopedData.item).toEqual({ id: "joy", value: 0.8 });
    expect(result[0].scopedData.index).toBe(0);
    expect(result[0].scopedData.title).toBe("Report"); // parent data preserved
    expect(result[1].scopedData.item).toEqual({ id: "calm", value: 0.6 });
    expect(result[1].scopedData.index).toBe(1);
  });

  it("uses custom as/indexAs names", () => {
    const result = iterateEach({ of: "emotions", as: "e", indexAs: "i" }, data);
    expect(result[0].scopedData.e).toEqual({ id: "joy", value: 0.8 });
    expect(result[0].scopedData.i).toBe(0);
    expect(result[0].scopedData.item).toBeUndefined();
  });

  it("returns empty array for missing path", () => {
    const result = iterateEach({ of: "nonexistent" }, data);
    expect(result).toEqual([]);
  });

  it("returns empty array for non-array value", () => {
    const result = iterateEach({ of: "title" }, data);
    expect(result).toEqual([]);
  });

  it("returns empty array for empty array", () => {
    const result = iterateEach({ of: "items" }, { items: [] });
    expect(result).toEqual([]);
  });

  it("uses each.key for stable React keys", () => {
    const result = iterateEach({ of: "emotions", key: "id" }, data);
    expect(result[0].key).toBe("joy");
    expect(result[1].key).toBe("calm");
  });

  it("falls back to index when each.key is missing from item", () => {
    const result = iterateEach({ of: "emotions", key: "nonexistent" }, data);
    expect(result[0].key).toBe("0");
    expect(result[1].key).toBe("1");
  });

  it("falls back to index when no key specified", () => {
    const result = iterateEach({ of: "emotions" }, data);
    expect(result[0].key).toBe("0");
    expect(result[1].key).toBe("1");
  });

  it("supports nested each (scoped data includes parent iteration)", () => {
    const nestedData = {
      categories: [{ name: "A", items: [{ id: 1 }, { id: 2 }] }],
    };
    const outer = iterateEach({ of: "categories", as: "cat" }, nestedData);
    expect(outer).toHaveLength(1);

    // Simulate inner each using outer scoped data
    const inner = iterateEach(
      { of: "cat.items", as: "sub" },
      outer[0].scopedData,
    );
    expect(inner).toHaveLength(2);
    expect(inner[0].scopedData.sub).toEqual({ id: 1 });
    expect(inner[0].scopedData.cat).toEqual({
      name: "A",
      items: [{ id: 1 }, { id: 2 }],
    });
  });
});

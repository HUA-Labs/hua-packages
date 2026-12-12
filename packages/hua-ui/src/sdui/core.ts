/**
 * SDUI Core — platform-agnostic logic
 *
 * SDUIRenderer에서 추출한 순수 함수 + v2 유틸리티
 */

import type {
  SDUIAction,
  SDUIActionV1,
  SDUICondition,
  SDUIConditionGroup,
  SDUIConditionRule,
  SDUIEachBinding,
  SDUIEventHandlers,
  SDUIEventMap,
  SDUINode,
  SDUINodeV1,
  SDUIStyleIntent,
} from "./types";

/**
 * 데이터 경로로 값 가져오기
 * 예: "user.profile.name" → data.user.profile.name
 */
export function getByPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce((acc: unknown, key) => {
    if (acc && typeof acc === "object" && key in acc) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

/**
 * 데이터 경로로 값 설정하기 (immutable)
 */
export function setByPath(
  obj: Record<string, unknown>,
  path: string,
  value: unknown,
): Record<string, unknown> {
  const keys = path.split(".");
  const result = { ...obj };
  let current: Record<string, unknown> = result;

  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    current[key] = { ...((current[key] as Record<string, unknown>) || {}) };
    current = current[key] as Record<string, unknown>;
  }

  current[keys[keys.length - 1]] = value;
  return result;
}

/**
 * 조건 평가
 */
export function evaluateCondition(
  condition: SDUICondition,
  data: Record<string, unknown>,
): boolean {
  return (
    compareCondition(
      getByPath(data, condition.path),
      condition.operator,
      condition.value,
    ) ?? true
  );
}

function compareCondition(
  value: unknown,
  operator: SDUIConditionRule["operator"],
  expected: unknown,
): boolean | undefined {
  switch (operator) {
    case "eq":
      return value === expected;
    case "neq":
      return value !== expected;
    case "gt":
      return typeof value === "number" && value > (expected as number);
    case "lt":
      return typeof value === "number" && value < (expected as number);
    case "gte":
      return typeof value === "number" && value >= (expected as number);
    case "lte":
      return typeof value === "number" && value <= (expected as number);
    case "exists":
      return value !== undefined && value !== null;
    case "notExists":
      return value === undefined || value === null;
    default:
      return undefined;
  }
}

function isConditionValueEmpty(value: unknown): boolean {
  if (Array.isArray(value)) return value.length === 0;
  if (value !== null && typeof value === "object")
    return Object.keys(value).length === 0;
  return value === undefined || value === null || value === "";
}

function evaluateConditionRule(
  rule: SDUIConditionRule,
  data: Record<string, unknown>,
): boolean | undefined {
  if (!rule || typeof rule.field !== "string" || rule.field.length === 0)
    return undefined;
  const value = getByPath(data, rule.field);
  const { operator, value: expected } = rule;

  switch (operator) {
    case "contains":
    case "notContains": {
      const contains =
        (typeof value === "string" && value.includes(String(expected))) ||
        (Array.isArray(value) && value.includes(expected));
      return operator === "contains" ? contains : !contains;
    }
    case "startsWith":
      return typeof value === "string" && value.startsWith(String(expected));
    case "endsWith":
      return typeof value === "string" && value.endsWith(String(expected));
    case "empty":
      return isConditionValueEmpty(value);
    case "notEmpty":
      return !isConditionValueEmpty(value);
    default:
      return compareCondition(value, operator, expected);
  }
}

export function evaluateConditionGroup(
  condition: SDUIConditionGroup,
  data: Record<string, unknown>,
): boolean {
  const { rules, operator = "and" } = condition;
  if (!Array.isArray(rules) || (operator !== "and" && operator !== "or"))
    return false;
  if (rules.length === 0) return true;

  let matches = operator === "and";
  for (const rule of rules) {
    try {
      const result = evaluateConditionRule(rule, data);
      if (result === undefined) return false;
      matches = operator === "and" ? matches && result : matches || result;
    } catch {
      // A wire value that cannot be coerced must not break the page.
      return false;
    }
  }
  return matches;
}

/**
 * Props에서 데이터 바인딩 처리
 * {{ path }} 형식을 실제 데이터로 치환
 */
export function resolveProps(
  props: Record<string, unknown>,
  data: Record<string, unknown>,
): Record<string, unknown> {
  const resolved: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(props)) {
    if (typeof value === "string") {
      // {{ path }} 패턴 처리
      const bindingMatch = value.match(/^\{\{\s*(.+?)\s*\}\}$/);
      if (bindingMatch) {
        resolved[key] = getByPath(data, bindingMatch[1]);
      } else {
        // 문자열 내 부분 바인딩: "Hello, {{ user.name }}!"
        resolved[key] = resolveTextBindings(value, data);
      }
    } else if (Array.isArray(value)) {
      resolved[key] = value.map((item) =>
        typeof item === "object" && item !== null
          ? resolveProps(item as Record<string, unknown>, data)
          : item,
      );
    } else if (typeof value === "object" && value !== null) {
      resolved[key] = resolveProps(value as Record<string, unknown>, data);
    } else {
      resolved[key] = value;
    }
  }

  return resolved;
}

/**
 * 텍스트 내 {{ path }} 바인딩을 데이터로 치환
 */
export function resolveTextBindings(
  text: string,
  data: Record<string, unknown>,
): string {
  return text.replace(/\{\{\s*(.+?)\s*\}\}/g, (_, path) => {
    const val = getByPath(data, path);
    return val !== undefined ? String(val) : "";
  });
}

/**
 * dot 문자열 내 {{ path }} 바인딩 resolve
 * 예: "bg-{{ emotion.color }}" + {emotion: {color: "cyan-500"}} → "bg-cyan-500"
 */
export function resolveDotString(
  dot: string,
  data: Record<string, unknown>,
): string {
  return resolveTextBindings(dot, data);
}

/**
 * Select the authored Dot expression without resolving its data bindings.
 *
 * A nonblank `style.source` wins and retains its original text.
 * `style.tokens[].raw` is a safe fallback for persisted canonical V1 tokens.
 */
export function selectSDUIStyleIntentSource(
  style: SDUIStyleIntent | undefined,
): string | undefined {
  if (style?.source?.trim()) return style.source;

  const tokenSource = style?.tokens
    ?.map((token) => token.raw)
    .filter((raw): raw is string => typeof raw === "string" && raw.length > 0)
    .join(" ")
    .trim();
  return tokenSource || undefined;
}

/** Resolve the selected Dot expression using the current render data. */
export function resolveSDUIStyleIntentSource(
  style: SDUIStyleIntent | undefined,
  data: Record<string, unknown>,
): string | undefined {
  const source = selectSDUIStyleIntentSource(style);
  return source === undefined
    ? undefined
    : resolveDotString(source.trim(), data);
}

/**
 * Convert a V1 action into the legacy renderer action surface.
 *
 * Conditional V1 actions are intentionally skipped until the renderer supports
 * V1 condition groups. That keeps this ingestion slice fail-closed instead of
 * silently executing actions whose conditions were not evaluated.
 */
export function normalizeV1ActionForRuntime(
  action: SDUIActionV1,
): SDUIAction | undefined {
  if (action.disabled || action.condition) return undefined;

  if (
    action.type === "navigate" ||
    action.type === "api" ||
    action.type === "setState" ||
    action.type === "custom"
  ) {
    return {
      type: action.type,
      payload: action.config,
    };
  }

  return {
    type: "custom",
    payload: {
      id: action.id,
      type: action.type,
      config: action.config,
    },
  };
}

/**
 * Convert common V1 events into the existing renderer event handlers.
 */
export function normalizeV1EventsForRuntime(
  events: SDUIEventMap | undefined,
): SDUIEventHandlers | undefined {
  if (!events) return undefined;

  const runtimeEvents: SDUIEventHandlers = {};
  const supportedEvents: Array<keyof SDUIEventHandlers> = [
    "click",
    "submit",
    "change",
  ];

  for (const eventName of supportedEvents) {
    const action = events[eventName]
      ?.map(normalizeV1ActionForRuntime)
      .find(Boolean);
    if (action) runtimeEvents[eventName] = action;
  }

  return Object.keys(runtimeEvents).length > 0 ? runtimeEvents : undefined;
}

export interface SDUIResolvedRuntimeFields {
  dot?: string;
  on?: SDUIEventHandlers;
}

/**
 * Resolve the renderer-facing fields shared by legacy nodes and canonical V1
 * nodes.
 */
export function resolveSDUINodeRuntimeFields(
  node: SDUINode | SDUINodeV1,
  data: Record<string, unknown>,
): SDUIResolvedRuntimeFields {
  const legacyNode = node as SDUINode;
  const v1Node = node as SDUINodeV1;

  return {
    dot: legacyNode.dot
      ? resolveDotString(legacyNode.dot, data)
      : resolveSDUIStyleIntentSource(v1Node.style, data),
    on: legacyNode.on ?? normalizeV1EventsForRuntime(v1Node.events),
  };
}

/**
 * each 반복 결과 항목
 */
export interface EachIterationItem {
  /** Scoped data (부모 data + item/index 주입) */
  scopedData: Record<string, unknown>;
  /** Stable React key (each.key path → item value, fallback: index) */
  key: string;
}

/**
 * each 바인딩을 처리하여 scoped data + key 배열 반환
 *
 * 각 항목은 부모 data를 복사 + item/index 변수 주입
 * each.key가 있으면 item에서 해당 경로의 값을 React key로 사용
 */
export function iterateEach(
  each: SDUIEachBinding,
  data: Record<string, unknown>,
): EachIterationItem[] {
  const items = getByPath(data, each.of);
  if (!Array.isArray(items)) {
    return [];
  }

  const itemKey = each.as || "item";
  const indexKey = each.indexAs || "index";

  return items.map((item, index) => {
    const scopedData = {
      ...data,
      [itemKey]: item,
      [indexKey]: index,
    };

    // Resolve stable key from item
    let key = String(index);
    if (each.key && item && typeof item === "object") {
      const keyVal = getByPath(item as Record<string, unknown>, each.key);
      if (keyVal !== undefined && keyVal !== null) {
        key = String(keyVal);
      }
    }

    return { scopedData, key };
  });
}

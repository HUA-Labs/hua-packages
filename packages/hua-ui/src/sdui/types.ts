/**
 * SDUI (Server-Driven UI) Type Definitions
 *
 * JSON 스키마로 UI를 정의하고 렌더링하는 시스템
 */

/**
 * 기본 SDUI 노드 타입
 */
export interface SDUINode {
  /** 컴포넌트 타입 (Button, Card, HeroSection 등) */
  type: string;
  /** 컴포넌트 props */
  props?: Record<string, unknown>;
  /** 자식 노드들 */
  children?: SDUINode[] | string;
  /** 고유 키 (리스트 렌더링용) */
  key?: string;
  /** 조건부 렌더링 */
  when?: SDUICondition;
  /** 이벤트 핸들러 */
  on?: SDUIEventHandlers;
  /** Cross-platform styling via dot engine */
  dot?: string;
  /** Array iteration: render children per item */
  each?: SDUIEachBinding;
  /** Accessibility constraints */
  constraints?: SDUIConstraints;
}

/**
 * 배열 반복 바인딩
 */
export interface SDUIEachBinding {
  /** Data path to array (예: "emotions", "report.entries") */
  of: string;
  /** Item variable name (default: "item") */
  as?: string;
  /** Index variable name (default: "index") */
  indexAs?: string;
  /** Item key path for stable React keys (예: "id", "name"). Falls back to index. */
  key?: string;
}

/**
 * 접근성 제약 조건
 */
export interface SDUIConstraints {
  /** Semantic role */
  role?:
    | "button"
    | "link"
    | "heading"
    | "img"
    | "list"
    | "listitem"
    | "region"
    | "navigation"
    | "main"
    | "alert"
    | "status"
    | "dialog"
    | "tab"
    | "tabpanel"
    | "tablist"
    | "none";
  /** Accessible label */
  label?: string;
  /** Heading level (1-6) */
  level?: number;
  /** Hidden from a11y tree */
  hidden?: boolean;
  /** Minimum tap target size in px (web: min-width/min-height, native: hitSlop) */
  minTapTarget?: number;
  /** Max lines before truncation (web: line-clamp, native: numberOfLines) */
  truncate?: number;
}

/**
 * 조건부 렌더링
 */
export interface SDUICondition {
  /** 데이터 경로 (예: "user.isLoggedIn") */
  path: string;
  /** 연산자 */
  operator: "eq" | "neq" | "gt" | "lt" | "gte" | "lte" | "exists" | "notExists";
  /** 비교 값 */
  value?: unknown;
}

/**
 * 이벤트 핸들러
 */
export interface SDUIEventHandlers {
  click?: SDUIAction;
  submit?: SDUIAction;
  change?: SDUIAction;
}

/**
 * 액션 정의
 */
export interface SDUIAction {
  /** 액션 타입 */
  type: "navigate" | "api" | "setState" | "openModal" | "closeModal" | "custom";
  /** 액션 페이로드 */
  payload?: Record<string, unknown>;
}

/**
 * 페이지 스키마 (전체 페이지 정의)
 */
export interface SDUIPageSchema {
  /** 스키마 버전 (미지정 = v1 호환) */
  schemaVersion?: number;
  /** 페이지 ID */
  id: string;
  /** 페이지 제목 */
  title?: string;
  /** 메타데이터 */
  meta?: {
    description?: string;
    keywords?: string[];
  };
  /** 초기 데이터 */
  data?: Record<string, unknown>;
  /** 루트 노드 */
  root: SDUINode;
}

// ============================================
// Schema V1 — Published Canonical Contract
// ============================================

import type { DotToken } from "@hua-labs/dot";

/**
 * V1 Page Envelope — published artifact top-level shape.
 */
export interface SDUIPageSchemaV1 {
  /** Required, semver string (e.g. "1.0.0") */
  schemaVersion: string;
  /** Page ID */
  id: string;
  /** Page title */
  title?: string;
  /** Metadata */
  meta?: {
    description?: string;
    keywords?: string[];
    targets?: Array<"web" | "native" | "flutter">;
  };
  /** Initial data context */
  data?: Record<string, unknown>;
  /** Root node */
  root: SDUINodeV1;
}

/**
 * Runtime renderer node input.
 *
 * The React renderer accepts legacy runtime nodes and canonical V1 nodes. V1
 * fields are normalized into the existing dot/action runtime surface before
 * component rendering.
 */
export type SDUIRuntimeNode = SDUINode | SDUINodeV1;

/**
 * Runtime renderer page input.
 */
export type SDUIRuntimePageSchema = SDUIPageSchema | SDUIPageSchemaV1;

/**
 * V1 Node Shape — canonical published node.
 */
export interface SDUINodeV1 {
  /** Unique identifier */
  id: string;
  /** Component type (e.g. "Button", "Box") */
  type: string;
  /** Component props */
  props?: Record<string, unknown>;
  /** Children: node array or text */
  children?: SDUINodeV1[] | string;
  /** Style slot: tokens (canonical) + source (human-readable) */
  style?: SDUIStyleIntent;
  /** Motion intent slot: declarative, package-catalog-backed metadata */
  motion?: SDUIMotionIntent | SDUIMotionIntent[];
  /** Conditional rendering (group-based) */
  when?: SDUIConditionGroup;
  /** Event → action[] map */
  events?: SDUIEventMap;
  /** Array iteration binding */
  each?: SDUIEachBinding;
  /** Accessibility constraints */
  constraints?: SDUIConstraints;
}

/**
 * V1 Style Slot — dual representation: tokens (canonical) + source (debug).
 */
export interface SDUIStyleIntent {
  /** Parsed dot tokens (canonical persisted form) */
  tokens?: DotToken[];
  /** Original dot source string (authoring/debug) */
  source?: string;
}

/**
 * V1 Motion Trigger — declarative trigger labels, not hook names.
 */
export type SDUIMotionTrigger =
  | "mount"
  | "visible"
  | "hover"
  | "press"
  | "focus"
  | "load";

/**
 * V1 Motion Intent ID — mirrors the current package-owned motion-core catalog.
 */
export type SDUIMotionIntentId =
  | "fade"
  | "slide"
  | "scale"
  | "bounce"
  | "spring"
  | "pulse"
  | "stagger"
  | "orchestration";

/**
 * V1 Motion Profile Name — built-in motion-core profile labels.
 */
export type SDUIMotionProfileName = "neutral" | "hua";

/**
 * V1 Reduced Motion Strategy — built-in motion-core fallback labels.
 */
export type SDUIMotionReducedMotionStrategy = "skip" | "fade-only" | "minimal";

/**
 * V1 Motion Runtime Target — executable renderer targets only.
 */
export type SDUIMotionRuntimeTarget = "web" | "native";

/**
 * V1 Motion Intent — additive schema 1.1.0 slot.
 *
 * Runtime adapters must resolve `intent` through the package-owned
 * `@hua-labs/motion-core` projection catalog before executing anything.
 */
export interface SDUIMotionIntent {
  /** Package-owned motion intent id */
  intent: SDUIMotionIntentId;
  /** Declarative trigger label */
  trigger?: SDUIMotionTrigger;
  /** Built-in motion profile name */
  profile?: SDUIMotionProfileName;
  /** Reduced-motion fallback strategy */
  reducedMotion?: SDUIMotionReducedMotionStrategy;
  /** Optional selected runtime target for validation/handoff */
  target?: SDUIMotionRuntimeTarget;
  /** Declaratively disable this motion intent */
  disabled?: boolean;
}

/**
 * V1 Condition Operator
 */
export type SDUIConditionOperator =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "contains"
  | "notContains"
  | "startsWith"
  | "endsWith"
  | "exists"
  | "notExists"
  | "empty"
  | "notEmpty";

/**
 * V1 Condition Rule
 */
export interface SDUIConditionRule {
  /** Data path (e.g. "user.isLoggedIn") */
  field: string;
  /** Comparison operator */
  operator: SDUIConditionOperator;
  /** Comparison value */
  value?: unknown;
}

/**
 * V1 Condition Group — AND/OR grouping of rules.
 */
export interface SDUIConditionGroup {
  /** Condition rules */
  rules: SDUIConditionRule[];
  /** Logical operator between rules (default: "and") */
  operator?: "and" | "or";
}

/**
 * V1 Event Map — event type → action array.
 */
export interface SDUIEventMap {
  click?: SDUIActionV1[];
  submit?: SDUIActionV1[];
  change?: SDUIActionV1[];
  focus?: SDUIActionV1[];
  blur?: SDUIActionV1[];
  hover?: SDUIActionV1[];
  load?: SDUIActionV1[];
}

/**
 * V1 Action Shape — declarative action intent.
 */
export interface SDUIActionV1 {
  /** Action ID */
  id: string;
  /** Action type */
  type:
    | "navigate"
    | "api"
    | "setState"
    | "toast"
    | "modal"
    | "analytics"
    | "custom";
  /** Action-specific configuration */
  config: Record<string, unknown>;
  /** Disable this action */
  disabled?: boolean;
  /** Conditional execution */
  condition?: SDUIConditionGroup;
  /** Actions to run on success */
  onSuccess?: SDUIActionV1[];
  /** Actions to run on error */
  onError?: SDUIActionV1[];
}

// ============================================
// Legacy Types (runtime v0 — kept for compat)
// ============================================

/**
 * 컴포넌트 레지스트리 타입
 * Record<string, unknown>으로 처리하고 렌더링 시 타입 가드 사용
 */
export type SDUIComponentRegistry = Record<
  string,
  React.ComponentType<Record<string, unknown>>
>;

/**
 * 렌더러 컨텍스트
 */
export interface SDUIContext {
  /** 페이지 데이터 */
  data: Record<string, unknown>;
  /** 데이터 업데이트 함수 */
  setData: (path: string, value: unknown) => void;
  /** 액션 핸들러 */
  handleAction: (action: SDUIAction) => void;
  /** 네비게이션 함수 */
  navigate: (path: string) => void;
}

/**
 * 렌더러 Props
 */
export interface SDUIRendererProps {
  /** 렌더링할 스키마 */
  schema: SDUIRuntimeNode | SDUIRuntimePageSchema;
  /** 컴포넌트 레지스트리 (기본 제공 + 커스텀) */
  components?: SDUIComponentRegistry;
  /** Initial writable state, applied when the renderer mounts. */
  data?: Record<string, unknown>;
  /** Live read-only values. Each supplied top-level key shadows the writable state. */
  bindingData?: Readonly<Record<string, unknown>>;
  /** 액션 핸들러 (커스텀 액션용) */
  onAction?: (action: SDUIAction) => void;
  /** 네비게이션 핸들러 */
  onNavigate?: (path: string) => void;
}

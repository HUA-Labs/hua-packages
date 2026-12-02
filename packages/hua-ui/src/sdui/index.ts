/**
 * SDUI (Server-Driven UI) Module
 *
 * JSON 스키마로 UI를 동적으로 렌더링하는 시스템
 *
 * @example
 * ```tsx
 * import { SDUIRenderer } from "@hua-labs/ui/sdui";
 *
 * const schema = {
 *   type: "Card",
 *   dot: "p-4",
 *   children: [
 *     { type: "H2", children: "Hello SDUI!" },
 *     { type: "Text", children: "Welcome, {{ user.name }}!" }
 *   ]
 * };
 *
 * <SDUIRenderer
 *   schema={schema}
 *   data={{ user: { name: "John" } }}
 * />
 * ```
 */

// Types — Legacy (v0 runtime)
export type {
  SDUINode,
  SDUIPageSchema,
  SDUICondition,
  SDUIAction,
  SDUIEventHandlers,
  SDUIContext,
  SDUIRendererProps,
  SDUIComponentRegistry,
  SDUIEachBinding,
  SDUIConstraints,
} from "./types";

// Types — V1 Canonical Contract
export type {
  SDUINodeV1,
  SDUIPageSchemaV1,
  SDUIStyleIntent,
  SDUIMotionIntent,
  SDUIMotionIntentId,
  SDUIMotionProfileName,
  SDUIMotionReducedMotionStrategy,
  SDUIMotionRuntimeTarget,
  SDUIMotionTrigger,
  SDUIConditionGroup,
  SDUIConditionRule,
  SDUIConditionOperator,
  SDUIEventMap,
  SDUIActionV1,
  SDUIRuntimeNode,
  SDUIRuntimePageSchema,
} from "./types";

// Validation helpers
export {
  SDUI_MOTION_PROFILE_NAMES,
  SDUI_MOTION_RUNTIME_TARGETS,
  SDUI_MOTION_SCHEMA_VERSION,
  SDUI_MOTION_TRIGGERS,
  SDUI_REDUCED_MOTION_STRATEGIES,
  validateSDUIPageSchemaV1,
} from "./validation";
export type {
  SDUIMotionProjectionCatalogLike,
  SDUIValidationOptions,
} from "./validation";

// Manifest / tree explain preview
export {
  SDUI_DEFAULT_MANIFEST,
  SDUI_MANIFEST_COMPONENT_NAMES,
  SDUI_MANIFEST_PREVIEW_VERSION,
  SDUI_RENDERER_MAPPED_EVENT_NAMES,
  SDUI_SCHEMA_EVENT_NAMES,
  SDUI_STYLE_INTENT_SLOTS,
  SDUI_TREE_EXPLAIN_TARGETS,
  explainSDUITree,
  getDefaultSDUIManifest,
} from "./manifest";
export type {
  SDUIManifestComponent,
  SDUIManifestComponentCategory,
  SDUIManifestComponentName,
  SDUIManifestEventPolicy,
  SDUIManifestPreview,
  SDUIManifestStylePolicy,
  SDUIManifestStyleSlot,
  SDUIRendererMappedEventName,
  SDUISchemaEventName,
  SDUITreeDotExplainSummary,
  SDUITreeExplainIssue,
  SDUITreeExplainNode,
  SDUITreeExplainOptions,
  SDUITreeExplainResult,
  SDUITreeExplainSeverity,
  SDUIWebStyleHostResolver,
} from "./manifest";

// Core (platform-agnostic utilities)
export {
  getByPath,
  setByPath,
  evaluateCondition,
  resolveProps,
  resolveTextBindings,
  resolveDotString,
  selectSDUIStyleIntentSource,
  resolveSDUIStyleIntentSource,
  normalizeV1ActionForRuntime,
  normalizeV1EventsForRuntime,
  resolveSDUINodeRuntimeFields,
  iterateEach,
} from "./core";
export type { EachIterationItem, SDUIResolvedRuntimeFields } from "./core";

// Registry
export {
  defaultRegistry,
  extendRegistry,
  hasComponent,
  useSDUIWebStyleHost,
} from "./registry";

// Renderer
export { SDUIRenderer, SDUIFromJSON, useSDUI } from "./SDUIRenderer";

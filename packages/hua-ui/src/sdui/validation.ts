/**
 * SDUI V1 validation helpers.
 *
 * These helpers are pure and do not execute renderer or motion runtime code.
 */

export const SDUI_MOTION_SCHEMA_VERSION = "1.1.0" as const;

export const SDUI_MOTION_TRIGGERS = [
  "mount",
  "visible",
  "hover",
  "press",
  "focus",
  "load",
] as const;

export const SDUI_MOTION_PROFILE_NAMES = ["neutral", "hua"] as const;

export const SDUI_REDUCED_MOTION_STRATEGIES = [
  "skip",
  "fade-only",
  "minimal",
] as const;

export const SDUI_MOTION_RUNTIME_TARGETS = ["web", "native"] as const;

type SemverTuple = readonly [number, number, number];

type MotionRuntimeTarget = (typeof SDUI_MOTION_RUNTIME_TARGETS)[number];

type MotionSupportLevel =
  | "direct"
  | "selected-subset"
  | "manifest-only"
  | "planned"
  | "unsupported";

interface MotionProjectionSupportLike {
  level: MotionSupportLevel;
}

interface MotionProjectionEntryLike {
  id: string;
  supportsReducedMotionStrategy?: boolean;
  support?: Partial<Record<MotionRuntimeTarget, MotionProjectionSupportLike>>;
}

export interface SDUIMotionProjectionCatalogLike {
  intents: readonly MotionProjectionEntryLike[];
}

export interface SDUIValidationOptions {
  /**
   * Package-owned `@hua-labs/motion-core` projection catalog.
   *
   * Validation fails closed for any `motion` slot when this is absent.
   */
  motionProjectionCatalog?: SDUIMotionProjectionCatalogLike;
  /** Opt-in executable Web contract supplied by the installed Motion Core. */
  validateWebMotion?: (schema: Record<string, unknown>) => readonly string[];
}

interface V1Node {
  id?: string;
  type?: string;
  props?: unknown;
  children?: unknown;
  style?: { tokens?: unknown[]; source?: string };
  motion?: unknown;
  when?: { rules?: unknown[]; operator?: string };
  events?: Record<string, unknown[]>;
  each?: { of?: string };
  constraints?: Record<string, unknown>;
  // Legacy fields that should NOT be present.
  key?: string;
  dot?: string;
  on?: Record<string, unknown>;
  condition?: Record<string, unknown>;
}

interface V1PageSchema {
  schemaVersion?: string;
  id?: string;
  root?: unknown;
  title?: string;
  meta?: Record<string, unknown>;
  data?: Record<string, unknown>;
}

/**
 * Validate a V1 page schema for publishing.
 *
 * Returns error messages. Empty array means valid.
 */
export function validateSDUIPageSchemaV1(
  schema: Record<string, unknown>,
  options: SDUIValidationOptions = {},
): string[] {
  if (!isRecord(schema)) return ["Schema must be an object"];

  const errors: string[] = [];
  const page = schema as V1PageSchema;
  const schemaVersion = page.schemaVersion;

  if (!schemaVersion) {
    errors.push("Missing required field: schemaVersion");
  } else if (typeof schemaVersion !== "string") {
    errors.push("schemaVersion must be a string (semver)");
  } else if (!parseSemver(schemaVersion)) {
    errors.push(
      `Invalid schemaVersion format: "${schemaVersion}" (expected semver like "1.0.0")`,
    );
  }

  if (!page.id) {
    errors.push("Missing required field: id");
  }

  if (!page.root) {
    errors.push("Missing required field: root");
    return errors;
  }

  errors.push(...validateNode(page.root, "root", schemaVersion, options));

  const ids = collectIds(page.root);
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      errors.push(`Duplicate node ID: "${id}"`);
    }
    seen.add(id);
  }

  errors.push(...checkLegacyFields(page.root));
  if (schema.webMotion !== undefined) {
    if (options.validateWebMotion) errors.push(...options.validateWebMotion(schema));
    else errors.push("webMotion: requires the installed Web motion validator");
  }

  return errors;
}

function validateNode(
  value: unknown,
  path: string,
  schemaVersion: string | undefined,
  options: SDUIValidationOptions,
): string[] {
  if (!isRecord(value)) return [`${path}: node must be an object`];

  const node = value as V1Node;
  const errors: string[] = [];

  if (!node.id) {
    errors.push(`${path}: missing required field "id"`);
  } else if (typeof node.id !== "string") {
    errors.push(`${path}: "id" must be a string`);
  }

  if (!node.type) {
    errors.push(`${path}: missing required field "type"`);
  } else if (typeof node.type !== "string") {
    errors.push(`${path}: "type" must be a string`);
  }

  if (node.props != null && !isRecord(node.props)) {
    errors.push(`${path}: "props" must be an object`);
  }

  if (Array.isArray(node.children)) {
    for (let i = 0; i < node.children.length; i++) {
      errors.push(
        ...validateNode(
          node.children[i],
          `${path}.children[${i}]`,
          schemaVersion,
          options,
        ),
      );
    }
  } else if (node.children != null && typeof node.children !== "string") {
    errors.push(`${path}: "children" must be a string or an array of nodes`);
  }

  if (
    node.type === "Tooltip" &&
    (typeof node.children !== "string" || node.children.trim().length === 0)
  ) {
    errors.push(
      `${path}: Tooltip requires exactly one non-empty string child trigger`,
    );
  }

  errors.push(...validateStyle(node, path));
  errors.push(...validateMotion(node.motion, path, schemaVersion, options));
  errors.push(...validateEvents(node, path));

  if (node.when && !Array.isArray(node.when.rules)) {
    errors.push(`${path}: "when.rules" must be an array`);
  }

  if (node.each && (!node.each.of || typeof node.each.of !== "string")) {
    errors.push(`${path}: "each.of" must be a non-empty string`);
  }

  return errors;
}

function validateStyle(node: V1Node, path: string): string[] {
  const errors: string[] = [];

  if (node.style == null) {
    return errors;
  }

  if (!isRecord(node.style)) {
    errors.push(`${path}: "style" must be an object`);
    return errors;
  }

  if (
    node.style.source !== undefined &&
    typeof node.style.source !== "string"
  ) {
    errors.push(`${path}: "style.source" must be a string`);
  }

  if (node.style.tokens !== undefined) {
    if (!Array.isArray(node.style.tokens)) {
      errors.push(`${path}: "style.tokens" must be an array`);
    } else {
      for (let i = 0; i < node.style.tokens.length; i++) {
        const token = node.style.tokens[i] as Record<string, unknown>;
        if (typeof token !== "object" || token === null) {
          errors.push(
            `${path}: "style.tokens[${i}]" must be a DotToken object`,
          );
        } else if (typeof token.raw !== "string") {
          errors.push(`${path}: "style.tokens[${i}].raw" must be a string`);
        }
      }
    }
  }

  return errors;
}

function validateMotion(
  motion: unknown,
  path: string,
  schemaVersion: string | undefined,
  options: SDUIValidationOptions,
): string[] {
  if (motion === undefined) {
    return [];
  }

  const errors: string[] = [];

  if (!schemaSupportsMotion(schemaVersion)) {
    errors.push(
      `${path}: "motion" requires schemaVersion >= "${SDUI_MOTION_SCHEMA_VERSION}"`,
    );
  }

  if (!options.motionProjectionCatalog) {
    errors.push(
      `${path}: "motion" requires a motion intent projection catalog from @hua-labs/motion-core`,
    );
  }

  if (Array.isArray(motion)) {
    for (let i = 0; i < motion.length; i++) {
      errors.push(
        ...validateMotionIntent(
          motion[i],
          `${path}.motion[${i}]`,
          options.motionProjectionCatalog,
        ),
      );
    }
    return errors;
  }

  errors.push(
    ...validateMotionIntent(
      motion,
      `${path}.motion`,
      options.motionProjectionCatalog,
    ),
  );

  return errors;
}

function validateMotionIntent(
  motion: unknown,
  path: string,
  catalog: SDUIMotionProjectionCatalogLike | undefined,
): string[] {
  const errors: string[] = [];

  if (!isRecord(motion)) {
    errors.push(`${path}: must be a motion intent object`);
    return errors;
  }

  const allowedKeys = new Set([
    "intent",
    "trigger",
    "profile",
    "reducedMotion",
    "target",
    "disabled",
  ]);

  for (const key of Object.keys(motion)) {
    if (!allowedKeys.has(key)) {
      errors.push(`${path}: unexpected motion field "${key}"`);
    }
  }

  if (typeof motion.intent !== "string") {
    errors.push(`${path}.intent must be a string`);
  }

  const entry =
    typeof motion.intent === "string"
      ? catalog?.intents.find((intent) => intent.id === motion.intent)
      : undefined;

  if (typeof motion.intent === "string" && catalog && !entry) {
    errors.push(
      `${path}.intent "${motion.intent}" is not in the motion catalog`,
    );
  }

  if (
    motion.trigger !== undefined &&
    !isOneOf(motion.trigger, SDUI_MOTION_TRIGGERS)
  ) {
    errors.push(
      `${path}.trigger must be one of ${formatAllowed(SDUI_MOTION_TRIGGERS)}`,
    );
  }

  if (
    motion.profile !== undefined &&
    !isOneOf(motion.profile, SDUI_MOTION_PROFILE_NAMES)
  ) {
    errors.push(
      `${path}.profile must be one of ${formatAllowed(SDUI_MOTION_PROFILE_NAMES)}`,
    );
  }

  if (
    motion.reducedMotion !== undefined &&
    !isOneOf(motion.reducedMotion, SDUI_REDUCED_MOTION_STRATEGIES)
  ) {
    errors.push(
      `${path}.reducedMotion must be one of ${formatAllowed(SDUI_REDUCED_MOTION_STRATEGIES)}`,
    );
  }

  if (
    motion.reducedMotion !== undefined &&
    entry &&
    entry.supportsReducedMotionStrategy === false
  ) {
    errors.push(
      `${path}.reducedMotion is not supported by intent "${entry.id}"`,
    );
  }

  if (
    motion.target !== undefined &&
    !isOneOf(motion.target, SDUI_MOTION_RUNTIME_TARGETS)
  ) {
    errors.push(
      `${path}.target must be one of ${formatAllowed(SDUI_MOTION_RUNTIME_TARGETS)}`,
    );
  }

  if (isOneOf(motion.target, SDUI_MOTION_RUNTIME_TARGETS) && entry) {
    const support = entry.support?.[motion.target];
    if (!support || !isExecutableMotionSupport(support.level)) {
      errors.push(
        `${path}.target "${motion.target}" is not executable for intent "${entry.id}"`,
      );
    }
  }

  if (motion.disabled !== undefined && typeof motion.disabled !== "boolean") {
    errors.push(`${path}.disabled must be a boolean`);
  }

  return errors;
}

function validateEvents(node: V1Node, path: string): string[] {
  const errors: string[] = [];

  if (node.events == null) {
    return errors;
  }

  if (!isRecord(node.events)) {
    errors.push(`${path}: "events" must be an object`);
    return errors;
  }

  for (const [eventName, actions] of Object.entries(node.events)) {
    if (!Array.isArray(actions)) {
      errors.push(`${path}: "events.${eventName}" must be an array of actions`);
    } else {
      for (let i = 0; i < actions.length; i++) {
        const action = actions[i] as Record<string, unknown>;
        if (typeof action !== "object" || action === null) {
          errors.push(
            `${path}: "events.${eventName}[${i}]" must be an action object`,
          );
        } else {
          if (typeof action.id !== "string") {
            errors.push(
              `${path}: "events.${eventName}[${i}].id" must be a string`,
            );
          }
          if (typeof action.type !== "string") {
            errors.push(
              `${path}: "events.${eventName}[${i}].type" must be a string`,
            );
          }
          if (
            typeof action.config !== "object" ||
            action.config === null ||
            Array.isArray(action.config)
          ) {
            errors.push(
              `${path}: "events.${eventName}[${i}].config" is required and must be an object`,
            );
          }
        }
      }
    }
  }

  return errors;
}

function collectIds(node: unknown): string[] {
  if (!isRecord(node)) return [];

  const ids: string[] = [];
  if (typeof node.id === "string" && node.id) ids.push(node.id);
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      ids.push(...collectIds(child));
    }
  }
  return ids;
}

function checkLegacyFields(node: unknown): string[] {
  if (!isRecord(node)) return [];

  const errors: string[] = [];
  const nodeId = typeof node.id === "string" ? node.id : "unknown";

  if ("key" in node && node.key !== undefined) {
    errors.push(`Node "${nodeId}": contains legacy field "key" (use "id")`);
  }
  if ("dot" in node && node.dot !== undefined) {
    errors.push(`Node "${nodeId}": contains legacy field "dot" (use "style")`);
  }
  if ("on" in node && node.on !== undefined) {
    errors.push(`Node "${nodeId}": contains legacy field "on" (use "events")`);
  }
  if ("condition" in node && node.condition !== undefined) {
    errors.push(
      `Node "${nodeId}": contains legacy field "condition" (use "when")`,
    );
  }
  if (isRecord(node.props) && "className" in node.props) {
    errors.push(
      `Node "${nodeId}": contains legacy "props.className" (use "style")`,
    );
  }

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      errors.push(...checkLegacyFields(child));
    }
  }

  return errors;
}

function parseSemver(version: unknown): SemverTuple | null {
  if (typeof version !== "string") {
    return null;
  }

  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) {
    return null;
  }

  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function schemaSupportsMotion(schemaVersion: string | undefined): boolean {
  const parsed = parseSemver(schemaVersion);
  const minimum = parseSemver(SDUI_MOTION_SCHEMA_VERSION);

  if (!parsed || !minimum) {
    return false;
  }

  return compareSemver(parsed, minimum) >= 0;
}

function compareSemver(left: SemverTuple, right: SemverTuple): number {
  for (let i = 0; i < 3; i++) {
    if (left[i] > right[i]) return 1;
    if (left[i] < right[i]) return -1;
  }
  return 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOneOf<const T extends readonly string[]>(
  value: unknown,
  allowed: T,
): value is T[number] {
  return (
    typeof value === "string" && (allowed as readonly string[]).includes(value)
  );
}

function isExecutableMotionSupport(level: MotionSupportLevel): boolean {
  return level === "direct" || level === "selected-subset";
}

function formatAllowed(values: readonly string[]): string {
  return values.map((value) => `"${value}"`).join(", ");
}

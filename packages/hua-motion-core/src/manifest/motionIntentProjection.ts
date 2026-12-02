import {
  motionIntentManifest,
  type MotionIntentCategory,
  type MotionIntentId,
  type MotionIntentManifestEntry,
  type MotionSupportLevel,
  type MotionTarget,
  type MotionTargetSupport,
} from "./motionIntentManifest";

export const MOTION_INTENT_PROJECTION_SCHEMA_VERSION =
  "motion-intent-projection.v1";

export const MOTION_INTENT_PROJECTION_SOURCE_PACKAGE = "@hua-labs/motion-core";

export interface MotionIntentProjectionSupport {
  readonly target: MotionTarget;
  readonly level: MotionSupportLevel;
  readonly notes?: string;
}

export type MotionIntentProjectionSupportMap = Readonly<
  Record<MotionTarget, MotionIntentProjectionSupport>
>;

export interface MotionIntentProjectionEntry {
  readonly id: MotionIntentId;
  readonly label: string;
  readonly category: MotionIntentCategory;
  readonly description: string;
  readonly targets: readonly MotionTarget[];
  readonly support: MotionIntentProjectionSupportMap;
  readonly supportsReducedMotionStrategy: boolean;
  readonly hooks: {
    readonly web: readonly string[];
    readonly native: readonly string[];
  };
  readonly profileKeys: readonly string[];
}

export interface MotionIntentProjectionCatalog {
  readonly schemaVersion: typeof MOTION_INTENT_PROJECTION_SCHEMA_VERSION;
  readonly sourcePackage: typeof MOTION_INTENT_PROJECTION_SOURCE_PACKAGE;
  readonly intents: readonly MotionIntentProjectionEntry[];
}

const freezeReadonlyArray = <T>(items: readonly T[]): readonly T[] =>
  Object.freeze([...items]);

const projectSupport = (
  support: MotionTargetSupport,
): MotionIntentProjectionSupport =>
  Object.freeze(
    support.notes
      ? { target: support.target, level: support.level, notes: support.notes }
      : { target: support.target, level: support.level },
  );

const projectEntry = (
  entry: MotionIntentManifestEntry,
): MotionIntentProjectionEntry =>
  Object.freeze({
    id: entry.id,
    label: entry.label,
    category: entry.category,
    description: entry.description,
    targets: freezeReadonlyArray(entry.targets),
    support: Object.freeze({
      web: projectSupport(entry.support.web),
      native: projectSupport(entry.support.native),
      sdui: projectSupport(entry.support.sdui),
      mcp: projectSupport(entry.support.mcp),
    }),
    supportsReducedMotionStrategy: entry.supportsReducedMotionStrategy,
    hooks: Object.freeze({
      web: freezeReadonlyArray(entry.webHooks),
      native: freezeReadonlyArray(entry.nativeHooks),
    }),
    profileKeys: freezeReadonlyArray(entry.profileKeys),
  });

export const motionIntentProjectionCatalog = Object.freeze({
  schemaVersion: MOTION_INTENT_PROJECTION_SCHEMA_VERSION,
  sourcePackage: MOTION_INTENT_PROJECTION_SOURCE_PACKAGE,
  intents: Object.freeze(motionIntentManifest.map(projectEntry)),
}) satisfies MotionIntentProjectionCatalog;

export function getMotionIntentProjectionCatalog(): MotionIntentProjectionCatalog {
  return motionIntentProjectionCatalog;
}

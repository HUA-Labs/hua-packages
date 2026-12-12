export {
  getMotionIntentManifest,
  getNativeMotionParityTable,
  motionIntentManifest,
  nativeMotionParityTable,
} from "./motionIntentManifest";
export {
  getMotionIntentProjectionCatalog,
  MOTION_INTENT_PROJECTION_SCHEMA_VERSION,
  MOTION_INTENT_PROJECTION_SOURCE_PACKAGE,
  motionIntentProjectionCatalog,
} from "./motionIntentProjection";

export type {
  MotionIntentCategory,
  MotionIntentId,
  MotionIntentManifestEntry,
  MotionSupportLevel,
  MotionTarget,
  MotionTargetSupport,
  NativeMotionParityRow,
} from "./motionIntentManifest";
export type {
  MotionIntentProjectionCatalog,
  MotionIntentProjectionEntry,
  MotionIntentProjectionSupport,
  MotionIntentProjectionSupportMap,
} from "./motionIntentProjection";

export {
  parseSDUIWebMotionEffect,
  SDUI_WEB_MOTION_VERSION,
  sduiWebMotionCatalog,
  type SDUIWebMotionEffect,
} from "./sduiWebMotion";

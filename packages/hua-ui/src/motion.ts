/**
 * Motion Entrypoint
 *
 * Bridge alias for the root micro-motion, motion config, and motion-adjacent
 * hook exports. Advanced visual motion components remain under
 * `@hua-labs/ui/advanced/motion`.
 *
 * @example
 * import { useMicroMotion, EASING_FUNCTIONS } from "@hua-labs/ui/motion";
 */

export { useMicroMotion, getMicroMotionClasses } from "./lib/motion";
export type {
  MicroMotionConfig,
  MicroMotionPreset,
  MicroMotionState,
} from "./lib/motion";
export {
  EASING_FUNCTIONS,
  DURATIONS,
  COMPONENT_MOTION_DEFAULTS,
  CSS_MOTION_VARS,
} from "./lib/motion";

export {
  MotionConfigProvider,
  useMotionConfig,
  useComponentMotion,
} from "./context/MotionConfigContext";
export type {
  ComponentMotionConfig,
  MotionConfigContextValue,
} from "./context/MotionConfigContext";

export {
  useInView,
  useScrollProgress,
  useMouse,
  useReducedMotion,
  useWindowSize,
  useAnimatedEntrance,
  useBreakpoint,
  useDotEnv,
  useDotMap,
  useWebStyleRef,
  mergeStyles,
  resolveDot,
} from "./hooks";
export type {
  UseInViewOptions,
  UseInViewReturn,
  UseScrollProgressOptions,
  UseScrollProgressReturn,
  UseMouseOptions,
  UseMouseReturn,
  UseWindowSizeOptions,
  UseWindowSizeReturn,
  UseAnimatedEntranceOptions,
  UseAnimatedEntranceReturn,
  DotStyleMap,
  StyleObject,
} from "./hooks";

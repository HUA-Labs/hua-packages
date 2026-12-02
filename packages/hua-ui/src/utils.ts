/**
 * Utility Entrypoint
 *
 * Bridge alias for utility exports that already exist on the root
 * `@hua-labs/ui` surface. This entrypoint intentionally mirrors the root
 * utility/style/common-type subset instead of expanding the public API.
 *
 * @example
 * import { cn, merge, Slot } from "@hua-labs/ui/utils";
 */

export { merge, mergeIf, mergeMap, cn, formatRelativeTime } from "./lib/utils";
export { Slot, composeRefs, mergeProps } from "./lib/Slot";
export type { SlotProps } from "./lib/Slot";

export {
  createColorStyles,
  useColorStyles,
  createVariantStyles,
  createSizeStyles,
  createRoundedStyles,
  createShadowStyles,
  createHoverStyles,
  HUA_SPRING_EASING,
  withDarkMode,
  createGradient,
  withOpacity,
  isTextWhite,
  isGradientVariant,
  responsive,
  conditionalClass,
} from "./lib/styles";
export type {
  ColorStyleConfig,
  ColorStyles,
  SizeStyles,
  Rounded,
  Shadow,
  HoverEffect,
} from "./lib/styles";

export type {
  Color,
  Size,
  BaseVariant,
  ExtendedVariant,
} from "./lib/types/common";

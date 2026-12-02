/**
 * SDUI V1 validation prewired to @hua-labs/motion-core metadata.
 *
 * This subpath is opt-in so the base `sdui/validation` entry stays usable
 * without requiring the optional motion-core peer.
 */

import { getMotionIntentProjectionCatalog } from "@hua-labs/motion-core/manifest";

import {
  validateSDUIPageSchemaV1,
  type SDUIValidationOptions,
} from "./validation";

export type SDUIMotionCoreValidationOptions = Omit<
  SDUIValidationOptions,
  "motionProjectionCatalog"
>;

/**
 * Validate a V1 page schema using the package-owned motion-core projection
 * catalog. This resolves motion intent metadata only; it does not execute
 * renderer, hook, or animation runtime code.
 */
export function validateSDUIPageSchemaV1WithMotionCore(
  schema: Record<string, unknown>,
  options: SDUIMotionCoreValidationOptions = {},
): string[] {
  return validateSDUIPageSchemaV1(schema, {
    ...options,
    motionProjectionCatalog: getMotionIntentProjectionCatalog(),
  });
}

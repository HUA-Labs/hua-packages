/**
 * Curated Lucide icon provider entry.
 *
 * Importing `@hua-labs/ui/lucide` registers one resolver backed exclusively by
 * component names verified by the executable icon catalog.
 */

import type { ComponentType } from "react";

import { lucideIcons } from "./lib/lucide-icons.generated";
import { registerLucideResolver } from "./lib/icon-providers";

export type LucideIconComponent = ComponentType<Record<string, unknown>>;

export const LUCIDE_ICON_NAMES = Object.freeze(Object.keys(lucideIcons));

export function getLucideIconSync(name: string): LucideIconComponent | null {
  if (!Object.prototype.hasOwnProperty.call(lucideIcons, name)) return null;
  return lucideIcons[name as keyof typeof lucideIcons] as LucideIconComponent;
}

registerLucideResolver(getLucideIconSync);

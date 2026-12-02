/**
 * Curated Lucide icon provider entry.
 *
 * Importing `@hua-labs/ui/lucide` registers one resolver backed exclusively by
 * component names verified by the executable icon catalog.
 */

import type { ComponentType } from "react";
import * as LucideIcons from "lucide-react";

import { ICON_CATALOG } from "./lib/icon-catalog";
import { registerLucideResolver } from "./lib/icon-providers";

export type LucideIconComponent = ComponentType<Record<string, unknown>>;

const approvedNames = [
  ...new Set(
    ICON_CATALOG.flatMap((record) =>
      record.providers.lucide.component === null
        ? []
        : [record.providers.lucide.component],
    ),
  ),
].sort();

export const LUCIDE_ICON_NAMES = Object.freeze(approvedNames);
const LUCIDE_ICON_NAME_SET = new Set<string>(LUCIDE_ICON_NAMES);

export function getLucideIconSync(name: string): LucideIconComponent | null {
  if (!LUCIDE_ICON_NAME_SET.has(name)) return null;
  const candidate = LucideIcons[name as keyof typeof LucideIcons];
  return (candidate as LucideIconComponent | undefined) ?? null;
}

registerLucideResolver(getLucideIconSync);

import type { DotTarget, DotUserConfig } from "@hua-labs/dot";
import { parseDotProjectConfig } from "@hua-labs/dot/authoring";

export interface DotLspSettings {
  target?: DotTarget;
  projectConfig?: DotUserConfig;
}

export const DOT_TARGETS = ["web", "native", "flutter"] as const;

export function parseDotTarget(value: unknown): DotTarget | undefined {
  if (typeof value !== "string") return undefined;
  return DOT_TARGETS.includes(value as DotTarget)
    ? (value as DotTarget)
    : undefined;
}

export function readDotLspSettings(input: unknown): DotLspSettings {
  if (!input || typeof input !== "object") return {};

  const record = input as Record<string, unknown>;
  const nested =
    record.dot && typeof record.dot === "object"
      ? (record.dot as Record<string, unknown>)
      : undefined;
  const settings: DotLspSettings = {};
  const target =
    parseDotTarget(record.target) ?? parseDotTarget(nested?.target);
  if (target) settings.target = target;
  const projectConfig = record.projectConfig ?? nested?.projectConfig;
  if (projectConfig !== undefined) {
    try {
      settings.projectConfig = parseDotProjectConfig(projectConfig);
    } catch {
      // Invalid editor data leaves core defaults available.
    }
  }
  return settings;
}

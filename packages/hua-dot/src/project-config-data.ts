import { resolveConfig } from "./config";
import type { DotUserConfig } from "./types";

const themeKeys = new Set(Object.keys(resolveConfig().tokens));
const forbidden = new Set(["__proto__", "constructor", "prototype"]);
const isString = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return (
    (prototype === Object.prototype || prototype === null) &&
    Object.keys(value).every((key) => !forbidden.has(key))
  );
}

function isMap(value: unknown, check: (item: unknown) => boolean): boolean {
  return isRecord(value) && Object.values(value).every(check);
}

function isTheme(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return Object.entries(value).every(([key, entry]) => {
    switch (key) {
      case "semanticPrefix":
        return isString(entry);
      case "semanticColors":
        return Array.isArray(entry)
          ? entry.every(isString)
          : isMap(entry, isString);
      case "colors":
        return isMap(
          entry,
          (color) => isString(color) || isMap(color, isString),
        );
      case "fontWeight":
      case "zIndex":
        return isMap(entry, (token) => isString(token) || isNumber(token));
      default:
        return themeKeys.has(key) && isMap(entry, isString);
    }
  });
}

/** Parse the data passed across editor and MCP boundaries. No executable settings. */
export function parseDotProjectConfig(value: unknown): DotUserConfig {
  if (!isRecord(value))
    throw new TypeError("Expected a Dot project configuration object");
  for (const [key, entry] of Object.entries(value)) {
    const valid = (() => {
      switch (key) {
        case "theme":
          return isTheme(entry);
        case "runtime":
          return entry === "web" || entry === "native" || entry === "flutter";
        case "breakpoints":
          return Array.isArray(entry) && entry.every(isString);
        case "breakpointWidths":
          return isMap(entry, isString);
        case "cache":
        case "strictMode":
        case "warnUnknown":
          return typeof entry === "boolean";
        case "cacheSize":
        case "remBase":
          return isNumber(entry) && entry > 0;
        default:
          return false;
      }
    })();
    if (!valid)
      throw new TypeError(`Invalid Dot project configuration field: ${key}`);
  }
  return value as DotUserConfig;
}

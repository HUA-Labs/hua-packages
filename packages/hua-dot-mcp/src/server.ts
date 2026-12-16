import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  createDot,
  dot,
  dotExplain,
  type DotInstance,
} from "@hua-labs/dot";
import {
  createDotAuthoring,
  parseDotProjectConfig,
} from "@hua-labs/dot/authoring";
import {
  buildDotCapabilitiesResponse,
  DOT_CAPABILITY_CATEGORIES,
  DOT_CAPABILITY_LEVELS,
} from "./capabilities";
import {
  DOT_FLUTTER_WIRE_BREAKPOINTS,
  runDotFlutterWireTool,
} from "./flutter-wire";
import { DOT_MCP_SERVER_INFO } from "./server-info";

import { registerTools } from "./protocol";
import { createDotTools, DOT_COVERAGE, projectConfigSchema } from "./contract";

type DotTarget = "web" | "native" | "flutter";
type DotBreakpoint = string;
type DotEngine = Pick<DotInstance<DotTarget>, "dot" | "dotExplain">;
const GRADIENT_DIRECTION_VALUES = new Set([
  "r",
  "l",
  "t",
  "b",
  "tr",
  "tl",
  "br",
  "bl",
]);

function isGradientToken(token: string): boolean {
  return (
    token.startsWith("bg-gradient-to-") ||
    token.startsWith("from-") ||
    token.startsWith("via-") ||
    token.startsWith("to-")
  );
}

function isGradientPositionToken(token: string): boolean {
  const value = token.slice(token.indexOf("-") + 1);
  if (value.endsWith("%")) return true;
  return value.startsWith("[") && value.endsWith("%]");
}

function hasDifferentBackgroundImage(
  dot: DotEngine["dot"],
  input: string,
  baseline: string,
): boolean {
  const result = dot(input, { target: "web" });
  const baselineResult = dot(baseline, { target: "web" });
  return result.backgroundImage !== baselineResult.backgroundImage;
}

function isRecognizedGradientToken(
  dot: DotEngine["dot"],
  token: string,
): boolean {
  if (token.startsWith("bg-gradient-to-")) {
    return GRADIENT_DIRECTION_VALUES.has(token.slice("bg-gradient-to-".length));
  }

  if (token.startsWith("from-")) {
    return isGradientPositionToken(token)
      ? hasDifferentBackgroundImage(
          dot,
          `bg-gradient-to-r from-red-500 ${token} to-blue-500`,
          "bg-gradient-to-r from-red-500 to-blue-500",
        )
      : hasDifferentBackgroundImage(
          dot,
          `bg-gradient-to-r ${token} to-blue-500`,
          "bg-gradient-to-r to-blue-500",
        );
  }

  if (token.startsWith("via-")) {
    return isGradientPositionToken(token)
      ? hasDifferentBackgroundImage(
          dot,
          `bg-gradient-to-r from-red-500 via-yellow-500 ${token} to-blue-500`,
          "bg-gradient-to-r from-red-500 via-yellow-500 to-blue-500",
        )
      : hasDifferentBackgroundImage(
          dot,
          `bg-gradient-to-r from-red-500 ${token} to-blue-500`,
          "bg-gradient-to-r from-red-500 to-blue-500",
        );
  }

  if (token.startsWith("to-")) {
    return isGradientPositionToken(token)
      ? hasDifferentBackgroundImage(
          dot,
          `bg-gradient-to-r from-red-500 to-blue-500 ${token}`,
          "bg-gradient-to-r from-red-500 to-blue-500",
        )
      : hasDifferentBackgroundImage(
          dot,
          `bg-gradient-to-r from-red-500 ${token}`,
          "bg-gradient-to-r from-red-500",
        );
  }

  return false;
}

function hasAggregateGradientEvidence(
  engine: DotEngine,
  input: string,
  options: {
    target?: DotTarget;
    dark?: boolean;
    breakpoint?: DotBreakpoint;
  },
): boolean {
  const styles = engine.dot(input, options);
  const decoration = (styles as Record<string, unknown>).decoration;
  const hasGradientDecoration =
    decoration && typeof decoration === "object" && "gradient" in decoration;
  if (
    "backgroundImage" in styles ||
    hasGradientDecoration ||
    (
      (styles as Record<string, unknown>)._dropped as string[] | undefined
    )?.includes("backgroundImage")
  ) {
    return true;
  }

  const explain = engine.dotExplain(input, options);
  return Boolean(
    explain.report._dropped?.includes("backgroundImage") ||
    explain.report._approximated?.includes("backgroundImage") ||
    explain.report._capabilities?.backgroundImage,
  );
}

// Token completion data organized by category
const defaultAuthoring = createDotAuthoring();

export function createDotMcpServer() {
  const server = new McpServer(DOT_MCP_SERVER_INFO);
  server.tool(
    "dot_resolve",
    "Resolve selected-context style data for web, native or Flutter. State maps require the package dotMap API; selectors/media use dot_css. No events, CSS installation or target rendering. See dot_discover for the engine contract.",
    {
      input: z
        .string()
        .describe(
          "Space-separated dot utility string (e.g. 'p-4 flex items-center bg-blue-500')",
        ),
      target: z
        .enum(["web", "native", "flutter"])
        .optional()
        .describe("Target platform (default: web)"),
      dark: z.boolean().optional().describe("Apply dark mode styles"),
      breakpoint: z
        .string()
        .min(1)
        .max(64)
        .optional()
        .describe("Active breakpoint in the project configuration"),
      projectConfig: projectConfigSchema,
    },
    async (args) => {
      try {
        const resolve = args.projectConfig
          ? createDot(parseDotProjectConfig(args.projectConfig)).dot
          : dot;
        const result = resolve(args.input, {
          target: args.target as "web" | "native" | "flutter" | undefined,
          dark: args.dark,
          breakpoint: args.breakpoint,
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text",
              text: `Error: ${err instanceof Error ? err.message : String(err)}`,
            },
          ],
          isError: true,
        };
      }
    },
  );

  server.tool(
    "dot_explain",
    `Missing or changed styles on a target? Pass the exact input and target, for example { input: "grid grid-cols-3 p-4", target: "native" }. Read styles, report._dropped and report._approximated in the JSON text. For a Native row, replace grid with flex flex-row p-4 and check again. The Web report is empty. Zero exclusions do not establish rendering or token recognition.`,
    {
      input: z
        .string()
        .describe(
          "Space-separated dot utility string (e.g. 'p-4 blur-md grid grid-cols-3')",
        ),
      target: z
        .enum(["web", "native", "flutter"])
        .optional()
        .describe("Target platform (default: web)"),
      dark: z.boolean().optional().describe("Apply dark mode styles"),
      breakpoint: z
        .string()
        .min(1)
        .max(64)
        .optional()
        .describe("Active breakpoint in the project configuration"),
      projectConfig: projectConfigSchema,
    },
    async (args) => {
      try {
        const explain = args.projectConfig
          ? createDot(parseDotProjectConfig(args.projectConfig)).dotExplain
          : dotExplain;
        const result = explain(args.input, {
          target: args.target as "web" | "native" | "flutter" | undefined,
          dark: args.dark,
          breakpoint: args.breakpoint,
        });

        const output: Record<string, unknown> = {
          styles: result.styles,
          report: result.report,
        };

        const droppedCount = result.report._dropped?.length ?? 0;
        const approximatedCount = result.report._approximated?.length ?? 0;
        if (droppedCount > 0 || approximatedCount > 0) {
          output.summary = `${droppedCount} properties dropped, ${approximatedCount} approximated`;
        } else {
          output.summary =
            "No target exclusions reported for resolved properties";
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(output, null, 2),
            },
          ],
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text",
              text: `Error: ${err instanceof Error ? err.message : String(err)}`,
            },
          ],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "dot_flutter_wire",
    {
      description:
        "Produce the canonical versioned Flutter recipe wire bytes. This returns recipe data only; it does not prove a Dart runtime, widget, renderer, or device parity.",
      inputSchema: z
        .object({
          input: z
            .string()
            .describe(
              "Space-separated dot utility string for the fixed Flutter recipe target",
            ),
          dark: z.boolean().optional().describe("Apply dark mode styles"),
          breakpoint: z
            .enum(DOT_FLUTTER_WIRE_BREAKPOINTS)
            .optional()
            .describe("Active breakpoint for responsive styles"),
        })
        .strict(),
    },
    async (args) => runDotFlutterWireTool(args),
  );

  server.tool(
    "dot_complete",
    "Suggest utility tokens from Dot core using the supplied project configuration. Use dot_capabilities for platform support.",
    {
      partial: z.string().describe("Partial utility or responsive token"),
      limit: z.number().optional().describe("Maximum suggestions (default 20)"),
      projectConfig: projectConfigSchema,
    },
    async (args) => {
      const partial = args.partial.trim().toLowerCase();
      const limit = Math.max(0, Math.min(500, args.limit ?? 20));
      const authoring = args.projectConfig
        ? createDotAuthoring(parseDotProjectConfig(args.projectConfig))
        : defaultAuthoring;
      const entries = authoring.getBaseCompletions();
      const candidates = partial.includes(":")
        ? authoring.getCompletionsForPrefix(partial)
        : entries;
      const selected = partial
        ? [
            ...candidates.filter((entry) => entry.label.startsWith(partial)),
            ...candidates.filter(
              (entry) =>
                !entry.label.startsWith(partial) &&
                entry.label.includes(partial),
            ),
          ]
        : [
            ...new Map(
              entries.map((entry) => [entry.category, entry]),
            ).values(),
          ];
      const suggestions = selected.slice(0, limit).map((entry) => ({
        token: entry.label,
        category: entry.category,
        ...(args.projectConfig ? { detail: entry.detail } : {}),
      }));
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { partial, count: suggestions.length, suggestions },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.tool(
    "dot_capabilities",
    "Query the package-owned family-level AX catalog without resolving styles or executing adapters. A support level is not validation of every value/unit or target rendering.",
    {
      target: z
        .enum(["web", "native", "flutter"])
        .optional()
        .describe("Optional target platform filter"),
      category: z
        .enum(DOT_CAPABILITY_CATEGORIES)
        .optional()
        .describe("Optional capability category filter"),
      level: z
        .enum(DOT_CAPABILITY_LEVELS)
        .optional()
        .describe(
          "Optional support level filter. With target, matches that target only; without target, matches any target row.",
        ),
      family: z
        .string()
        .optional()
        .describe("Optional exact capability family id, such as 'gradient'"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Maximum number of capability rows to return (default: 20)"),
      includeProperties: z
        .boolean()
        .optional()
        .describe("Include source CSS property names for each family"),
      includeExamples: z
        .boolean()
        .optional()
        .describe("Include representative utility examples for each family"),
      includeComposition: z
        .boolean()
        .optional()
        .describe(
          "Include internal marker composition metadata for composed families such as ring and divide",
        ),
    },
    async (args) => {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(buildDotCapabilitiesResponse(args), null, 2),
          },
        ],
      };
    },
  );

  server.tool(
    "dot_validate",
    "Check token recognition with optional target adapter diagnostics. valid:true is not CSSOM, cascade, compiler or target-renderer acceptance; see dot_discover for the engine contract.",
    {
      input: z
        .string()
        .describe("Space-separated dot utility string to validate"),
      target: z
        .enum(["web", "native", "flutter"])
        .optional()
        .describe("Target platform for capability caveats"),
      dark: z.boolean().optional().describe("Apply dark mode styles"),
      breakpoint: z
        .string()
        .min(1)
        .max(64)
        .optional()
        .describe("Active breakpoint in the project configuration"),
      projectConfig: projectConfigSchema,
    },
    async (args) => {
      const engine = args.projectConfig
        ? createDot<DotTarget>(parseDotProjectConfig(args.projectConfig))
        : { dot, dotExplain };
      const input = args.input.trim();
      const errors: string[] = [];
      let resolvedCount = 0;
      let report: ReturnType<DotEngine["dotExplain"]>["report"] | undefined;

      if (!input) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { valid: true, errors: [], resolved_count: 0 },
                null,
                2,
              ),
            },
          ],
        };
      }

      try {
        const targetOptions = {
          target: args.target as DotTarget | undefined,
          dark: args.dark,
          breakpoint: args.breakpoint,
        };
        const result = engine.dot(input, targetOptions);
        resolvedCount = Object.keys(result).length;
        const hasGradientEvidence = hasAggregateGradientEvidence(
          engine,
          input,
          targetOptions,
        );

        // Also check each token individually for empty results (unrecognized tokens)
        const tokens = input.split(/\s+/).filter(Boolean);
        for (const token of tokens) {
          // Skip variant prefixes — strip them before checking
          const baseToken = token.includes(":")
            ? token.split(":").pop()!
            : token;
          const strippedToken = baseToken.startsWith("!")
            ? baseToken.slice(1)
            : baseToken;
          if (
            hasGradientEvidence &&
            isGradientToken(strippedToken) &&
            isRecognizedGradientToken(engine.dot, strippedToken)
          ) {
            continue;
          }

          try {
            const tokenResult = engine.dot(strippedToken);
            if (
              Object.keys(tokenResult).length === 0 &&
              strippedToken !== "sr-only" &&
              strippedToken !== "not-sr-only"
            ) {
              errors.push(`Unrecognized or unsupported utility: "${token}"`);
            }
          } catch {
            errors.push(`Failed to resolve: "${token}"`);
          }
        }
        if (args.target) {
          report = engine.dotExplain(input, targetOptions).report;
        }
      } catch (err) {
        errors.push(
          `Parse error: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      const output: Record<string, unknown> = {
        valid: errors.length === 0,
        errors,
        resolved_count: resolvedCount,
      };

      if (report) {
        const droppedCount = report._dropped?.length ?? 0;
        const approximatedCount = report._approximated?.length ?? 0;
        output.report = report;
        output.summary =
          errors.length > 0
            ? "Input validation failed. See errors and the target report."
            : droppedCount > 0 || approximatedCount > 0
              ? `${droppedCount} properties dropped, ${approximatedCount} approximated`
              : "No target exclusions reported for resolved properties";
      } else if (args.target && errors.length > 0) {
        output.summary = "Input validation failed. See errors.";
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(output, null, 2),
          },
        ],
      };
    },
  );

  registerTools(server, createDotTools());
  server.registerResource(
    "capabilities",
    "hua-dot://capabilities",
    {
      mimeType: "application/json",
      description:
        "Package tool coverage, engine contract links and host limits.",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify({
            schemaVersion: "hua.package-mcp.v1",
            ok: true,
            data: DOT_COVERAGE,
          }),
        },
      ],
    }),
  );
  return server;
}

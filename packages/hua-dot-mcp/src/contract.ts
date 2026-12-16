import { version as coreVersion } from "../../hua-dot/package.json";
import { version as aotVersion } from "../../hua-dot-aot/package.json";
import { version as lspVersion } from "../../hua-dot-lsp/package.json";
import { DOT_MCP_SERVER_INFO } from "./server-info";
import { z } from "zod";
import { dotCSS, dotRunInScope } from "@hua-labs/dot/class";
import { createDot } from "@hua-labs/dot";
import { parseDotProjectConfig } from "@hua-labs/dot/authoring";
import { transformSource } from "@hua-labs/dot-aot";
import { defineTool, LIMITS, safeName } from "./protocol";

export const projectConfigSchema = z
  .record(z.string(), z.unknown())
  .superRefine((value, ctx) => {
    try {
      parseDotProjectConfig(value);
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  })
  .optional()
  .describe(
    "Dot project configuration data, for example the selected mode from BIT export",
  );

export const DOT_COVERAGE = {
  adapter: {
    name: "@hua-labs/dot-mcp",
    version: DOT_MCP_SERVER_INFO.version,
    transport: "stdio",
  },
  tools: ["dot_discover", "dot_css", "dot_aot_transform"],
  webAuthoring: {
    component:
      "Use a component's declared dot prop for stable utilities. Ask ui_discover with target web for the selected HUA UI provider and stylesheet.",
    dom: {
      tool: "dot_css",
      input: { input: "p-4 md:p-8 hover:bg-gray-100" },
      apply:
        "Use the returned className on React DOM (class in HTML) and load the returned css in the host stylesheet.",
    },
    preserve:
      "Retain CSS module and external class names, supported classDot compatibility, and explicit dynamic style. Verify browser precedence in the consuming app.",
  },
  limitations: [
    "No editor, native or Flutter host execution; generated code is returned without execution.",
    "Engine contract: see AI_GUIDE.md in the installed @hua-labs/dot package or https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-dot/AI_GUIDE.md — route selection and current core limits are owned by Dot, not a second MCP token schema.",
    "Resolve/explain/validate return selected-context data and diagnostics. Family support, valid:true and zero dropped counts do not certify every value/unit, CSSOM/cascade or renderer/compiler behavior.",
    "Optional projectConfig data creates an isolated Dot engine; class naming, priority and stylesheet order follow the Dot class contract.",
  ],
  packages: [
    {
      name: "@hua-labs/dot",
      version: coreVersion,
      coverage: "callable",
      tools: [
        "dot_resolve",
        "dot_explain",
        "dot_flutter_wire",
        "dot_complete",
        "dot_capabilities",
        "dot_validate",
        "dot_css",
      ],
    },
    {
      name: "@hua-labs/dot-aot",
      version: aotVersion,
      coverage: "callable",
      tools: ["dot_aot_transform"],
    },
    {
      name: "@hua-labs/dot-lsp",
      version: lspVersion,
      coverage: "host-dependent",
      tools: [],
      reason:
        "Editor LSP host required; dot_complete uses the same core authoring data.",
    },
    {
      name: "dot-vscode",
      version: "0.1.0",
      coverage: "host-dependent",
      tools: [],
      reason: "VS Code host/VSIX execution is outside this adapter.",
    },
  ],
  limits: LIMITS,
  legacy:
    "The six existing Dot tool names and success payloads remain unchanged. New tool replies use hua.package-mcp.v1.",
  effects:
    "In-memory only; no source evaluation, files, processes, network or editor execution.",
};
export function createDotTools() {
  return [
    defineTool(
      "dot_discover",
      "Unsure how to get hover or responsive CSS for a DOM element? Call with {}. Use data.webAuthoring.dom to choose dot_css and apply its className and stylesheet. Lists installed versions, tools and host limits. To diagnose a specific utility string, use dot_explain.",
      z.object({}).strict(),
      () => DOT_COVERAGE,
    ),
    defineTool(
      "dot_css",
      "Generate CSS through @hua-labs/dot/class using the supplied project configuration. Naming and stylesheet precedence follow the engine contract. Does not mount a browser.",
      z
        .object({
          input: z.string().max(8192),
          naming: z.enum(["hash", "atomic"]).optional(),
          darkMode: z.enum(["class", "media"]).optional(),
          projectConfig: projectConfigSchema,
        })
        .strict(),
      (input) => {
        const engine = input.projectConfig
          ? createDot(parseDotProjectConfig(input.projectConfig))
          : { dotRunInScope, dotCSS };
        return {
          ...engine.dotRunInScope(() =>
            engine.dotCSS(input.input, {
              naming: input.naming,
              darkMode: input.darkMode,
            }),
          ).result,
        };
      },
    ),
    defineTool(
      "dot_aot_transform",
      "Transform bounded JS/TS/JSX source using dot-aot. Does not evaluate code or read/write files; dynamic or unparseable code can remain unchanged.",
      z
        .object({
          source: z
            .string()
            .max(32768)
            .refine((value) => Buffer.byteLength(value, "utf8") <= 65536),
          target: z.enum(["web", "native", "flutter"]).optional(),
          projectConfig: projectConfigSchema,
          functionNames: z
            .array(safeName.regex(/^[A-Za-z_$][\w$]*$/u).max(80))
            .min(1)
            .max(16)
            .optional(),
        })
        .strict(),
      (input) => {
        const result = transformSource(input.source, {
          target: input.target,
          functionNames: input.functionNames,
          projectConfig:
            input.projectConfig && parseDotProjectConfig(input.projectConfig),
        });
        return {
          code: result?.code ?? input.source,
          extractions: result?.extractions ?? 0,
          changed: result !== null,
        };
      },
    ),
  ];
}

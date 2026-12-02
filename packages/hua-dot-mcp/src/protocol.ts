import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ErrorCode,
  McpError,
  type CallToolResult,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

export const LIMITS = Object.freeze({
  inputBytes: 262144,
  outputBytes: 524288,
  depth: 16,
  nodes: 10000,
});
export const READ_ONLY = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
});
const forbidden = new Set(["__proto__", "prototype", "constructor"]);
export const safeName = z
  .string()
  .min(1)
  .max(160)
  .refine(
    (value) => !value.split(/[.:]/u).some((part) => forbidden.has(part)),
    "Unsafe name",
  );

/** Validate before Zod/package traversal. The stdio JSON parser's frame limit is separate. */
export function assertBoundedInput(input: unknown): void {
  let nodes = 0;
  const visit = (value: unknown, depth: number): void => {
    if (++nodes > LIMITS.nodes || depth > LIMITS.depth)
      throw new Error("INVALID_INPUT");
    if (typeof value === "string") {
      if (value.length > 65536) throw new Error("INVALID_INPUT");
    } else if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new Error("INVALID_INPUT");
    } else if (value !== null && typeof value === "object") {
      if (Array.isArray(value)) {
        if (value.length > 100) throw new Error("INVALID_INPUT");
        for (const item of value) visit(item, depth + 1);
      } else {
        const proto = Object.getPrototypeOf(value);
        if (proto !== Object.prototype && proto !== null)
          throw new Error("INVALID_INPUT");
        const descriptors = Object.getOwnPropertyDescriptors(value);
        if (Object.keys(descriptors).length > 256)
          throw new Error("INVALID_INPUT");
        for (const [key, descriptor] of Object.entries(descriptors)) {
          if (
            key.length > 160 ||
            forbidden.has(key) ||
            !("value" in descriptor)
          )
            throw new Error("INVALID_INPUT");
          visit(descriptor.value, depth + 1);
        }
      }
    } else if (value !== null && typeof value !== "boolean") {
      throw new Error("INVALID_INPUT");
    }
  };
  visit(input, 0);
  if (Buffer.byteLength(JSON.stringify(input), "utf8") > LIMITS.inputBytes)
    throw new Error("INVALID_INPUT");
}

function reply(envelope: Record<string, unknown>): CallToolResult {
  const text = JSON.stringify(envelope, (_key, value: unknown) => {
    if (typeof value === "number" && !Number.isFinite(value))
      throw new Error("Non-finite result");
    return value;
  });
  return {
    content: [{ type: "text", text }],
    // JSON normalization keeps -0 and omitted optional fields identical on both transports.
    structuredContent: JSON.parse(text) as Record<string, unknown>,
    ...(envelope.ok === false ? { isError: true } : {}),
  };
}
export function failure(
  code:
    | "INVALID_INPUT"
    | "OPERATION_FAILED"
    | "RESULT_TOO_LARGE"
    | "UNSUPPORTED_CAPABILITY",
): CallToolResult {
  const messages = {
    INVALID_INPUT: "Input does not match the bounded tool schema.",
    OPERATION_FAILED: "The package could not complete this operation.",
    RESULT_TOO_LARGE: "The result exceeds the adapter output limit.",
    UNSUPPORTED_CAPABILITY: "Unknown tool.",
  };
  return reply({
    schemaVersion: "hua.package-mcp.v1",
    ok: false,
    error: { code, message: messages[code] },
  });
}
export function success(data: Record<string, unknown>): CallToolResult {
  const result = reply({ schemaVersion: "hua.package-mcp.v1", ok: true, data });
  return Buffer.byteLength(
    (result.content[0] as { text: string }).text,
    "utf8",
  ) > LIMITS.outputBytes
    ? failure("RESULT_TOO_LARGE")
    : result;
}
export const envelopeSchema = z
  .object({
    schemaVersion: z.literal("hua.package-mcp.v1"),
    ok: z.boolean(),
    data: z.record(z.string(), z.unknown()).optional(),
    error: z
      .object({ code: z.string().max(64), message: z.string().max(512) })
      .strict()
      .optional(),
  })
  .strict()
  .refine((value) =>
    value.ok
      ? value.data !== undefined && value.error === undefined
      : value.error !== undefined && value.data === undefined,
  );
export interface ToolEntry {
  definition: Tool;
  schema: z.ZodObject;
  call(input: unknown): Promise<CallToolResult>;
}
export function defineTool<S extends z.ZodObject>(
  name: string,
  description: string,
  schema: S,
  run: (
    input: z.output<S>,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>,
): ToolEntry {
  return {
    schema,
    definition: {
      name,
      description,
      inputSchema: z.toJSONSchema(schema) as Tool["inputSchema"],
      outputSchema: z.toJSONSchema(envelopeSchema) as Tool["outputSchema"],
      annotations: READ_ONLY,
    },
    async call(input) {
      let parsed: z.output<S>;
      try {
        assertBoundedInput(input);
        parsed = schema.parse(input);
      } catch {
        return failure("INVALID_INPUT");
      }
      try {
        return success(await run(parsed));
      } catch {
        return failure("OPERATION_FAILED");
      }
    },
  };
}
export function createToolServer(
  info: { name: string; version: string },
  entries: ToolEntry[],
  coverage: unknown,
): Server {
  const server = new Server(info, {
    capabilities: { tools: {}, resources: {} },
  });
  const byName = new Map(
    entries.map((entry) => [entry.definition.name, entry]),
  );
  const uri = `hua-${info.name.replace(/^hua-/u, "").replace(/-mcp$/u, "")}://capabilities`;
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: entries.map((entry) => entry.definition),
  }));
  server.setRequestHandler(
    CallToolRequestSchema,
    async (request) =>
      byName.get(request.params.name)?.call(request.params.arguments ?? {}) ??
      failure("UNSUPPORTED_CAPABILITY"),
  );
  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
      {
        name: "capabilities",
        uri,
        mimeType: "application/json",
        description:
          "Package-backed tools, limits and host-dependent exclusions.",
      },
    ],
  }));
  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    if (request.params.uri !== uri)
      throw new McpError(ErrorCode.InvalidParams, "Unknown resource.");
    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify({
            schemaVersion: "hua.package-mcp.v1",
            ok: true,
            data: coverage,
          }),
        },
      ],
    };
  });
  return server;
}

/** Register the same bounded new-tool contract alongside existing SDK tools. */
export function registerTools(
  server: import("@modelcontextprotocol/sdk/server/mcp.js").McpServer,
  entries: ToolEntry[],
): void {
  for (const entry of entries)
    server.registerTool(
      entry.definition.name,
      {
        description: entry.definition.description,
        inputSchema: entry.schema,
        outputSchema: envelopeSchema,
        annotations: READ_ONLY,
      },
      async (input) => entry.call(input),
    );
}

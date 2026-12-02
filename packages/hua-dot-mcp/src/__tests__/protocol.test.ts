import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import mcpManifest from "../../package.json";
import coreManifest from "../../../hua-dot/package.json";
import aotManifest from "../../../hua-dot-aot/package.json";
import lspManifest from "../../../hua-dot-lsp/package.json";
import { createDotMcpServer } from "../server";
const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const close of cleanup.splice(0)) await close();
});
async function connect() {
  const server = createDotMcpServer();
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "hua-package-test", version: "1.0.0" });
  cleanup.push(async () => {
    await client.close();
    await server.close();
  });
  await server.connect(st);
  await client.connect(ct);
  return client;
}
function toolText(result: { [key: string]: unknown }) {
  const content = result.content as Array<{ text: string }>;
  return JSON.parse(content[0].text);
}

function envelope(result: unknown): any {
  const value = result as {
    content: Array<{ text: string }>;
    structuredContent: unknown;
  };
  expect(value.content).toHaveLength(1);
  const parsed = JSON.parse(value.content[0].text);
  expect(parsed).toEqual(value.structuredContent);
  expect(parsed.schemaVersion).toBe("hua.package-mcp.v1");
  if (parsed.ok) expect(parsed.error).toBeUndefined();
  else expect(parsed.data).toBeUndefined();
  return parsed;
}

describe("Dot real SDK protocol", () => {
  it("shares one project configuration across completion, runtime CSS and AOT", async () => {
    const client = await connect();
    const projectConfig = {
      theme: { spacing: { "4": "40px" }, colors: { brand: "#9eff00" } },
      breakpoints: ["tablet"],
      breakpointWidths: { tablet: "840px" },
    };
    const result = await client.callTool({
      name: "dot_complete",
      arguments: { partial: "tablet:p-4", projectConfig },
    });
    const completed = JSON.parse(
      (result.content as Array<{ text: string }>)[0].text,
    );
    expect(completed.suggestions).toContainEqual({
      category: "spacing",
      token: "tablet:p-4",
      detail: "[tablet] padding: 40px",
    });
    const resolved = await client.callTool({
      name: "dot_resolve",
      arguments: { input: "p-4", projectConfig },
    });
    expect(
      JSON.parse((resolved.content as Array<{ text: string }>)[0].text),
    ).toEqual({ padding: "40px" });
    const validated = await client.callTool({
      name: "dot_validate",
      arguments: {
        input: "bg-gradient-to-r from-brand to-blue-500",
        projectConfig,
      },
    });
    expect(
      JSON.parse((validated.content as Array<{ text: string }>)[0].text),
    ).toMatchObject({ valid: true, errors: [] });
    const css = envelope(
      await client.callTool({
        name: "dot_css",
        arguments: { input: "p-4 tablet:p-4", projectConfig },
      }),
    ).data.css;
    expect(css).toContain("padding: 40px");
    expect(css).toContain("min-width: 840px");
    const compiled = envelope(
      await client.callTool({
        name: "dot_aot_transform",
        arguments: {
          source:
            'import { dot } from "@hua-labs/dot"; const style = dot("p-4");',
          projectConfig,
        },
      }),
    ).data;
    expect(compiled.code).toContain('padding: "40px"');
    const defaults = await client.callTool({
      name: "dot_resolve",
      arguments: { input: "p-4" },
    });
    expect(
      JSON.parse((defaults.content as Array<{ text: string }>)[0].text),
    ).toEqual({ padding: "16px" });
  });

  it("matches configured size and transition suggestions to resolved values", async () => {
    const client = await connect();
    const projectConfig = {
      theme: { duration: { 300: "900ms" } },
      breakpoints: ["md", "tablet"],
      breakpointWidths: { md: "900px", tablet: "840px" },
    };

    for (const [input, style] of [
      ["max-w-screen-md", { maxWidth: "768px" }],
      ["duration-300", { transitionDuration: "900ms" }],
      ["delay-300", { transitionDelay: "900ms" }],
    ] as const) {
      const completion = await client.callTool({
        name: "dot_complete",
        arguments: { partial: input, projectConfig },
      });
      const resolved = await client.callTool({
        name: "dot_resolve",
        arguments: { input, projectConfig },
      });
      const output = toolText(resolved);
      expect(output).toEqual(style);
      expect(toolText(completion).suggestions).toContainEqual(
        expect.objectContaining({
          token: input,
          detail: Object.entries(output)
            .map(([key, value]) => `${key}: ${value}`)
            .join("; "),
        }),
      );
    }

    const completion = await client.callTool({
      name: "dot_complete",
      arguments: { partial: "max-w-screen-tablet", projectConfig },
    });
    expect(toolText(completion).suggestions).toEqual([]);
    const resolved = await client.callTool({
      name: "dot_resolve",
      arguments: { input: "max-w-screen-tablet", projectConfig },
    });
    expect(toolText(resolved)).toEqual({});
  });

  it("offers the previous resolvable default suggestions", async () => {
    const client = await connect();
    for (const [partial, tokens] of [
      ["ring-offset-", ["ring-offset-1", "ring-offset-2", "ring-offset-4"]],
      ["container", ["container"]],
      ["flex-grow", ["flex-grow", "flex-grow-0"]],
      ["flex-shrink", ["flex-shrink", "flex-shrink-0"]],
      ["w-", ["w-1/5", "w-2/5", "w-3/5", "w-4/5"]],
    ] as const) {
      const completion = await client.callTool({
        name: "dot_complete",
        arguments: { partial, limit: 100 },
      });
      const suggestions = toolText(completion).suggestions;
      for (const input of tokens) {
        expect(suggestions).toContainEqual({
          token: input,
          category: expect.any(String),
        });
        const resolved = await client.callTool({
          name: "dot_resolve",
          arguments: { input },
        });
        expect(Object.keys(toolText(resolved)).length).toBeGreaterThan(0);
      }
    }
  });

  it("preserves legacy results and exposes new discovery/tools/resources", async () => {
    const client = await connect();
    expect(client.getServerVersion()).toEqual({
      name: "dot-mcp",
      version: mcpManifest.version,
    });
    expect((await client.listTools()).tools.map((t) => t.name)).toContain(
      "dot_aot_transform",
    );
    const result = await client.callTool({
      name: "dot_resolve",
      arguments: { input: "p-4" },
    });
    expect(
      JSON.parse((result.content as Array<{ text: string }>)[0].text),
    ).toEqual({ padding: "16px" });
    const resource = (await client.listResources()).resources[0];
    expect(
      (await client.readResource({ uri: resource.uri })).contents,
    ).toHaveLength(1);
    const coverage = envelope(
      await client.callTool({ name: "dot_discover", arguments: {} }),
    ).data;
    expect(coverage.adapter.version).toBe(client.getServerVersion()?.version);
    expect(coverage.packages).toHaveLength(4);
    for (const { name, version } of [coreManifest, aotManifest, lspManifest]) {
      expect(coverage.packages).toContainEqual(
        expect.objectContaining({ name, version }),
      );
    }
  });
  it("isolates CSS collection and repeated cache hits", async () => {
    const client = await connect();
    const first = envelope(
      await client.callTool({
        name: "dot_css",
        arguments: { input: "p-4 hover:bg-red-500" },
      }),
    ).data;
    const second = envelope(
      await client.callTool({ name: "dot_css", arguments: { input: "m-2" } }),
    ).data;
    expect(first.css).toContain(":hover");
    expect(second.css).not.toContain(":hover");
    expect(
      envelope(
        await client.callTool({
          name: "dot_css",
          arguments: { input: "p-4 hover:bg-red-500" },
        }),
      ).data,
    ).toEqual(first);
  });
  it("exposes engine-contract limits while preserving legacy payloads", async () => {
    const client = await connect();
    const tools = (await client.listTools()).tools;
    expect(tools).toHaveLength(9);
    expect(
      tools.find((tool) => tool.name === "dot_resolve")?.description,
    ).toContain("selected-context style data");
    expect(
      tools.find((tool) => tool.name === "dot_capabilities")?.description,
    ).toContain("family-level");
    expect(
      tools.find((tool) => tool.name === "dot_validate")?.description,
    ).toContain("valid:true is not CSSOM");
    const discovery = envelope(
      await client.callTool({ name: "dot_discover", arguments: {} }),
    ).data;
    expect(discovery.limitations.join("\n")).toContain(
      "https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-dot/AI_GUIDE.md",
    );
    expect(discovery.limitations.join("\n")).toContain("every value/unit");
    const resource = await client.readResource({
      uri: "hua-dot://capabilities",
    });
    const content = resource.contents[0];
    if (!("text" in content)) throw new Error("Expected a text resource");
    expect(JSON.parse(content.text).data).toEqual(discovery);

    const explained = await client.callTool({
      name: "dot_explain",
      arguments: { input: "!p-4", target: "web" },
    });
    const legacy = JSON.parse(
      (explained.content as Array<{ text: string }>)[0].text,
    );
    expect(legacy).toEqual({
      styles: { padding: "16px !important" },
      report: {},
      summary: "No target exclusions reported for resolved properties",
    });
    expect(explained.structuredContent).toBeUndefined();

    const validation = await client.callTool({
      name: "dot_validate",
      arguments: { input: "p-2 tabular-nums", target: "web" },
    });
    const validWeb = toolText(validation);
    expect(validWeb).toMatchObject({
      valid: true,
      errors: [],
      summary: "No target exclusions reported for resolved properties",
    });
    expect(validWeb.report).toEqual({});

    const typo = await client.callTool({
      name: "dot_validate",
      arguments: { input: "p-2 tabular-nums tabular-numz", target: "web" },
    });
    const invalidWeb = toolText(typo);
    expect(invalidWeb).toMatchObject({
      valid: false,
      errors: ['Unrecognized or unsupported utility: "tabular-numz"'],
      summary: "Input validation failed. See errors and the target report.",
    });
    expect(invalidWeb.report).toEqual({});

    const flutter = toolText(
      await client.callTool({
        name: "dot_explain",
        arguments: { input: "tabular-nums", target: "flutter" },
      }),
    );
    expect(flutter).toMatchObject({
      styles: { textStyle: { fontFeatures: ["tnum"] } },
      report: { _capabilities: { fontVariantNumeric: "recipe-only" } },
    });
    expect(flutter.report._dropped).toBeUndefined();
  });
  it("calls actual AOT extraction while preserving dynamic code", async () => {
    const client = await connect();
    const result = envelope(
      await client.callTool({
        name: "dot_aot_transform",
        arguments: {
          source: "import { dot } from '@hua-labs/dot'; const s = dot('p-4');",
        },
      }),
    ).data;
    expect(result.extractions).toBe(1);
    expect(result.code).toContain("padding");
    expect(result.code).not.toContain("dot('p-4')");
    const source = "import { dot } from '@hua-labs/dot'; dot(input);";
    expect(
      envelope(
        await client.callTool({
          name: "dot_aot_transform",
          arguments: { source },
        }),
      ).data,
    ).toEqual({ code: source, extractions: 0, changed: false });
  });
  it.each([
    { name: "dot_css", arguments: { input: "x".repeat(8193) } },
    { name: "dot_css", arguments: { input: "p-4", naming: "constructor" } },
    {
      name: "dot_aot_transform",
      arguments: { source: "", functionNames: ["constructor"] },
    },
    { name: "dot_aot_transform", arguments: { source: "x".repeat(32769) } },
    { name: "dot_discover", arguments: { unexpected: true } },
    { name: "dot_missing", arguments: {} },
  ])(
    "rejects invalid/oversized/prototype/unknown requests %#",
    async (request) => {
      expect((await (await connect()).callTool(request)).isError).toBe(true);
    },
  );
});

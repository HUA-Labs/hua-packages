import assert from "node:assert/strict";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const root = process.cwd();
const selected = process.env.HUA_MCP_FAMILIES?.split(",") ?? [
  "dot",
  "i18n",
  "motion",
  "ui",
];
const config = JSON.parse(
  readFileSync(join(root, "probe-config.json"), "utf8"),
);
const reports = [];
const envelope = (result) => {
  assert.equal(result.content.length, 1);
  const parsed = JSON.parse(result.content[0].text);
  assert.deepEqual(parsed, result.structuredContent);
  assert.equal(parsed.schemaVersion, "hua.package-mcp.v1");
  assert.equal(parsed.ok, result.isError !== true);
  return parsed;
};
async function connect(family, extraArgs) {
  const cli = join(
    root,
    "node_modules",
    "@hua-labs",
    `${family}-mcp`,
    "dist",
    "index.js",
  );
  const args =
    extraArgs ??
    (family === "ui"
      ? ["--installed-authority-sha256", config.uiSealDigest]
      : []);
  let stderr = "";
  const errors = [];
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cli, ...args],
    cwd: root,
    stderr: "pipe",
  });
  transport.stderr?.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  const client = new Client({
    name: "hua-clean-tarball-client",
    version: "1.0.0",
  });
  client.onerror = (error) => errors.push(String(error));
  await client.connect(transport);
  return {
    client,
    cli,
    async close() {
      await client.close();
      assert.deepEqual(errors, [], "No stdout protocol corruption");
      assert.equal(stderr, "", "No unexpected diagnostics");
    },
  };
}
for (const family of selected) {
  const session = await connect(family);
  const { client } = session;
  try {
    assert.equal(
      client.getServerVersion().name,
      family === "dot" ? "dot-mcp" : `hua-${family}-mcp`,
    );
    const tools = (await client.listTools()).tools;
    const resources = (await client.listResources()).resources;
    assert.ok(resources.length > 0);
    await client.readResource({ uri: resources[0].uri });
    if (family !== "ui") {
      const discovery = envelope(
        await client.callTool({ name: `${family}_discover`, arguments: {} }),
      ).data;
      assert.ok(
        discovery.adapter &&
          discovery.packages &&
          discovery.tools &&
          discovery.limitations,
      );
      for (const tool of tools.filter(
        (t) =>
          family !== "dot" ||
          ["dot_css", "dot_aot_transform", "dot_discover"].includes(t.name),
      )) {
        assert.ok(tool.outputSchema);
        assert.equal(tool.annotations.readOnlyHint, true);
      }
    }
    if (family === "dot") {
      const result = await client.callTool({
        name: "dot_resolve",
        arguments: { input: "p-4" },
      });
      assert.deepEqual(JSON.parse(result.content[0].text), { padding: "16px" });
      const css = envelope(
        await client.callTool({
          name: "dot_css",
          arguments: { input: "p-4 hover:bg-red-500" },
        }),
      ).data;
      assert.ok(css.css.includes(":hover"));
      const empty = envelope(
        await client.callTool({ name: "dot_css", arguments: { input: "" } }),
      ).data;
      assert.deepEqual(empty, { className: "", css: "" });
      const transformed = envelope(
        await client.callTool({
          name: "dot_aot_transform",
          arguments: {
            source:
              "import { dot } from '@hua-labs/dot'; const s = dot('p-4');",
          },
        }),
      ).data;
      assert.equal(transformed.extractions, 1);
      assert.ok(transformed.code.includes("padding"));
      assert.equal(
        (
          await client.callTool({
            name: "dot_css",
            arguments: { input: "x".repeat(8193) },
          })
        ).isError,
        true,
      );
      assert.equal(
        (
          await client.callTool({
            name: "dot_aot_transform",
            arguments: { source: "", functionNames: ["constructor"] },
          })
        ).isError,
        true,
      );
    } else if (family === "i18n") {
      assert.equal(
        envelope(
          await client.callTool({
            name: "i18n_translate",
            arguments: {
              translations: { en: { common: { title: "Hello" } } },
              key: "title",
              language: "ko",
              fallbackLanguage: "en",
            },
          }),
        ).data.text,
        "Hello",
      );
      assert.equal(
        envelope(
          await client.callTool({
            name: "i18n_format",
            arguments: {
              kind: "currency",
              value: 12.5,
              currency: "USD",
              locale: "en-US",
            },
          }),
        ).data.text,
        "$12.50",
      );
      assert.equal(
        envelope(
          await client.callTool({
            name: "i18n_format",
            arguments: {
              kind: "date",
              date: "2026-10-04T01:00:00Z",
              timeZone: "America/Los_Angeles",
              locale: "en-US",
            },
          }),
        ).data.text,
        "October 3, 2026",
      );
      assert.deepEqual(
        envelope(
          await client.callTool({
            name: "i18n_load_namespace",
            arguments: {
              language: "en",
              namespace: "common",
              source: { a: "loaded" },
              defaults: { a: "old", b: "kept" },
            },
          }),
        ).data.translations,
        { a: "loaded", b: "kept" },
      );
      const lint = envelope(
        await client.callTool({
          name: "i18n_lint",
          arguments: {
            code: "const key = 'x'; t(key);",
            rules: ["no-dynamic-key"],
          },
        }),
      ).data;
      assert.equal(lint.valid, false);
      assert.equal(lint.messages[0].ruleId, "i18n/no-dynamic-key");
      assert.equal(
        envelope(
          await client.callTool({
            name: "i18n_lint",
            arguments: { code: "x".repeat(32769) },
          }),
        ).error.code,
        "INVALID_INPUT",
      );
      assert.equal(
        envelope(
          await client.callTool({
            name: "i18n_load_namespace",
            arguments: {
              language: "en",
              namespace: "common",
              source: JSON.parse('{"__proto__":{"x":"bad"}}'),
              defaults: {},
            },
          }),
        ).error.code,
        "INVALID_INPUT",
      );
      assert.equal(
        envelope(
          await client.callTool({
            name: "i18n_format",
            arguments: {
              kind: "date",
              date: "2026-10-04T00:00:00Z",
              timeZone: "Invalid/Zone",
              locale: "en-US",
            },
          }),
        ).error.code,
        "OPERATION_FAILED",
      );
    } else if (family === "motion") {
      for (const [mode, delays] of [
        ["sequence", [0, 0.3]],
        ["stagger", [0, 0.08]],
        ["parallel", [0, 0]],
      ]) {
        const data = envelope(
          await client.callTool({
            name: "motion_create_timeline",
            arguments: { mode, items: ["a", "b"] },
          }),
        ).data;
        assert.deepEqual(
          data.steps.map((s) => s.delay),
          delays,
        );
      }
      const eased = envelope(
        await client.callTool({
          name: "motion_evaluate_easing",
          arguments: { easing: "easeIn", progress: [0, 0.5, 1] },
        }),
      ).data;
      assert.deepEqual(
        eased.samples.map((s) => s.value),
        [0, 0.25, 1],
      );
      assert.equal(
        envelope(
          await client.callTool({
            name: "motion_evaluate_easing",
            arguments: { easing: "constructor", progress: [0.5] },
          }),
        ).error.code,
        "INVALID_INPUT",
      );
      assert.equal(
        envelope(
          await client.callTool({
            name: "motion_create_timeline",
            arguments: { mode: "sequence", items: Array(101).fill("a") },
          }),
        ).error.code,
        "INVALID_INPUT",
      );
    } else {
      const expected = {
        expectedUiVersion: config.uiVersion,
        expectedCatalogDigest: config.catalogDigest,
      };
      const parse = (result) => JSON.parse(result.content[0].text);
      assert.equal(
        parse(
          await client.callTool({ name: "ui_handshake", arguments: expected }),
        ).ok,
        true,
      );
      assert.equal(
        parse(
          await client.callTool({
            name: "ui_discover",
            arguments: {
              ...expected,
              expectedDesignAuthorityDigest: config.designAuthorityDigest,
              limit: 3,
            },
          }),
        ).ok,
        true,
      );
      assert.ok(
        parse(
          await client.callTool({
            name: "ui_list_surfaces",
            arguments: { ...expected, limit: 3 },
          }),
        ).surfaces.length > 0,
      );
      assert.equal(
        parse(
          await client.callTool({
            name: "ui_resolve_icon",
            arguments: { ...expected, name: "menu" },
          }),
        ).ok,
        true,
      );
      assert.equal(
        parse(
          await client.callTool({
            name: "ui_validate_usage",
            arguments: { ...expected, imports: ["@hua-labs/ui/ax"] },
          }),
        ).valid,
        true,
      );
      assert.equal(
        parse(
          await client.callTool({
            name: "ui_handshake",
            arguments: { ...expected, expectedUiVersion: "999.0.0" },
          }),
        ).code,
        "UI_MCP_VERSION_MISMATCH",
      );
      assert.equal(
        parse(
          await client.callTool({
            name: "ui_handshake",
            arguments: { ...expected, expectedCatalogDigest: "0".repeat(64) },
          }),
        ).code,
        "UI_MCP_CATALOG_MISMATCH",
      );
      assert.equal(
        parse(
          await client.callTool({
            name: "ui_resolve_icon",
            arguments: { ...expected, name: "x".repeat(200) },
          }),
        ).ok,
        false,
      );
      assert.equal(
        parse(
          await client.callTool({
            name: "ui_validate_usage",
            arguments: {
              ...expected,
              icons: [JSON.parse('{"name":"menu","__proto__":{}}')],
            },
          }),
        ).ok,
        false,
      );
    }
    const unknown = await client.callTool({
      name: `${family}_unknown`,
      arguments: {},
    });
    assert.equal(unknown.isError, true);
    reports.push({
      family,
      node: process.version,
      server: client.getServerVersion(),
      tools: tools.map((t) => t.name),
      resources: resources.map((r) => r.uri),
      status: "passed",
    });
  } finally {
    await session.close();
  }
}
if (selected.includes("ui")) {
  const bad = await connect("ui", [
    "--installed-authority-sha256",
    "0".repeat(64),
  ]);
  try {
    assert.equal(
      JSON.parse(
        (
          await bad.client.callTool({
            name: "ui_handshake",
            arguments: {
              expectedUiVersion: config.uiVersion,
              expectedCatalogDigest: config.catalogDigest,
            },
          })
        ).content[0].text,
      ).ok,
      false,
    );
  } finally {
    await bad.close();
  }
  const missing = spawnSync(
    process.execPath,
    [join(root, "node_modules/@hua-labs/ui-mcp/dist/index.js")],
    { encoding: "utf8" },
  );
  assert.equal(missing.status, 1);
  assert.equal(missing.stdout, "");
  assert.match(missing.stderr, /UI_MCP_STARTUP_FAILED/u);
  const payload = join(root, "node_modules/@hua-labs/dot-mcp/dist/index.js");
  const preimage = readFileSync(payload);
  // Mutate only the disposable consumer, restore exact bytes even on failure.
  try {
    writeFileSync(
      `${payload}.probe`,
      Buffer.concat([
        preimage,
        Buffer.from("\n// disposable seal mismatch probe\n"),
      ]),
    );
    renameSync(`${payload}.probe`, payload);
    const tampered = await connect("ui");
    try {
      assert.equal(
        JSON.parse(
          (
            await tampered.client.callTool({
              name: "ui_handshake",
              arguments: {
                expectedUiVersion: config.uiVersion,
                expectedCatalogDigest: config.catalogDigest,
              },
            })
          ).content[0].text,
        ).ok,
        false,
      );
    } finally {
      await tampered.close();
    }
  } finally {
    writeFileSync(`${payload}.probe`, preimage);
    renameSync(`${payload}.probe`, payload);
  }
  assert.equal(
    createHash("sha256").update(readFileSync(payload)).digest("hex"),
    createHash("sha256").update(preimage).digest("hex"),
  );
  reports.push({
    family: "ui",
    status: "passed",
    negativeSeals: [
      "wrong digest",
      "missing flag",
      "modified installed payload",
    ],
  });
}
console.log(JSON.stringify({ reports }, null, 2));

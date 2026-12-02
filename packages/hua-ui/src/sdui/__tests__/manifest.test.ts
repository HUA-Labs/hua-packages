import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SDUI_DEFAULT_MANIFEST,
  SDUI_MANIFEST_COMPONENT_NAMES,
  SDUI_RENDERER_MAPPED_EVENT_NAMES,
  SDUI_SCHEMA_EVENT_NAMES,
  explainSDUITree,
  getDefaultSDUIManifest,
} from "../manifest";
import type { SDUIPageSchemaV1 } from "../types";

const page = (root: SDUIPageSchemaV1["root"]): SDUIPageSchemaV1 => ({
  schemaVersion: "1.1.0",
  id: "manifest-page",
  root,
});

const token = (raw: string) => ({
  raw,
  variants: [],
  prefix: "",
  value: raw,
  negative: false,
  important: false,
});

describe("SDUI manifest preview", () => {
  it("describes the default registry without importing renderer behavior", () => {
    const manifest = getDefaultSDUIManifest();

    expect(manifest).not.toBe(SDUI_DEFAULT_MANIFEST);
    expect(manifest.rendererBehavior).toBe("unchanged");
    expect(manifest.registrySource).toBe("@hua-labs/ui/sdui defaultRegistry");
    expect(SDUI_MANIFEST_COMPONENT_NAMES).toContain("Box");
    expect(SDUI_MANIFEST_COMPONENT_NAMES).toContain("Button");
    expect(SDUI_MANIFEST_COMPONENT_NAMES).toContain("Input");
    expect(manifest.components.map(({ name }) => name)).toEqual([
      ...SDUI_MANIFEST_COMPONENT_NAMES,
    ]);
    expect(manifest.stylePolicy.acceptedSlots).toEqual([
      "style.source",
      "style.tokens[].raw",
    ]);
    expect(SDUI_SCHEMA_EVENT_NAMES).toEqual([
      "click",
      "submit",
      "change",
      "focus",
      "blur",
      "hover",
      "load",
    ]);
    expect(SDUI_RENDERER_MAPPED_EVENT_NAMES).toEqual([
      "click",
      "submit",
      "change",
    ]);
  });

  it("keeps the manifest component allowlist aligned with defaultRegistry keys", () => {
    const registrySource = readFileSync("src/sdui/registry.tsx", "utf8");
    const registryBody = registrySource.match(
      /export const defaultRegistry: SDUIComponentRegistry = \{([\s\S]*?)\n\};/,
    )?.[1];

    expect(registryBody).toBeDefined();

    const registryNames = registryBody
      ?.split("\n")
      .map((line) => line.trim())
      .flatMap((line) => {
        if (!line || line.startsWith("//")) return [];
        const match = line.match(/^([A-Z][A-Za-z0-9]*)(?::|,)/);
        return match ? [match[1]] : [];
      });

    expect(registryNames).toEqual([...SDUI_MANIFEST_COMPONENT_NAMES]);
  });

  it("explains known components and target-specific dot caveats", () => {
    const result = explainSDUITree(
      page({
        id: "root",
        type: "Box",
        style: { source: "p-4 blur-md" },
        children: [
          {
            id: "cta",
            type: "Button",
            style: { tokens: [token("px-4"), token("rounded-md")] },
            events: {
              click: [
                { id: "open", type: "navigate", config: { path: "/open" } },
              ],
            },
          },
        ],
      }),
      { targets: ["web", "native"] },
    );

    expect(result.root.componentKnown).toBe(true);
    expect(result.root.styleSource).toBe("p-4 blur-md");
    expect(result.root.dotExplain?.map(({ target }) => target)).toEqual([
      "web",
      "native",
    ]);
    expect(result.root.children[0]?.styleSource).toBe("px-4 rounded-md");
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "dot-target-unsupported",
          severity: "warning",
          path: "root.style",
          target: "native",
          properties: expect.arrayContaining(["filter"]),
        }),
        expect.objectContaining({
          code: "dot-target-caveat",
          severity: "info",
          path: "root.style",
          target: "native",
        }),
      ]),
    );
    expect(result.issues).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "unknown-component" }),
        expect.objectContaining({ code: "event-not-renderer-mapped" }),
      ]),
    );
  });

  it("aggregates unsupported, approximated, and CSS-only prefix diagnostics", () => {
    const result = explainSDUITree(
      page({
        id: "root",
        type: "Box",
        style: {
          source: "p-4 md:p-8 hover:bg-red-500 blur-md shadow-lg",
        },
        children: [
          {
            id: "nested",
            type: "Text",
            style: { source: "focus:text-blue-500 backdrop-blur-md" },
          },
        ],
      }),
      { targets: ["web", "native"] },
    );

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "css-only-prefix-misuse",
          path: "root.style",
          tokens: ["md:p-8", "hover:bg-red-500"],
        }),
        expect.objectContaining({
          code: "css-only-prefix-misuse",
          path: "root.children[0].style",
          tokens: ["focus:text-blue-500"],
        }),
        expect.objectContaining({
          code: "dot-target-unsupported",
          target: "native",
        }),
        expect.objectContaining({
          code: "dot-target-approximation",
          target: "native",
          properties: expect.arrayContaining(["boxShadow"]),
        }),
      ]),
    );
  });

  it("flags unknown components and schema-valid events not mapped by the renderer", () => {
    const result = explainSDUITree(
      page({
        id: "root",
        type: "FutureChart",
        events: {
          hover: [{ id: "hovered", type: "analytics", config: {} }],
          swipe: [{ id: "swiped", type: "custom", config: {} }],
        } as SDUIPageSchemaV1["root"]["events"],
      }),
      { includeDotExplain: false },
    );

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "unknown-component",
          severity: "error",
          component: "FutureChart",
        }),
        expect.objectContaining({
          code: "event-not-renderer-mapped",
          severity: "warning",
          eventName: "hover",
        }),
        expect.objectContaining({
          code: "unknown-event",
          severity: "error",
          eventName: "swipe",
        }),
      ]),
    );
  });

  it("warns when token fallback cannot be reconstructed from raw dot values", () => {
    const result = explainSDUITree(
      page({
        id: "root",
        type: "Text",
        style: {
          tokens: [token("text-sm"), { ...token("font-medium"), raw: "" }],
        },
      }),
      { includeDotExplain: false },
    );

    expect(result.root.styleSource).toBe("text-sm");
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "style-token-raw-missing",
          path: "root.style.tokens[1]",
        }),
      ]),
    );
  });
});

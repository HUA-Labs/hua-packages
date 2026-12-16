import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createDotConfig, dot } from "@hua-labs/dot";
import { describe, expect, it } from "vitest";
import {
  UI_THEME_FOUNDATION_CSS_VAR_PREFIX,
  UI_THEME_FOUNDATION_LAYER_NAMES,
  UI_THEME_FOUNDATION_MODE_SELECTORS,
  UI_THEME_FOUNDATION_RESOLVED_CSS_VAR_PREFIX,
  UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES,
  UI_THEME_FOUNDATION_SYSTEM_DARK_QUERY,
  getDefaultThemeFoundationPreview,
  getThemeFoundationCssVars,
  getThemeFoundationDotConfigSeed,
  getThemeFoundationLayerCssVars,
  getThemeFoundationProjection,
  getThemeFoundationResolvedCssVars,
  resolveThemeFoundationTokenValues,
  stringifyThemeFoundationCssVars,
} from "../foundation";

const RECOMMENDED_THEME_PATH = resolve(
  process.cwd(),
  "src/styles/recommended-theme.css",
);
const MAX_RECOMMENDED_THEME_BYTES = 64 * 1024;

describe("theme foundation preview", () => {
  it("ships low-priority Web defaults for every semantic token and mode", () => {
    const css = readFileSync(
      resolve(process.cwd(), "src/styles/web.css"),
      "utf8",
    );
    expect(css).toContain("@layer theme.hua-ui-defaults {");
    expect(css).toContain(":where(:root, .light)");
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    expect(css).toContain(":where(:root:not(.light):not(.dark))");
    expect(css).toContain(":where(.dark)");
    for (const name of UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES) {
      const prefix = `--color-${name}: var(--hua-ui-app-${name}, var(--hua-ui-brand-${name}, `;
      expect(css.split(prefix)).toHaveLength(4);
    }
    expect(css).not.toMatch(/!important|\bbody\b/);
  });

  it("describes the preview token, layer, and mode contracts", () => {
    const preview = getDefaultThemeFoundationPreview();

    expect(preview.status).toBe("preview");
    expect(preview.cssVarPrefix).toBe(UI_THEME_FOUNDATION_CSS_VAR_PREFIX);
    expect(preview.semanticTokenNames).toEqual([
      ...UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES,
    ]);
    expect(preview.layerNames).toEqual([...UI_THEME_FOUNDATION_LAYER_NAMES]);
    expect(preview.modeSelectors).toEqual(UI_THEME_FOUNDATION_MODE_SELECTORS);
    expect(preview.systemDarkQuery).toBe(UI_THEME_FOUNDATION_SYSTEM_DARK_QUERY);
    expect(Object.keys(preview.presets.light)).toEqual([
      ...UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES,
    ]);
    expect(Object.keys(preview.presets.dark)).toEqual([
      ...UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES,
    ]);
    expect(preview.cssVars.light["--color-primary"]).toBe("#2b6cd6");
    expect(preview.cssVars.dark["--color-primary"]).toBe("#4988f4");
  });

  it("returns copies instead of exposing mutable singleton objects", () => {
    const first = getDefaultThemeFoundationPreview();
    const second = getDefaultThemeFoundationPreview();

    first.presets.light.primary = "#000000";
    first.cssVars.light["--color-primary"] = "#000000";

    expect(second.presets.light.primary).toBe("#2b6cd6");
    expect(second.cssVars.light["--color-primary"]).toBe("#2b6cd6");
    expect(getThemeFoundationCssVars("light")["--color-primary"]).toBe(
      "#2b6cd6",
    );
  });

  it("resolves partial base, brand, and app layers in precedence order", () => {
    const layers = {
      brand: {
        light: {
          background: "#f5f5f5",
          primary: "#2255aa",
        },
        dark: {
          primary: "#77aaff",
        },
      },
      app: {
        light: {
          primary: "#113377",
        },
      },
    } as const;

    const light = resolveThemeFoundationTokenValues("light", layers);
    const dark = resolveThemeFoundationTokenValues("dark", layers);

    expect(light.background).toBe("#f5f5f5");
    expect(light.primary).toBe("#113377");
    expect(light.foreground).toBe("#0a161a");
    expect(dark.primary).toBe("#77aaff");
    expect(dark.background).toBe("#080a0e");
    expect(layers.brand.light.primary).toBe("#2255aa");
    expect(() =>
      getThemeFoundationLayerCssVars("brand", {
        private: "#000000",
      } as never),
    ).toThrow(/Unknown UI theme foundation token/u);
  });

  it("projects layer CSS variables and resolved fallbacks deterministically", () => {
    const forward = getThemeFoundationLayerCssVars("brand", {
      background: "#f5f5f5",
      primary: "#2255aa",
    });
    const reverse = getThemeFoundationLayerCssVars("brand", {
      primary: "#2255aa",
      background: "#f5f5f5",
    });

    expect(forward).toEqual(reverse);
    expect(Object.keys(forward)).toEqual([
      "--hua-ui-brand-background",
      "--hua-ui-brand-primary",
    ]);
    expect(
      getThemeFoundationResolvedCssVars("light")["--hua-ui-semantic-primary"],
    ).toBe("var(--hua-ui-app-primary, var(--hua-ui-brand-primary, #2b6cd6))");
    expect(
      getThemeFoundationResolvedCssVars("dark")["--hua-ui-semantic-primary"],
    ).toBe("var(--hua-ui-app-primary, var(--hua-ui-brand-primary, #4988f4))");
  });

  it("keeps CSS and Dot projections deterministic and consumable", () => {
    const layers = {
      brand: { light: { background: "#f5f5f5", primary: "#2255aa" } },
      app: { light: { primary: "#113377" } },
    } as const;
    const projection = getThemeFoundationProjection("light", layers);
    const projectionAgain = getThemeFoundationProjection("light", {
      app: { light: { primary: "#113377" } },
      brand: { light: { primary: "#2255aa", background: "#f5f5f5" } },
    });

    expect(projection).toEqual(projectionAgain);
    expect(projection.cssVars["--color-primary"]).toBe("#113377");
    expect(projection.cssVars["--color-background"]).toBe("#f5f5f5");
    expect(projection.dotConfigSeed).toEqual(getThemeFoundationDotConfigSeed());
    createDotConfig(projection.dotConfigSeed);
    expect(dot("bg-primary text-foreground")).toEqual({
      backgroundColor: "var(--color-primary)",
      color: "var(--color-foreground)",
    });
  });

  it("serializes CSS variable maps in deterministic order", () => {
    const css = stringifyThemeFoundationCssVars(
      getThemeFoundationCssVars("dark"),
      { selector: ".dark" },
    );

    expect(css.startsWith(".dark {\n")).toBe(true);
    expect(css).toContain("  --color-background: #080a0e;\n");
    expect(css.indexOf("--color-background")).toBeLessThan(
      css.indexOf("--color-foreground"),
    );
    expect(css.indexOf("--color-primary")).toBeLessThan(
      css.indexOf("--color-ring"),
    );
    expect(css.endsWith("}\n")).toBe(true);
  });

  it("registers theme before base when the recommended sheet loads first", () => {
    const css = readFileSync(RECOMMENDED_THEME_PATH, "utf8");
    expect(css.match(/@layer[^;{]+[;{]/)?.[0]).toBe(
      "@layer theme, base, components, utilities;",
    );
  });

  it("keeps recommended-theme projection and forced/system parity exact", () => {
    const css = readFileSync(RECOMMENDED_THEME_PATH, "utf8");

    expect(validateRecommendedThemeCss(css)).toEqual([]);
  });

  it("rejects duplicate, missing, extra, reordered, and drifted layer tokens", () => {
    const light = expectedResolvedDeclarations("light");
    const dark = expectedResolvedDeclarations("dark");

    expect(
      validateRecommendedThemeCss(
        recommendedThemeFixture({
          light: [light[0], light[0], ...light.slice(1)],
          dark,
        }),
      ),
    ).toContain("system-light:duplicate");
    expect(
      validateRecommendedThemeCss(
        recommendedThemeFixture({ light: light.slice(1), dark }),
      ),
    ).toContain("system-light:missing");
    expect(
      validateRecommendedThemeCss(
        recommendedThemeFixture({
          light: [...light, ["--hua-ui-semantic-private", "#000000"]],
          dark,
        }),
      ),
    ).toContain("system-light:extra");
    expect(
      validateRecommendedThemeCss(
        recommendedThemeFixture({
          light: [light[1], light[0], ...light.slice(2)],
          dark,
        }),
      ),
    ).toContain("system-light:order");
    expect(
      validateRecommendedThemeCss(
        recommendedThemeFixture({
          light: light.map(([name, value], index) =>
            index === 0 ? [name, `${value} drift`] : [name, value],
          ),
          dark,
        }),
      ),
    ).toContain("system-light:value");
  });

  it("rejects forced/system mode divergence", () => {
    const light = expectedResolvedDeclarations("light");
    const dark = expectedResolvedDeclarations("dark");

    expect(
      validateRecommendedThemeCss(
        recommendedThemeFixture({
          light,
          dark,
          forcedLight: light.map(([name, value], index) =>
            index === 0 ? [name, `${value} drift`] : [name, value],
          ),
        }),
      ),
    ).toContain("forced-light:value");
    expect(
      validateRecommendedThemeCss(
        recommendedThemeFixture({
          light,
          dark,
          forcedDark: dark.slice(1),
        }),
      ),
    ).toContain("forced-dark:missing");
  });

  it("rejects malformed, oversized, unparsed, and ambiguous blocks", () => {
    const light = expectedResolvedDeclarations("light");
    const dark = expectedResolvedDeclarations("dark");
    const valid = recommendedThemeFixture({ light, dark });
    const [lightName, lightValue] = light[0];
    const lightNeedle = `${lightName}: ${lightValue};`;
    const unrelatedEscapes = valid.replace(
      "--hua-primary: #000000;",
      '--hua-primary: "\\61";',
    );

    expect(validateRecommendedThemeCss(valid)).toEqual([]);
    expect(
      validateRecommendedThemeCss(
        `/* .d\\61rk { --hua-ui-semantic-primary: #000000; } */\n${unrelatedEscapes}`,
      ),
    ).toEqual([]);
    expect(valid).toContain(lightNeedle);
    expect(validateRecommendedThemeCss(`${valid}}`)).toContain("css:malformed");
    expect(validateRecommendedThemeCss(`${valid}\u0000`)).toEqual([
      "css:malformed",
    ]);
    expect(
      validateRecommendedThemeCss(
        `${valid}${" ".repeat(MAX_RECOMMENDED_THEME_BYTES)}`,
      ),
    ).toEqual(["css:over-limit"]);
    expect(
      validateRecommendedThemeCss(
        valid.replace(lightNeedle, `${lightName} ${lightValue};`),
      ),
    ).toContain("system-light:unparsed");
    expect(validateRecommendedThemeCss(`${valid}${valid}`)).toEqual(
      expect.arrayContaining([
        "base:block-count",
        "theme:block-count",
        "system-dark-media:block-count",
      ]),
    );
  });

  it("rejects malformed values and escaped semantic identifiers", () => {
    const light = expectedResolvedDeclarations("light");
    const dark = expectedResolvedDeclarations("dark");
    const valid = recommendedThemeFixture({ light, dark });
    const [lightName, lightValue] = light[0];
    const lightNeedle = `${lightName}: ${lightValue};`;

    expect(
      validateRecommendedThemeCss(
        valid.replace(lightNeedle, `${lightName}: ;`),
      ),
    ).toContain("system-light:unparsed");
    expect(
      validateRecommendedThemeCss(
        valid.replace(lightNeedle, `${lightName}: copied\u000bvalue;`),
      ),
    ).toEqual(["css:malformed"]);
    expect(
      validateRecommendedThemeCss(
        valid.replace(lightNeedle, `${lightName}: url("unterminated);`),
      ),
    ).toEqual(["css:malformed"]);
    expect(
      validateRecommendedThemeCss(
        valid.replace(lightNeedle, `${lightName}: {};`),
      ),
    ).toContain("system-light:unparsed");
    expect(
      validateRecommendedThemeCss(
        recommendedThemeFixture({
          light: [...light, ["--hua-ui-sem\\61ntic-private", "#000000"]],
          dark,
        }),
      ),
    ).toContain("css:identifier-escape");
  });
});

type FoundationMode = "light" | "dark";
type CssDeclaration = readonly [name: string, value: string];

interface CssBlock {
  header: string;
  content: string;
  children: CssBlock[];
  parent: CssBlock | null;
}

function validateRecommendedThemeCss(css: string): string[] {
  if (Buffer.byteLength(css, "utf8") > MAX_RECOMMENDED_THEME_BYTES) {
    return ["css:over-limit"];
  }
  if (containsControlCharacter(css, true)) {
    return ["css:malformed"];
  }

  let roots: CssBlock[];
  try {
    if (containsUnquotedCssEscape(css)) {
      return ["css:identifier-escape"];
    }
    roots = parseCssBlocks(css);
  } catch {
    return ["css:malformed"];
  }

  const allBlocks = flattenBlocks(roots);
  // Elevation and scrollbar rules reopen base independently. Count only
  // blocks that declare semantic tokens, including duplicate projections.
  const semanticBlocks = allBlocks.filter((block) =>
    /--(?:hua-ui-semantic|color)-[\w-]+\s*:/.test(block.content),
  );
  const baseLayers = semanticBlocks.filter(
    (block) => normalizeHeader(block.header) === "@layer base",
  );
  const themeBlocks = allBlocks.filter(
    (block) => normalizeHeader(block.header) === "@theme",
  );
  const mediaBlocks = semanticBlocks.filter(
    (block) =>
      normalizeHeader(block.header) ===
      `@media ${UI_THEME_FOUNDATION_SYSTEM_DARK_QUERY}`,
  );
  const baseLayer = baseLayers[0];
  const mediaBlock = mediaBlocks[0];
  const findDirect = (parent: CssBlock | undefined, header: string) =>
    allBlocks.filter(
      (block) =>
        block.parent === parent && normalizeHeader(block.header) === header,
    );
  const blocks = {
    "system-light": findDirect(
      baseLayer,
      UI_THEME_FOUNDATION_MODE_SELECTORS.system.light,
    ),
    "forced-light": findDirect(
      baseLayer,
      UI_THEME_FOUNDATION_MODE_SELECTORS.forced.light,
    ),
    "system-dark": findDirect(
      mediaBlock,
      UI_THEME_FOUNDATION_MODE_SELECTORS.system.dark,
    ),
    "forced-dark": findDirect(
      baseLayer,
      UI_THEME_FOUNDATION_MODE_SELECTORS.forced.dark,
    ),
  };
  const findings: string[] = [];

  if (baseLayers.length !== 1 || baseLayer?.parent !== null) {
    findings.push("base:block-count");
  }
  if (themeBlocks.length !== 1 || themeBlocks[0]?.parent !== null) {
    findings.push("theme:block-count");
  }
  if (mediaBlocks.length !== 1 || mediaBlock?.parent !== baseLayer) {
    findings.push("system-dark-media:block-count");
  }
  for (const [label, matches] of Object.entries(blocks)) {
    if (matches.length !== 1) findings.push(`${label}:block-count`);
  }
  if (findings.length > 0) return findings;

  findings.push(
    ...validateSemanticBlock(
      "projection",
      themeBlocks[0],
      expectedProjectionDeclarations(),
      `${UI_THEME_FOUNDATION_CSS_VAR_PREFIX}-`,
    ),
  );
  for (const label of ["system-light", "forced-light"] as const) {
    findings.push(
      ...validateSemanticBlock(
        label,
        blocks[label][0],
        expectedResolvedDeclarations("light"),
        `${UI_THEME_FOUNDATION_RESOLVED_CSS_VAR_PREFIX}-`,
      ),
    );
  }
  for (const label of ["system-dark", "forced-dark"] as const) {
    findings.push(
      ...validateSemanticBlock(
        label,
        blocks[label][0],
        expectedResolvedDeclarations("dark"),
        `${UI_THEME_FOUNDATION_RESOLVED_CSS_VAR_PREFIX}-`,
      ),
    );
  }
  return findings;
}

function validateSemanticBlock(
  label: string,
  block: CssBlock,
  expected: CssDeclaration[],
  prefix: string,
): string[] {
  if (block.children.length > 0) return [`${label}:unparsed`];

  const parsed = collectSemanticDeclarations(block.content, prefix);
  const findings = parsed.unparsed ? [`${label}:unparsed`] : [];
  const expectedNames = expected.map(([name]) => name);
  const actualNames = parsed.declarations.map(([name]) => name);
  const counts = new Map<string, number>();

  for (const name of actualNames) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  if ([...counts.values()].some((count) => count > 1)) {
    findings.push(`${label}:duplicate`);
  }
  if (expectedNames.some((name) => !counts.has(name))) {
    findings.push(`${label}:missing`);
  }
  if (actualNames.some((name) => !expectedNames.includes(name))) {
    findings.push(`${label}:extra`);
  }
  if (actualNames.join("\0") !== expectedNames.join("\0")) {
    findings.push(`${label}:order`);
  }
  if (
    !findings.includes(`${label}:duplicate`) &&
    !findings.includes(`${label}:missing`) &&
    !findings.includes(`${label}:extra`)
  ) {
    const values = new Map(parsed.declarations);
    if (expected.some(([name, value]) => values.get(name) !== value)) {
      findings.push(`${label}:value`);
    }
  }
  return findings;
}

function collectSemanticDeclarations(
  content: string,
  prefix: string,
): { declarations: CssDeclaration[]; unparsed: boolean } {
  const declarations: CssDeclaration[] = [];
  let unparsed = false;
  const segments = content.split(";");

  if (segments.pop()?.trim()) unparsed = true;
  for (const rawSegment of segments) {
    const segment = rawSegment.trim();
    if (!segment) continue;
    const match = /^(--[a-z0-9-]+)\s*:\s*([^{}]+)$/u.exec(segment);
    if (!match) {
      if (segment.includes(prefix)) unparsed = true;
      continue;
    }
    const [, name, rawValue] = match;
    if (!name.startsWith(prefix)) continue;
    const value = normalizeCssValue(rawValue);
    if (!value || containsControlCharacter(value, false)) {
      unparsed = true;
      continue;
    }
    declarations.push([name, value]);
  }
  return { declarations, unparsed };
}

function normalizeCssValue(value: string): string {
  return value
    .trim()
    .replace(/\s+/gu, " ")
    .replace(/\(\s+/gu, "(")
    .replace(/\s+\)/gu, ")")
    .replace(/,\s*/gu, ", ");
}

function parseCssBlocks(css: string): CssBlock[] {
  const source = maskCssComments(css);
  const roots: CssBlock[] = [];
  const stack: Array<{
    block: CssBlock;
    bodyStart: number;
    statementStart: number;
  }> = [];
  let rootStatementStart = 0;
  let quote: '"' | "'" | null = null;
  let escaped = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    const frame = stack.at(-1);
    if (character === ";") {
      if (frame) frame.statementStart = index + 1;
      else rootStatementStart = index + 1;
      continue;
    }
    if (character === "{") {
      const statementStart = frame?.statementStart ?? rootStatementStart;
      const header = source.slice(statementStart, index).trim();
      if (!header) throw new Error("missing block header");
      const block: CssBlock = {
        header,
        content: "",
        children: [],
        parent: frame?.block ?? null,
      };
      if (frame) frame.block.children.push(block);
      else roots.push(block);
      stack.push({ block, bodyStart: index + 1, statementStart: index + 1 });
      continue;
    }
    if (character === "}") {
      const closing = stack.pop();
      if (!closing) throw new Error("unexpected closing brace");
      closing.block.content = source.slice(closing.bodyStart, index);
      const parent = stack.at(-1);
      if (parent) parent.statementStart = index + 1;
      else rootStatementStart = index + 1;
    }
  }
  if (quote || stack.length > 0) throw new Error("unterminated CSS input");
  if (source.slice(rootStatementStart).trim()) {
    throw new Error("unparsed CSS input");
  }
  return roots;
}

function maskCssComments(css: string): string {
  let output = "";
  let quote: '"' | "'" | null = null;
  let escaped = false;

  for (let index = 0; index < css.length; index += 1) {
    if (quote) {
      const character = css[index];
      output += character;
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (css[index] === '"' || css[index] === "'") {
      quote = css[index] as '"' | "'";
      output += css[index];
      continue;
    }
    if (css[index] !== "/" || css[index + 1] !== "*") {
      output += css[index];
      continue;
    }
    const end = css.indexOf("*/", index + 2);
    if (end === -1) throw new Error("unterminated CSS comment");
    for (let cursor = index; cursor <= end + 1; cursor += 1) {
      output += css[cursor] === "\n" ? "\n" : " ";
    }
    index = end + 1;
  }
  return output;
}

function containsUnquotedCssEscape(css: string): boolean {
  const source = maskCssComments(css);
  let quote: '"' | "'" | null = null;
  let escaped = false;

  for (const character of source) {
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === "\\") return true;
  }
  return false;
}

function containsControlCharacter(
  value: string,
  allowCssWhitespace: boolean,
): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code === 0x7f) return true;
    if (code >= 0x20) continue;
    if (
      allowCssWhitespace &&
      (code === 0x09 || code === 0x0a || code === 0x0d)
    ) {
      continue;
    }
    return true;
  }
  return false;
}

function flattenBlocks(roots: CssBlock[]): CssBlock[] {
  return roots.flatMap((block) => [block, ...flattenBlocks(block.children)]);
}

function normalizeHeader(header: string): string {
  return header.replace(/\s+/gu, " ").trim();
}

function expectedProjectionDeclarations(): CssDeclaration[] {
  return UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES.map((name) => [
    `${UI_THEME_FOUNDATION_CSS_VAR_PREFIX}-${name}`,
    `var(${UI_THEME_FOUNDATION_RESOLVED_CSS_VAR_PREFIX}-${name})`,
  ]);
}

function expectedResolvedDeclarations(mode: FoundationMode): CssDeclaration[] {
  const cssVars = getThemeFoundationResolvedCssVars(mode);
  return UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES.map((name) => {
    const cssVarName = `${UI_THEME_FOUNDATION_RESOLVED_CSS_VAR_PREFIX}-${name}`;
    return [cssVarName, cssVars[cssVarName]];
  });
}

function recommendedThemeFixture({
  light,
  dark,
  forcedLight = light,
  forcedDark = dark,
}: {
  light: CssDeclaration[];
  dark: CssDeclaration[];
  forcedLight?: CssDeclaration[];
  forcedDark?: CssDeclaration[];
}): string {
  const render = (declarations: CssDeclaration[], spaces: number) =>
    declarations
      .map(([name, value]) => `${" ".repeat(spaces)}${name}: ${value};`)
      .join("\n");

  return `@theme {\n${render(expectedProjectionDeclarations(), 2)}\n  --radius: 0.5rem;\n}\n@layer base {\n  :root {\n${render(light, 4)}\n    --radius: 0.5rem;\n    --hua-primary: #000000;\n  }\n  @media ${UI_THEME_FOUNDATION_SYSTEM_DARK_QUERY} {\n    ${UI_THEME_FOUNDATION_MODE_SELECTORS.system.dark} {\n${render(dark, 6)}\n    }\n  }\n  ${UI_THEME_FOUNDATION_MODE_SELECTORS.forced.light} {\n${render(forcedLight, 4)}\n  }\n  ${UI_THEME_FOUNDATION_MODE_SELECTORS.forced.dark} {\n${render(forcedDark, 4)}\n    --primary: #000000;\n  }\n}\n`;
}

import { clearDotCache, createDotConfig, dot } from "@hua-labs/dot";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Box, Text } from "../../primitives";
import {
  type UIThemeFoundationMode,
  getDefaultThemeFoundationPreview,
  getThemeFoundationCssVars,
  stringifyThemeFoundationCssVars,
} from "../foundation";

describe("theme foundation scoped visual fixture", () => {
  beforeEach(() => {
    createDotConfig();
    clearDotCache();
  });

  afterEach(() => {
    createDotConfig();
    clearDotCache();
  });

  it("renders light and dark scoped CSS variables with dot CSS-var styles", () => {
    render(
      <>
        <ScopedThemeFoundationFixture mode="light" />
        <ScopedThemeFoundationFixture mode="dark" />
      </>,
    );

    expect(screen.getByTestId("light-vars").textContent).toContain(
      ".m698-theme-light {\n  --color-background: #eaf1f3;",
    );
    expect(screen.getByTestId("light-vars").textContent).toContain(
      "  --color-primary: #2b6cd6;",
    );
    expect(screen.getByTestId("dark-vars").textContent).toContain(
      ".m698-theme-dark {\n  --color-background: #080a0e;",
    );
    expect(screen.getByTestId("dark-vars").textContent).toContain(
      "  --color-primary: #4988f4;",
    );

    expect(screen.getByTestId("light-scope")).toHaveClass("m698-theme-light");
    expect(screen.getByTestId("dark-scope")).toHaveClass("m698-theme-dark");

    expectInlineStyle(screen.getByTestId("light-surface"), [
      "background-color: var(--color-background)",
      "color: var(--color-foreground)",
      "border-width: 1px",
      "border-color: var(--color-border)",
      "box-shadow: 0 0 0 2px var(--color-ring)",
    ]);
    expectInlineStyle(screen.getByTestId("dark-surface"), [
      "background-color: var(--color-background)",
      "color: var(--color-foreground)",
      "border-width: 1px",
      "border-color: var(--color-border)",
      "box-shadow: 0 0 0 2px var(--color-ring)",
    ]);
    expectInlineStyle(screen.getByTestId("light-label"), [
      "color: var(--color-muted-foreground)",
    ]);
  });

  it("does not require ThemeProvider or mutate global dot config", () => {
    createDotConfig({
      theme: {
        semanticColors: {
          primary: "var(--baseline-primary)",
          foreground: "var(--baseline-foreground)",
        },
      },
    });
    clearDotCache();
    const baselineStyle = dot("bg-primary text-foreground");

    const preview = getDefaultThemeFoundationPreview();
    render(<ScopedThemeFoundationFixture mode="light" />);

    expect(screen.getByTestId("light-surface")).toBeInTheDocument();
    expect(preview.dotConfigSeed.theme?.semanticColors.primary).toBe(
      "var(--color-primary)",
    );
    expect(dot("bg-primary text-foreground")).toEqual(baselineStyle);
  });
});

function ScopedThemeFoundationFixture({
  mode,
}: {
  mode: UIThemeFoundationMode;
}) {
  const className = `m698-theme-${mode}`;
  const css = stringifyThemeFoundationCssVars(getThemeFoundationCssVars(mode), {
    selector: `.${className}`,
  });

  return (
    <section data-testid={`${mode}-scope`} className={className}>
      <style data-testid={`${mode}-vars`}>{css}</style>
      <Box
        data-testid={`${mode}-surface`}
        dot="bg-background text-foreground border border-border ring-2 rounded-lg p-4"
      >
        <Text data-testid={`${mode}-label`} dot="text-muted-foreground">
          Scoped {mode} theme fixture
        </Text>
      </Box>
    </section>
  );
}

function expectInlineStyle(element: HTMLElement, expected: string[]) {
  const style = element.getAttribute("style") ?? "";

  for (const declaration of expected) {
    expect(style).toContain(declaration);
  }
}

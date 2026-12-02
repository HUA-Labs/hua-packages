import React from "react";
import { createDotConfig } from "@hua-labs/dot";
import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { Button } from "../Button";
import { Container } from "../Container";
import { Grid } from "../Grid";
import { LayoutStylesProvider } from "../LayoutStyleContext";
import { Stack } from "../Stack";
import { WebStylesProvider } from "../WebStylesProvider";

describe("shared web layout CSS", () => {
  afterEach(() => createDotConfig());

  it("enables the Button and layout assets at the same web app boundary", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Container>
          <Stack>
            <Button>Continue</Button>
            <Grid cols={3} />
          </Stack>
        </Container>
      </WebStylesProvider>,
    );
    for (const name of ["button", "container", "stack", "grid"]) {
      expect(html).toContain(`class="hua-${name}"`);
    }
    expect(html).toContain('data-hua-grid-css-responsive=""');
    expect(html).not.toContain(" style=");
  });

  it("renders default layout hosts without inline declarations or stylesheet resources", () => {
    const html = renderToString(
      <LayoutStylesProvider>
        <Stack>Stack</Stack>
        <Container>Container</Container>
        <Grid cols={5}>Grid</Grid>
      </LayoutStylesProvider>,
    );
    expect(html).toContain('<div class="hua-stack">Stack</div>');
    expect(html).toContain('<div class="hua-container">Container</div>');
    expect(html).toContain('data-hua-grid-cols="5"');
    expect(html).toContain('data-hua-grid-css-responsive=""');
    expect(html).not.toContain(" style=");
    expect(html).not.toContain("<style");
  });

  it("keeps runtime resources scoped and deduplicated alongside legacy grids", () => {
    const breakpoints = { medium: 480, large: 700 };
    const html = renderToString(
      <>
        <Grid cols={4}>Legacy</Grid>
        <LayoutStylesProvider>
          <Grid cols={4}>Default packaged CSS</Grid>
          <Grid
            cols={3}
            responsiveBasis="container"
            breakpoints={breakpoints}
          />
          <Grid
            cols={4}
            responsiveBasis="container"
            breakpoints={breakpoints}
          />
        </LayoutStylesProvider>
      </>,
    );
    expect(html.match(/hua-ui-grid-responsive(?=[ "])/g)).toHaveLength(1);
    expect(
      html.match(/hua-ui-grid-css-container-480-700(?=[ "])/g),
    ).toHaveLength(1);
    expect(html).toContain('data-hua-grid-responsive=""');
    expect(html).toContain('data-hua-grid-css-responsive=""');
    expect(html).toContain('data-hua-grid-policy="css-container-480-700"');
    expect(html).toContain("@container(min-width:480px)");
  });

  it("only emits one shared theme resource for changed project token values", () => {
    createDotConfig({ theme: { spacing: { "6": "38px" } } });
    const html = renderToString(
      <>
        <LayoutStylesProvider>
          <Container />
        </LayoutStylesProvider>
        <LayoutStylesProvider>
          <Grid cols={4} gapX="lg" />
        </LayoutStylesProvider>
      </>,
    );
    expect(html.match(/<style /g)).toHaveLength(1);
    expect(html).toContain("--hua-layout-grid-gap-md-gap: 38px;");
    expect(html).toContain(
      "--hua-layout-container-padding-md-padding-left: 38px;",
    );
    expect(html.match(/data-hua-layout-theme="hua-ui-layout-/g)).toHaveLength(
      3,
    );
    expect(html).not.toContain(" style=");
  });

  it.each([
    [
      "Stack flex-flow",
      <Stack style={{ flexFlow: "column wrap", flexDirection: "row" }} />,
    ],
    [
      "Stack Dot place-items",
      <Stack dot="place-items-center" style={{ alignItems: "stretch" }} />,
    ],
    [
      "Grid shorthand",
      <Grid
        cols={2}
        responsive={false}
        style={{ grid: "none", gridTemplateColumns: "17px 29px" }}
      />,
    ],
    [
      "Grid template shorthand",
      <Grid
        cols={2}
        responsive={false}
        style={{ gridTemplate: "none", gridTemplateColumns: "17px 29px" }}
      />,
    ],
    [
      "Container logical padding",
      <Container style={{ paddingInline: "6px", paddingLeft: 18 }} />,
    ],
  ])("preserves declaration order for %s", (_, element) => {
    expect(
      renderToString(<LayoutStylesProvider>{element}</LayoutStylesProvider>),
    ).toBe(renderToString(element));
  });

  it("preserves own style clears and child identity when moving between CSS and inline", () => {
    const ref = React.createRef<HTMLDivElement>();
    const { rerender, getByRole } = render(
      <LayoutStylesProvider>
        <Stack ref={ref} className="app-stack" dot="gap-2" style={{ gap: 12 }}>
          <input defaultValue="Draft" />
        </Stack>
      </LayoutStylesProvider>,
    );
    const host = ref.current!;
    const input = getByRole("textbox");
    expect(host).toHaveClass("hua-stack", "app-stack");
    expect(host.style.gap).toBe("12px");
    rerender(
      <LayoutStylesProvider>
        <Stack
          ref={ref}
          className="app-stack"
          dot="gap-2"
          style={{ gap: undefined }}
        >
          <input defaultValue="Draft" />
        </Stack>
      </LayoutStylesProvider>,
    );
    expect(host).toHaveClass("app-stack");
    expect(host).not.toHaveClass("hua-stack");
    expect(host.style.gap).toBe("");
    expect(ref.current).toBe(host);
    expect(getByRole("textbox")).toBe(input);
  });
});

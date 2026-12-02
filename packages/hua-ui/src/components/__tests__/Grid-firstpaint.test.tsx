import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { Grid } from "../Grid";

describe("Grid first-paint ownership", () => {
  it("preserves HTML content without inserting a stylesheet into the owned element", () => {
    const html = renderToString(
      <Grid
        cols={3}
        dangerouslySetInnerHTML={{ __html: "<span>Existing content</span>" }}
      />,
    );
    expect(html).toContain("<span>Existing content</span></div>");
    expect(html.match(/<style /g)).toHaveLength(1);
  });

  it("emits the responsive CSS with server markup once for independent grids", () => {
    const html = renderToString(
      <>
        <Grid cols={3}>A</Grid>
        <Grid cols={4}>B</Grid>
      </>,
    );
    expect(html.match(/<style /g)).toHaveLength(1);
    expect(html).toContain("min-width: 768px");
    expect(html).toContain("min-width: 1024px");
    expect(html).toContain("--hua-ui-grid-columns:3");
    expect(html).toContain("--hua-ui-grid-columns:4");
    expect(html).not.toContain(
      'style="display:grid;gap:24px;grid-template-columns:repeat(3',
    );
  });

  it("retains the same element/ref and child when columns or responsive mode change", () => {
    const ref = React.createRef<HTMLDivElement>();
    const { rerender } = render(
      <Grid ref={ref} data-testid="grid" cols={4}>
        <input defaultValue="retained" />
      </Grid>,
    );
    const grid = screen.getByTestId("grid");
    const input = screen.getByRole("textbox");
    expect(ref.current).toBe(grid);
    rerender(
      <Grid ref={ref} data-testid="grid" cols={2}>
        <input defaultValue="retained" />
      </Grid>,
    );
    expect(grid.style.getPropertyValue("--hua-ui-grid-columns")).toBe("2");
    rerender(
      <Grid ref={ref} data-testid="grid" cols={4} responsive={false}>
        <input defaultValue="retained" />
      </Grid>,
    );
    expect(grid).not.toHaveAttribute("data-hua-grid-responsive");
    expect(grid.style.gridTemplateColumns).toBe("repeat(4, minmax(0, 1fr))");
    expect(grid.style.getPropertyValue("--hua-ui-grid-columns")).toBe("");
    expect(ref.current).toBe(grid);
    expect(screen.getByRole("textbox")).toBe(input);
  });

  it("keeps explicit inline columns and axis-gap authority after responsive defaults", () => {
    const { rerender } = render(
      <Grid
        data-testid="grid"
        cols={4}
        gapX="lg"
        gapY="sm"
        dot="grid-cols-2"
      />,
    );
    const grid = screen.getByTestId("grid");
    expect(grid.style.gridTemplateColumns).toBe("repeat(2, minmax(0, 1fr))");
    expect(grid.style.columnGap).toBe("2rem");
    expect(grid.style.rowGap).toBe("1rem");
    rerender(
      <Grid
        data-testid="grid"
        cols={4}
        dot="grid-cols-2"
        style={{ gridTemplateColumns: "80px 120px", columnGap: "7px" }}
      />,
    );
    expect(grid.style.gridTemplateColumns).toBe("80px 120px");
    expect(grid.style.columnGap).toBe("7px");
  });

  it("emits one scoped container-query resource for an explicit shared policy", () => {
    const props = {
      cols: 3 as const,
      responsiveBasis: "container" as const,
      breakpoints: { medium: 560, large: 800 },
    };
    const html = renderToString(
      <>
        <Grid {...props}>A</Grid>
        <Grid {...props}>B</Grid>
      </>,
    );
    expect(html.match(/<style /g)).toHaveLength(1);
    expect(html).toContain("@container(min-width:560px)");
    expect(html).toContain('data-hua-grid-policy="container-560-800"');
    expect(html).not.toContain("data-hua-grid-responsive=");
  });
  it("refuses an inverted explicit breakpoint policy", () => {
    expect(() =>
      renderToString(
        <Grid cols={3} breakpoints={{ medium: 800, large: 560 }}>
          Content
        </Grid>,
      ),
    ).toThrow("HUA_GRID_BREAKPOINTS_INVALID");
  });
  it("does not require a responsive style resource for fixed or single-column grids", () => {
    const html = renderToString(
      <>
        <Grid cols={1}>A</Grid>
        <Grid cols={3} responsive={false}>
          B
        </Grid>
      </>,
    );
    expect(html).not.toContain("<style");
    expect(html).not.toContain("data-hua-grid-responsive");
    expect(html).toContain("repeat(1, minmax(0, 1fr))");
    expect(html).toContain("repeat(3, minmax(0, 1fr))");
  });
});

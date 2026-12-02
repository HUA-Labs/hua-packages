import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Grid } from "../Grid";

describe("Grid", () => {
  it("should render children", () => {
    render(
      <Grid>
        <div>Item 1</div>
        <div>Item 2</div>
        <div>Item 3</div>
      </Grid>,
    );

    expect(screen.getByText("Item 1")).toBeInTheDocument();
    expect(screen.getByText("Item 2")).toBeInTheDocument();
    expect(screen.getByText("Item 3")).toBeInTheDocument();
  });

  it("should apply grid layout via inline style", () => {
    const { container } = render(<Grid>Content</Grid>);

    const grid = container.querySelector("div");
    expect(grid).toHaveStyle({ display: "grid" });
  });

  it("should apply responsive columns by default", () => {
    const { container } = render(<Grid cols={3}>Content</Grid>);

    const grid = container.querySelector("div");
    // Browser CSS owns viewport columns, including before hydration.
    expect(grid).toHaveStyle({ display: "grid" });
    expect(grid).toHaveAttribute("data-hua-grid-responsive");
    expect(grid?.style.getPropertyValue("--hua-ui-grid-columns")).toBe("3");
    expect(grid?.style.getPropertyValue("--hua-ui-grid-medium-columns")).toBe(
      "2",
    );
    expect(grid?.style.gridTemplateColumns).toBe("");
  });

  it("should apply fixed columns when responsive is false", () => {
    const { container } = render(
      <Grid cols={4} responsive={false}>
        Content
      </Grid>,
    );

    const grid = container.querySelector("div");
    expect(grid).toHaveStyle({
      gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    });
  });

  it("should apply default gap via inline style", () => {
    const { container } = render(<Grid>Content</Grid>);

    const grid = container.querySelector("div");
    // gap-6 -> 24px
    expect(grid).toHaveStyle({ gap: "24px" });
  });

  it("should apply small gap via inline style", () => {
    const { container } = render(<Grid gap="sm">Content</Grid>);

    const grid = container.querySelector("div");
    // gap-4 -> 16px
    expect(grid).toHaveStyle({ gap: "16px" });
  });

  it("should apply large gap via inline style", () => {
    const { container } = render(<Grid gap="lg">Content</Grid>);

    const grid = container.querySelector("div");
    // gap-8 -> 32px
    expect(grid).toHaveStyle({ gap: "32px" });
  });

  it("should apply gapX via inline style", () => {
    const { container } = render(<Grid gapX="lg">Content</Grid>);

    const grid = container.querySelector("div");
    // lg -> 2rem
    expect(grid).toHaveStyle({ columnGap: "2rem" });
  });

  it("should apply gapY via inline style", () => {
    const { container } = render(<Grid gapY="sm">Content</Grid>);

    const grid = container.querySelector("div");
    // sm -> 1rem
    expect(grid).toHaveStyle({ rowGap: "1rem" });
  });

  it("should apply both gapX and gapY via inline style", () => {
    const { container } = render(
      <Grid gapX="lg" gapY="sm">
        Content
      </Grid>,
    );

    const grid = container.querySelector("div");
    expect(grid).toHaveStyle({ columnGap: "2rem" });
    expect(grid).toHaveStyle({ rowGap: "1rem" });
  });

  it("should forward additional props", () => {
    const { container } = render(<Grid data-testid="my-grid">Content</Grid>);

    const grid = container.querySelector("div");
    expect(grid).toHaveAttribute("data-testid", "my-grid");
    expect(grid).toHaveStyle({ display: "grid" });
  });

  it.each([
    ["none", "0px"],
    ["lg", "32px"],
    ["xl", "48px"],
  ] as const)(
    "retains base gap %s on the other axis when only gapX is set",
    (gap, base) => {
      const { container } = render(
        <Grid gap={gap} gapX="sm">
          Content
        </Grid>,
      );
      const grid = container.querySelector("div")!;
      expect(grid.style.rowGap).toBe(base);
      expect(grid.style.columnGap).toBe("1rem");
    },
  );
  it.each([
    ["none", "0px"],
    ["lg", "32px"],
    ["xl", "48px"],
  ] as const)(
    "retains base gap %s on the other axis when only gapY is set",
    (gap, base) => {
      const { container } = render(
        <Grid gap={gap} gapY="sm">
          Content
        </Grid>,
      );
      const grid = container.querySelector("div")!;
      expect(grid.style.columnGap).toBe(base);
      expect(grid.style.rowGap).toBe("1rem");
    },
  );
  it("restores base column gap when gapX is removed while gapY stays selected", () => {
    const { rerender } = render(
      <Grid data-testid="grid" gapX="lg" gapY="sm" />,
    );
    const grid = screen.getByTestId("grid");
    expect(grid.style.columnGap).toBe("2rem");
    rerender(<Grid data-testid="grid" gapY="sm" />);
    expect(grid.style.columnGap).toBe("24px");
    expect(grid.style.rowGap).toBe("1rem");
  });
});

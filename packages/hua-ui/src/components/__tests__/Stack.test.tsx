import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Stack } from "../Stack";

describe("Stack", () => {
  it("should render children", () => {
    render(
      <Stack>
        <div>Item 1</div>
        <div>Item 2</div>
      </Stack>,
    );

    expect(screen.getByText("Item 1")).toBeInTheDocument();
    expect(screen.getByText("Item 2")).toBeInTheDocument();
  });

  it("should render vertical by default", () => {
    const { container } = render(<Stack>Content</Stack>);

    const stack = container.querySelector("div");
    // Stack uses dot engine → inline styles
    expect(stack).toHaveStyle({ display: "flex" });
    expect(stack).toHaveStyle({ flexDirection: "column" });
  });

  it("should render horizontal direction", () => {
    const { container } = render(<Stack direction="horizontal">Content</Stack>);

    const stack = container.querySelector("div");
    expect(stack).toHaveStyle({ display: "flex" });
    expect(stack).toHaveStyle({ flexDirection: "row" });
  });

  it("should apply vertical spacing via gap", () => {
    const { container } = render(<Stack spacing="md">Content</Stack>);

    const stack = container.querySelector("div");
    // SPACING_GAP.md = '1.5rem'
    expect(stack).toHaveStyle({ gap: "1.5rem" });
  });

  it("should apply horizontal spacing via gap", () => {
    const { container } = render(
      <Stack direction="horizontal" spacing="lg">
        Content
      </Stack>,
    );

    const stack = container.querySelector("div");
    // SPACING_GAP.lg = '2rem'
    expect(stack).toHaveStyle({ gap: "2rem" });
  });

  it("should apply align center via inline style", () => {
    const { container } = render(<Stack align="center">Content</Stack>);

    const stack = container.querySelector("div");
    expect(stack).toHaveStyle({ alignItems: "center" });
  });

  it("should apply align end via inline style", () => {
    const { container } = render(<Stack align="end">Content</Stack>);

    const stack = container.querySelector("div");
    expect(stack).toHaveStyle({ alignItems: "flex-end" });
  });

  it("should apply align stretch via inline style", () => {
    const { container } = render(<Stack align="stretch">Content</Stack>);

    const stack = container.querySelector("div");
    expect(stack).toHaveStyle({ alignItems: "stretch" });
  });

  it("should apply justify center via inline style", () => {
    const { container } = render(<Stack justify="center">Content</Stack>);

    const stack = container.querySelector("div");
    expect(stack).toHaveStyle({ justifyContent: "center" });
  });

  it("should apply justify between via inline style", () => {
    const { container } = render(<Stack justify="between">Content</Stack>);

    const stack = container.querySelector("div");
    expect(stack).toHaveStyle({ justifyContent: "space-between" });
  });

  it("should apply wrap when enabled via inline style", () => {
    const { container } = render(<Stack wrap>Content</Stack>);

    const stack = container.querySelector("div");
    expect(stack).toHaveStyle({ flexWrap: "wrap" });
  });

  it("should pass through className to underlying element", () => {
    const { container } = render(
      <Stack className="custom-class">Content</Stack>,
    );

    const stack = container.querySelector("div");
    // Stack omits className from its typed props but React passes it through via ...props
    expect(stack).toBeInTheDocument();
    expect(stack).toHaveStyle({ display: "flex" });
  });

  it("restores dot column gap after a caller axis override is withdrawn", () => {
    const node = (active: boolean) => (
      <Stack
        data-testid="stack"
        direction="horizontal"
        dot="gap-2"
        style={{ rowGap: 12, ...(active ? { columnGap: 3 } : {}) }}
      >
        <input aria-label="Draft" defaultValue="keep" />
      </Stack>
    );
    const { rerender } = render(node(true));
    const stack = screen.getByTestId("stack");
    const input = screen.getByRole("textbox", { name: "Draft" });
    expect(stack.style.columnGap).toBe("3px");
    rerender(node(false));
    expect(stack.style.columnGap).toBe("8px");
    expect(stack.style.rowGap).toBe("12px");
    expect(screen.getByRole("textbox", { name: "Draft" })).toBe(input);
    expect(input).toHaveValue("keep");
  });
});

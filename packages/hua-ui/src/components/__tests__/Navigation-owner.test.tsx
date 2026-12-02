import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { Navigation } from "../Navigation";

function Example(props: React.ComponentProps<typeof Navigation>) {
  return (
    <Navigation {...props}>
      <div>
        <Navigation.List aria-label="Sections">
          <Navigation.Item value="a">Alpha</Navigation.Item>
          <Navigation.Item value="disabled" disabled>
            Disabled
          </Navigation.Item>
          <Navigation.Item value="b">Beta</Navigation.Item>
        </Navigation.List>
      </div>
      <>
        <Navigation.Content value="a">Alpha panel</Navigation.Content>
        <Navigation.Content value="b">Beta panel</Navigation.Content>
      </>
    </Navigation>
  );
}
describe("Navigation selection owner", () => {
  it("keeps item values through wrappers and joins the selected panel", () => {
    const change = vi.fn();
    render(<Example defaultValue="a" onValueChange={change} />);
    expect(screen.getByRole("tabpanel", { name: "Alpha" })).toHaveTextContent(
      "Alpha panel",
    );
    fireEvent.click(screen.getByRole("tab", { name: "Beta" }));
    expect(change).toHaveBeenCalledExactlyOnceWith("b");
    expect(screen.getByRole("tabpanel", { name: "Beta" })).toHaveTextContent(
      "Beta panel",
    );
    expect(screen.queryByText("Alpha panel")).not.toBeInTheDocument();
  });
  it("skips disabled tabs, wraps and supports Home/End", () => {
    render(<Example defaultValue="a" />);
    const alpha = screen.getByRole("tab", { name: "Alpha" });
    const beta = screen.getByRole("tab", { name: "Beta" });
    fireEvent.keyDown(alpha, { key: "ArrowRight" });
    expect(beta).toHaveFocus();
    expect(beta).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(beta, { key: "Home" });
    expect(alpha).toHaveFocus();
    fireEvent.keyDown(alpha, { key: "ArrowLeft" });
    expect(beta).toHaveFocus();
    fireEvent.keyDown(beta, { key: "End" });
    expect(beta).toHaveFocus();
  });
  it("keeps nested keyboard navigation within its own list and owner", () => {
    const outer = vi.fn(),
      inner = vi.fn();
    render(
      <Navigation defaultValue="outer" onValueChange={outer}>
        <Navigation.List aria-label="Outer">
          <Navigation.Item value="outer">Outer one</Navigation.Item>
          <Navigation.Item value="other">Outer two</Navigation.Item>
          <Navigation defaultValue="inner" onValueChange={inner}>
            <Navigation.List aria-label="Inner">
              <Navigation.Item value="inner">Inner one</Navigation.Item>
              <Navigation.Item value="other">Inner two</Navigation.Item>
            </Navigation.List>
          </Navigation>
        </Navigation.List>
      </Navigation>,
    );
    fireEvent.keyDown(screen.getByRole("tab", { name: "Inner one" }), {
      key: "ArrowRight",
    });
    expect(screen.getByRole("tab", { name: "Inner two" })).toHaveFocus();
    expect(inner).toHaveBeenCalledExactlyOnceWith("other");
    expect(outer).not.toHaveBeenCalled();
  });
  it("preserves controlled refusal and caller cancellation", () => {
    const change = vi.fn();
    const view = render(<Example value="a" onValueChange={change} />);
    fireEvent.click(screen.getByRole("tab", { name: "Beta" }));
    expect(change).toHaveBeenCalledExactlyOnceWith("b");
    expect(screen.getByRole("tabpanel", { name: "Alpha" })).toBeInTheDocument();
    view.rerender(
      <Navigation defaultValue="a" onValueChange={change}>
        <Navigation.List onKeyDown={(e) => e.preventDefault()}>
          <Navigation.Item value="a">Alpha</Navigation.Item>
          <Navigation.Item value="b" onClick={(e) => e.preventDefault()}>
            Beta
          </Navigation.Item>
        </Navigation.List>
      </Navigation>,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Beta" }));
    fireEvent.keyDown(screen.getByRole("tab", { name: "Alpha" }), {
      key: "ArrowRight",
    });
    expect(change).toHaveBeenCalledTimes(1);
  });
  it("keeps empty values distinct from omission and namespaces repeated item values", () => {
    render(
      <>
        <section data-testid="empty">
          <Navigation defaultValue="">
            <Navigation.List>
              <Navigation.Item value="">Empty</Navigation.Item>
              <Navigation.Item value="other">Other</Navigation.Item>
            </Navigation.List>
            <Navigation.Content value="">Empty panel</Navigation.Content>
          </Navigation>
        </section>
        <section data-testid="first">
          <Example />
        </section>
        <section data-testid="second">
          <Example />
        </section>
      </>,
    );
    expect(screen.getByRole("tab", { name: "Empty" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const first = within(screen.getByTestId("first")).getByRole("tab", {
      name: "Alpha",
    });
    const second = within(screen.getByTestId("second")).getByRole("tab", {
      name: "Alpha",
    });
    expect(first).toHaveAttribute("aria-selected", "true");
    expect(first.id).not.toBe(second.id);
    expect(
      document.getElementById(first.getAttribute("aria-controls")!),
    ).toHaveAttribute("aria-labelledby", first.id);
  });
  it("composes local callbacks once and preserves caller style/identity overrides", () => {
    const root = vi.fn(),
      list = vi.fn(),
      focus = vi.fn(),
      blur = vi.fn();
    render(
      <Navigation defaultValue="a" onValueChange={root}>
        <Navigation.List onValueChange={list}>
          <Navigation.Item value="a">Alpha</Navigation.Item>
          <Navigation.Item
            value="b"
            id="custom"
            aria-controls="custom-panel"
            onFocus={focus}
            onBlur={blur}
            dot="bg-red-500"
            style={{ backgroundColor: "rgb(1, 2, 3)" }}
          >
            Beta
          </Navigation.Item>
        </Navigation.List>
        <Navigation.Content
          value="b"
          id="custom-panel"
          aria-labelledby="custom"
        >
          Beta panel
        </Navigation.Content>
      </Navigation>,
    );
    const beta = screen.getByRole("tab", { name: "Beta" });
    fireEvent.focus(beta);
    fireEvent.blur(beta);
    fireEvent.click(beta);
    expect(root).toHaveBeenCalledExactlyOnceWith("b");
    expect(list).toHaveBeenCalledExactlyOnceWith("b");
    expect(focus).toHaveBeenCalledTimes(1);
    expect(blur).toHaveBeenCalledTimes(1);
    expect(beta).toHaveStyle({ backgroundColor: "rgb(1, 2, 3)" });
    expect(screen.getByRole("tabpanel", { name: "Beta" })).toHaveAttribute(
      "id",
      "custom-panel",
    );
  });
});

import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "../Table";
function example(child: React.ReactNode, action?: () => void) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>ID</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow onRowAction={action} aria-label="Open record">
          <TableCell>{child}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}
function mount(child: React.ReactNode, action = vi.fn()) {
  render(example(child, action));
  return action;
}
describe("TableRow descendant input ownership", () => {
  it("retains row Enter/Space and ordinary nested cell clicks", () => {
    const select = mount(<span>Plain cell</span>);
    const tr = screen.getByRole("row", { name: "Open record" });
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(screen.getByRole("cell")).toHaveTextContent("Plain cell");
    expect(tr).toHaveAttribute("tabindex", "0");
    expect(tr).not.toHaveAttribute("role", "button");
    fireEvent.keyDown(tr, { key: "Enter" });
    fireEvent.keyDown(tr, { key: " " });
    fireEvent.click(screen.getByText("Plain cell"));
    expect(select).toHaveBeenCalledTimes(3);
  });
  it.each(["input", "textarea"])("does not cancel %s editing keys", (tag) => {
    const select = mount(React.createElement(tag, { "aria-label": "Editor" }));
    const field = screen.getByLabelText("Editor");
    expect(fireEvent.keyDown(field, { key: " " })).toBe(true);
    expect(fireEvent.keyDown(field, { key: "Enter" })).toBe(true);
    expect(select).not.toHaveBeenCalled();
  });
  it("keeps nested button and label controls separate", () => {
    const action = vi.fn();
    const select = mount(
      <>
        <button type="button" onClick={action}>
          <span>Action</span>
        </button>
        <label>
          Choose
          <input type="checkbox" />
        </label>
      </>,
    );
    fireEvent.click(screen.getByText("Action"));
    fireEvent.click(screen.getByText("Choose"));
    expect(action).toHaveBeenCalledTimes(1);
    expect(select).not.toHaveBeenCalled();
  });
  it("honors cancellation and custom focusable control ownership", () => {
    const select = mount(
      <>
        <span onClick={(e) => e.preventDefault()}>Cancel</span>
        <span tabIndex={0} role="button">
          Custom
        </span>
        <a href="#target">Related</a>
      </>,
    );
    for (const text of ["Cancel", "Custom", "Related"])
      fireEvent.click(screen.getByText(text));
    expect(select).not.toHaveBeenCalled();
  });
  it("leaves a static table without a row action or tab stop", () => {
    const { container } = render(example("Static"));
    const tr = container.querySelector("tbody tr")!;
    expect(tr).not.toHaveAttribute("tabindex");
    expect(tr).not.toHaveAttribute("role", "button");
  });
});

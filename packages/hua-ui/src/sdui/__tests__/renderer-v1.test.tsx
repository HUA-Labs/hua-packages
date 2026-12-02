import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SDUIRenderer } from "../SDUIRenderer";
import type { SDUIPageSchemaV1 } from "../types";

function tokens(...rawValues: string[]) {
  return rawValues.map((raw) => ({
    raw,
    variants: [],
    prefix: "",
    value: raw,
    negative: false,
    important: false,
  }));
}

function ProbeButton(props: Record<string, unknown>) {
  return (
    <button
      data-testid="probe-button"
      data-dot={String(props.dot ?? "")}
      onClick={props.onClick as React.MouseEventHandler<HTMLButtonElement>}
    >
      {props.children as React.ReactNode}
    </button>
  );
}

function ProbeForm(props: Record<string, unknown>) {
  return (
    <form
      data-testid="probe-form"
      data-dot={String(props.dot ?? "")}
      onSubmit={props.onSubmit as React.FormEventHandler<HTMLFormElement>}
    >
      {props.children as React.ReactNode}
    </form>
  );
}

function ProbeInput(props: Record<string, unknown>) {
  return (
    <input
      data-testid="probe-input"
      data-dot={String(props.dot ?? "")}
      onChange={props.onChange as React.ChangeEventHandler<HTMLInputElement>}
    />
  );
}

describe("SDUIRenderer V1 ingestion", () => {
  const components = {
    ProbeButton,
    ProbeForm,
    ProbeInput,
  };

  it("renders canonical V1 style.source through the existing dot prop", () => {
    const schema: SDUIPageSchemaV1 = {
      schemaVersion: "1.0.0",
      id: "page",
      data: { tone: "cyan-500" },
      root: {
        id: "cta",
        type: "ProbeButton",
        style: { source: "px-4 bg-{{ tone }}" },
        children: "Open",
      },
    };

    render(<SDUIRenderer schema={schema} components={components} />);

    expect(screen.getByTestId("probe-button")).toHaveAttribute(
      "data-dot",
      "px-4 bg-cyan-500",
    );
  });

  it("falls back to canonical V1 style.tokens when source is absent", () => {
    const schema: SDUIPageSchemaV1 = {
      schemaVersion: "1.0.0",
      id: "page",
      root: {
        id: "grid",
        type: "ProbeButton",
        style: { tokens: tokens("grid", "grid-cols-3", "gap-4") },
        children: "Grid",
      },
    };

    render(<SDUIRenderer schema={schema} components={components} />);

    expect(screen.getByTestId("probe-button")).toHaveAttribute(
      "data-dot",
      "grid grid-cols-3 gap-4",
    );
  });

  it("preserves inherited typography alignment when requested", () => {
    const schema: SDUIPageSchemaV1 = {
      schemaVersion: "1.0.0",
      id: "page",
      root: {
        id: "intro",
        type: "Box",
        children: [
          {
            id: "title",
            type: "H1",
            props: { align: "inherit" },
            children: "Title",
          },
          {
            id: "subtitle",
            type: "Text",
            props: { align: "inherit" },
            children: "Subtitle",
          },
          { id: "default", type: "Text", children: "Centered by default" },
        ],
      },
    };
    render(<SDUIRenderer schema={schema} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Title" }).style.textAlign,
    ).toBe("");
    expect(screen.getByText("Subtitle").style.textAlign).toBe("");
    expect(screen.getByText("Centered by default").style.textAlign).toBe(
      "center",
    );
  });

  it("maps V1 click and submit events to the existing action handler", () => {
    const onNavigate = vi.fn();
    const onAction = vi.fn();
    const schema: SDUIPageSchemaV1 = {
      schemaVersion: "1.0.0",
      id: "page",
      root: {
        id: "form",
        type: "ProbeForm",
        events: {
          submit: [{ id: "save", type: "api", config: { url: "/api/save" } }],
        },
        children: [
          {
            id: "submit",
            type: "ProbeButton",
            events: {
              click: [
                { id: "next", type: "navigate", config: { path: "/next" } },
              ],
            },
            children: "Submit",
          },
        ],
      },
    };

    render(
      <SDUIRenderer
        schema={schema}
        components={components}
        onAction={onAction}
        onNavigate={onNavigate}
      />,
    );

    fireEvent.click(screen.getByTestId("probe-button"));
    fireEvent.submit(screen.getByTestId("probe-form"));

    expect(onNavigate).toHaveBeenCalledWith("/next");
    expect(onAction).toHaveBeenCalledWith({
      type: "api",
      payload: { url: "/api/save" },
    });
  });

  it("maps V1 change events to the existing custom action path", () => {
    const onAction = vi.fn();
    const schema: SDUIPageSchemaV1 = {
      schemaVersion: "1.0.0",
      id: "page",
      root: {
        id: "input",
        type: "ProbeInput",
        events: {
          change: [
            { id: "changed", type: "custom", config: { name: "field" } },
          ],
        },
      },
    };

    render(
      <SDUIRenderer
        schema={schema}
        components={components}
        onAction={onAction}
      />,
    );

    fireEvent.change(screen.getByTestId("probe-input"), {
      target: { value: "new" },
    });

    expect(onAction).toHaveBeenCalledWith({
      type: "custom",
      payload: { name: "field" },
    });
  });

  it("preserves legacy dot and on compatibility", () => {
    const onNavigate = vi.fn();

    render(
      <SDUIRenderer
        schema={{
          type: "ProbeButton",
          dot: "p-4 bg-{{ tone }}",
          on: { click: { type: "navigate", payload: { path: "/legacy" } } },
          children: "Legacy",
        }}
        components={components}
        data={{ tone: "rose-500" }}
        onNavigate={onNavigate}
      />,
    );

    const button = screen.getByTestId("probe-button");
    expect(button).toHaveAttribute("data-dot", "p-4 bg-rose-500");

    fireEvent.click(button);
    expect(onNavigate).toHaveBeenCalledWith("/legacy");
  });

  it("adapts one non-empty Tooltip string into one keyboard trigger", async () => {
    render(
      <SDUIRenderer
        schema={{
          schemaVersion: "1.0.0",
          id: "tooltip-page",
          root: {
            id: "tooltip",
            type: "Tooltip",
            props: { content: "Keyboard help", delay: 0 },
            children: "Open help",
          },
        }}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Open help" });
    expect(trigger).toHaveAttribute("type", "button");
    expect(trigger).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(trigger.parentElement).not.toHaveAttribute("tabindex");

    act(() => trigger.focus());

    const tooltip = await screen.findByRole("tooltip");
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
    expect(tooltip).toHaveTextContent("Keyboard help");

    fireEvent.keyDown(trigger, { key: "Escape" });

    expect(trigger).toHaveFocus();
    expect(trigger).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    [
      "interactive-array",
      [{ id: "action", type: "Button", children: "Do it" }],
    ],
    [
      "multiple-array",
      [
        { id: "first", type: "Text", children: "First" },
        { id: "second", type: "Text", children: "Second" },
      ],
    ],
  ])("fails closed for %s Tooltip children without throwing", (_, children) => {
    const { container } = render(
      <SDUIRenderer
        schema={{
          schemaVersion: "1.0.0",
          id: "tooltip-page",
          root: {
            id: "tooltip",
            type: "Tooltip",
            props: { content: "Unavailable help" },
            ...(children === undefined ? {} : { children }),
          },
        }}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

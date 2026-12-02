import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SDUIRenderer } from "../SDUIRenderer";
import type { SDUIPageSchemaV1 } from "../types";

function token(raw: string) {
  return {
    raw,
    variants: [],
    prefix: "",
    value: raw,
    negative: false,
    important: false,
  };
}

function page(root: SDUIPageSchemaV1["root"]): SDUIPageSchemaV1 {
  return {
    schemaVersion: "1.1.0",
    id: "renderer-lock",
    data: {
      tone: "cyan-500",
      label: "Schema label",
      items: [{ id: "a", label: "Alpha" }],
    },
    root,
  };
}

function ProbeBox(props: Record<string, unknown>) {
  return (
    <section
      data-testid={String(props["data-testid"] ?? "probe-box")}
      data-dot={String(props.dot ?? "")}
      role={props.role as React.AriaRole | undefined}
      aria-label={props["aria-label"] as string | undefined}
      style={props.style as React.CSSProperties | undefined}
      onClick={props.onClick as React.MouseEventHandler<HTMLElement>}
      onFocus={props.onFocus as React.FocusEventHandler<HTMLElement>}
      onBlur={props.onBlur as React.FocusEventHandler<HTMLElement>}
      onMouseEnter={props.onHover as React.MouseEventHandler<HTMLElement>}
      tabIndex={0}
    >
      {props.children as React.ReactNode}
    </section>
  );
}

function ProbeButton(props: Record<string, unknown>) {
  return (
    <button
      data-testid={String(props["data-testid"] ?? "probe-button")}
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

function ProbeText(props: Record<string, unknown>) {
  return (
    <span
      data-testid={String(props["data-testid"] ?? "probe-text")}
      data-dot={String(props.dot ?? "")}
    >
      {props.children as React.ReactNode}
    </span>
  );
}

const components = {
  ProbeBox,
  ProbeButton,
  ProbeForm,
  ProbeInput,
  ProbeText,
};

describe("SDUIRenderer behavior lock", () => {
  it("keeps V1 style.source ahead of token fallback and resolves runtime data", () => {
    render(
      <SDUIRenderer
        schema={page({
          id: "root",
          type: "ProbeBox",
          style: {
            source: "p-4 bg-{{ tone }}",
            tokens: [token("p-1"), token("bg-rose-500")],
          },
          constraints: {
            role: "region",
            label: "Hero region",
            minTapTarget: 44,
          },
          children: "Hello {{ label }}",
        })}
        components={components}
        data={{ tone: "emerald-500", label: "Runtime label" }}
      />,
    );

    const box = screen.getByTestId("probe-box");
    expect(box).toHaveAttribute("data-dot", "p-4 bg-emerald-500");
    expect(box).toHaveTextContent("Hello Runtime label");
    expect(box).toHaveAttribute("role", "region");
    expect(box).toHaveAttribute("aria-label", "Hero region");
    expect(box).toHaveStyle({ minWidth: "44px", minHeight: "44px" });
  });

  it("falls back to style.tokens[].raw and preserves nested children rendering", () => {
    render(
      <SDUIRenderer
        schema={page({
          id: "root",
          type: "ProbeBox",
          style: { tokens: [token("grid"), token("gap-4")] },
          children: [
            {
              id: "child-a",
              type: "ProbeText",
              props: { "data-testid": "child-a" },
              children: "{{ items.0.label }}",
            },
            {
              id: "child-b",
              type: "ProbeText",
              props: { "data-testid": "child-b" },
              style: { tokens: [token("text-sm"), token("font-medium")] },
              children: "Static",
            },
          ],
        })}
        components={components}
      />,
    );

    expect(screen.getByTestId("probe-box")).toHaveAttribute(
      "data-dot",
      "grid gap-4",
    );
    expect(screen.getByTestId("child-a")).toHaveTextContent("Alpha");
    expect(screen.getByTestId("child-b")).toHaveAttribute(
      "data-dot",
      "text-sm font-medium",
    );
  });

  it("executes mapped click, submit, and change events through the legacy action path", () => {
    const onNavigate = vi.fn();
    const onAction = vi.fn();

    render(
      <SDUIRenderer
        schema={page({
          id: "form",
          type: "ProbeForm",
          events: {
            submit: [{ id: "save", type: "api", config: { url: "/api/save" } }],
          },
          children: [
            {
              id: "button",
              type: "ProbeButton",
              events: {
                click: [
                  {
                    id: "open",
                    type: "navigate",
                    config: { path: "/open" },
                  },
                ],
              },
              children: "Open",
            },
            {
              id: "input",
              type: "ProbeInput",
              events: {
                change: [
                  {
                    id: "change",
                    type: "custom",
                    config: { field: "name" },
                  },
                ],
              },
            },
          ],
        })}
        components={components}
        onAction={onAction}
        onNavigate={onNavigate}
      />,
    );

    fireEvent.click(screen.getByTestId("probe-button"));
    fireEvent.submit(screen.getByTestId("probe-form"));
    fireEvent.change(screen.getByTestId("probe-input"), {
      target: { value: "Ada" },
    });

    expect(onNavigate).toHaveBeenCalledWith("/open");
    expect(onAction).toHaveBeenCalledWith({
      type: "api",
      payload: { url: "/api/save" },
    });
    expect(onAction).toHaveBeenCalledWith({
      type: "custom",
      payload: { field: "name" },
    });
  });

  it("keeps schema-valid but renderer-unmapped events non-executed", () => {
    const onAction = vi.fn();

    render(
      <SDUIRenderer
        schema={page({
          id: "root",
          type: "ProbeBox",
          events: {
            focus: [{ id: "focus", type: "custom", config: { name: "focus" } }],
            blur: [{ id: "blur", type: "custom", config: { name: "blur" } }],
            hover: [{ id: "hover", type: "custom", config: { name: "hover" } }],
            load: [{ id: "load", type: "custom", config: { name: "load" } }],
          },
          children: "Events",
        })}
        components={components}
        onAction={onAction}
      />,
    );

    const box = screen.getByTestId("probe-box");
    fireEvent.focus(box);
    fireEvent.blur(box);
    fireEvent.mouseEnter(box);
    fireEvent.load(box);

    expect(onAction).not.toHaveBeenCalled();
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

  it("fails closed for V1 condition groups and conditional actions", () => {
    const onNavigate = vi.fn();

    render(
      <SDUIRenderer
        schema={page({
          id: "root",
          type: "ProbeBox",
          children: [
            {
              id: "condition-group",
              type: "ProbeText",
              props: { "data-testid": "condition-group" },
              when: {
                rules: [{ field: "enabled", operator: "eq", value: true }],
              },
              children: "Hidden",
            },
            {
              id: "conditional-action",
              type: "ProbeButton",
              events: {
                click: [
                  {
                    id: "conditional",
                    type: "navigate",
                    config: { path: "/conditional" },
                    condition: {
                      rules: [
                        { field: "enabled", operator: "eq", value: true },
                      ],
                    },
                  },
                ],
              },
              children: "Conditional action",
            },
          ],
        })}
        components={components}
        onNavigate={onNavigate}
      />,
    );

    expect(screen.queryByTestId("condition-group")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("probe-button"));
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("renders the current unknown-component fallback instead of throwing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    try {
      render(
        <SDUIRenderer
          schema={page({
            id: "root",
            type: "FuturePanel",
            children: "Unknown",
          })}
          components={components}
        />,
      );

      expect(screen.getByText("Unknown component: FuturePanel")).toBeVisible();
      expect(warn).toHaveBeenCalledWith(
        "[SDUI] Unknown component type: FuturePanel",
      );
    } finally {
      warn.mockRestore();
    }
  });
});

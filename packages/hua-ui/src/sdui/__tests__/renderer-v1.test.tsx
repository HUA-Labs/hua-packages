import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SDUIRenderer, useSDUI } from "../SDUIRenderer";
import type {
  SDUIConditionGroup,
  SDUIConditionRule,
  SDUINode,
  SDUIPageSchemaV1,
} from "../types";

import {
  SDUIRenderer as ExplicitRenderer,
  useSDUI as useExplicitSDUI,
} from "../renderer";
import { Box, Link, Text } from "../hosts";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { renderToStaticMarkup } from "react-dom/server";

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

describe("explicit SDUI registries", () => {
  it("uses only supplied adapters and shares the existing context", () => {
    function Probe() {
      return <output>{String(useSDUI().data.label)}</output>;
    }
    expect(useExplicitSDUI).toBe(useSDUI);

    const schema: SDUIPageSchemaV1 = {
      schemaVersion: "1.1.0",
      id: "explicit",
      data: { label: "Initial" },
      root: {
        id: "root",
        type: "Box",
        children: [
          { id: "title", type: "Text", children: "{{ label }}" },
          { id: "probe", type: "Probe" },
          { id: "missing", type: "Button" },
          { id: "inherited", type: "toString" },
        ],
      },
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const explicit = render(
        <ExplicitRenderer
          schema={schema}
          registry={{ Box, Text, Probe }}
          bindingData={{ label: "Live" }}
        />,
      );
      expect(screen.getAllByText("Live")).toHaveLength(2);
      expect(screen.getByText("Unknown component: Button")).toBeInTheDocument();
      expect(
        screen.getByText("Unknown component: toString"),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      explicit.unmount();

      render(<SDUIRenderer schema={schema} components={{ Probe }} />);
      expect(screen.getByRole("button")).toBeInTheDocument();
      expect(screen.getAllByText("Initial")).toHaveLength(2);
    } finally {
      warn.mockRestore();
    }
  });
});

describe("SDUIRenderer V1 ingestion", () => {
  const components = {
    ProbeButton,
    ProbeForm,
    ProbeInput,
  };

  it("refreshes host bindings without remounting inputs or resetting writable state", () => {
    const schema: SDUIPageSchemaV1 = {
      id: "binding-example",
      schemaVersion: "1.1.0",
      data: { copy: { title: "Initial", field: "Draft" }, selected: "summary" },
      root: {
        id: "page",
        type: "Box",
        children: [
          { id: "title", type: "H2", children: "{{ copy.title }}" },
          {
            id: "draft",
            type: "Input",
            props: { "aria-label": "{{ copy.field }}" },
          },
          {
            id: "selection",
            type: "Text",
            children: "Selected {{ selected }}",
          },
          {
            id: "select",
            type: "Button",
            children: "Select details",
            events: {
              click: [
                {
                  id: "select-details",
                  type: "setState",
                  config: { path: "selected", value: "details" },
                },
              ],
            },
          },
          {
            id: "change-copy",
            type: "Button",
            children: "Change title",
            events: {
              click: [
                {
                  id: "change-title",
                  type: "setState",
                  config: { path: "copy.title", value: "Authored change" },
                },
              ],
            },
          },
        ],
      },
    };
    const view = render(
      <SDUIRenderer
        schema={schema}
        bindingData={{ copy: { title: "Contact", field: "Draft" } }}
      />,
    );
    const draft = screen.getByRole("textbox", { name: "Draft" });
    fireEvent.change(draft, { target: { value: "Keep this message" } });
    fireEvent.click(screen.getByRole("button", { name: "Select details" }));
    fireEvent.click(screen.getByRole("button", { name: "Change title" }));
    expect(
      screen.getByRole("heading", { name: "Contact" }),
    ).toBeInTheDocument();
    act(() => draft.focus());

    view.rerender(
      <SDUIRenderer
        schema={schema}
        data={{ selected: "summary" }}
        bindingData={{ copy: { title: "문의", field: "메시지" } }}
      />,
    );
    expect(screen.getByRole("heading", { name: "문의" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "메시지" })).toBe(draft);
    expect(draft).toHaveValue("Keep this message");
    expect(draft).toHaveFocus();
    expect(screen.getByText("Selected details")).toBeInTheDocument();

    view.rerender(<SDUIRenderer schema={schema} />);
    expect(
      screen.getByRole("heading", { name: "Initial" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Change title" }));
    expect(
      screen.getByRole("heading", { name: "Authored change" }),
    ).toBeInTheDocument();
  });

  it("checks current host ownership for retained setters during child layout effects", () => {
    const schema: SDUIPageSchemaV1 = {
      id: "retained-bindings",
      schemaVersion: "1.1.0",
      data: { copy: { title: "Initial" } },
      root: { id: "probe", type: "BindingProbe" },
    };
    let writeOnCommit: (() => void) | undefined;

    function BindingProbe() {
      const { data, setData } = useSDUI();
      const title = (data.copy as { title: string }).title;
      React.useLayoutEffect(() => {
        writeOnCommit?.();
        writeOnCommit = undefined;
      }, [title]);
      return (
        <>
          <output>{title}</output>
          <button
            onClick={() => {
              writeOnCommit = () => setData("copy.title", "Queued");
            }}
          >
            Queue write
          </button>
        </>
      );
    }

    const components = { BindingProbe };
    const view = render(
      <SDUIRenderer schema={schema} components={components} />,
    );
    const queueWrite = () =>
      fireEvent.click(screen.getByRole("button", { name: "Queue write" }));

    queueWrite();
    view.rerender(
      <SDUIRenderer
        schema={schema}
        components={components}
        bindingData={{ copy: { title: "Host" } }}
      />,
    );
    expect(screen.getByText("Host")).toBeInTheDocument();

    view.rerender(<SDUIRenderer schema={schema} components={components} />);
    expect(screen.getByText("Initial")).toBeInTheDocument();

    view.rerender(
      <SDUIRenderer
        schema={schema}
        components={components}
        bindingData={{ copy: { title: "Host" } }}
      />,
    );
    queueWrite();
    view.rerender(<SDUIRenderer schema={schema} components={components} />);
    expect(screen.getByText("Queued")).toBeInTheDocument();
  });

  it("shows V1 AND and OR branches according to current host and writable data", () => {
    const rules: SDUIConditionRule[] = [
      { field: "selected", operator: "eq", value: "details" },
      { field: "copy.tags", operator: "contains", value: "ready" },
    ];
    const schema: SDUIPageSchemaV1 = {
      schemaVersion: "1.1.0",
      id: "conditions",
      data: { selected: "summary" },
      root: {
        id: "page",
        type: "Box",
        children: [
          {
            id: "details",
            type: "Button",
            children: "Select details",
            events: {
              click: [
                {
                  id: "open",
                  type: "setState",
                  config: { path: "selected", value: "details" },
                },
              ],
            },
          },
          {
            id: "and",
            type: "Text",
            when: { rules },
            children: "Both conditions",
          },
          {
            id: "or",
            type: "Text",
            when: { operator: "or", rules },
            children: "Either condition",
          },
        ],
      },
    };
    const view = render(
      <SDUIRenderer schema={schema} bindingData={{ copy: { tags: [] } }} />,
    );
    expect(screen.queryByText("Both conditions")).not.toBeInTheDocument();
    expect(screen.queryByText("Either condition")).not.toBeInTheDocument();

    view.rerender(
      <SDUIRenderer
        schema={schema}
        bindingData={{ copy: { tags: ["ready"] } }}
      />,
    );
    expect(screen.queryByText("Both conditions")).not.toBeInTheDocument();
    expect(screen.getByText("Either condition")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Select details" }));
    expect(screen.getByText("Both conditions")).toBeInTheDocument();

    view.rerender(
      <SDUIRenderer schema={schema} bindingData={{ copy: { tags: [] } }} />,
    );
    expect(screen.queryByText("Both conditions")).not.toBeInTheDocument();
    expect(screen.getByText("Either condition")).toBeInTheDocument();
  });

  it("evaluates a V1 rules group even when a legacy path is also present", () => {
    const group: SDUIConditionGroup & { path: string } = {
      operator: "or",
      rules: [{ field: "active", operator: "eq", value: true }],
      path: "active",
    };
    const schema: SDUIPageSchemaV1 = {
      id: "mixed",
      schemaVersion: "1.1.0",
      root: { id: "text", type: "Text", when: group, children: "Active" },
    };
    const view = render(
      <SDUIRenderer schema={schema} bindingData={{ active: false }} />,
    );
    expect(screen.queryByText("Active")).not.toBeInTheDocument();
    view.rerender(
      <SDUIRenderer schema={schema} bindingData={{ active: true }} />,
    );
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("evaluates a V1 node's when in its own each item and index scope", () => {
    const schema: SDUIPageSchemaV1 = {
      id: "repeated",
      schemaVersion: "1.1.0",
      data: {
        rows: [
          { id: "a", active: true, label: "Row alpha" },
          { id: "b", active: false, label: "Row beta" },
          { id: "c", active: true, label: "Row gamma" },
        ],
      },
      root: {
        id: "row",
        type: "Text",
        each: { of: "rows", as: "row", indexAs: "position", key: "id" },
        when: {
          rules: [
            { field: "row.active", operator: "eq", value: true },
            { field: "position", operator: "lt", value: 2 },
          ],
        },
        children: "{{ row.label }}",
      },
    };
    render(<SDUIRenderer schema={schema} />);
    expect(screen.getByText("Row alpha")).toBeInTheDocument();
    expect(screen.queryByText("Row beta")).not.toBeInTheDocument();
    expect(screen.queryByText("Row gamma")).not.toBeInTheDocument();
  });

  it("keeps legacy each conditions in the parent scope", () => {
    const schema: SDUINode = {
      type: "Text",
      each: { of: "rows" },
      when: { path: "item.active", operator: "eq", value: true },
      children: "{{ item.label }}",
    };
    render(
      <SDUIRenderer
        schema={schema}
        data={{
          item: { active: true },
          rows: [{ active: false, label: "Legacy row" }],
        }}
      />,
    );
    expect(screen.getByText("Legacy row")).toBeInTheDocument();
  });

  it("applies breakpoint and focus styles to the registered link", () => {
    const schema: SDUIPageSchemaV1 = {
      schemaVersion: "1.1.0",
      id: "studio",
      root: {
        id: "visit",
        type: "Link",
        props: { href: "#hours" },
        children: "Hours",
        style: { source: "px-2 md:px-6 focus:opacity-50" },
      },
    };
    const explicit = <ExplicitRenderer schema={schema} registry={{ Link }} />;
    const markup = renderToStaticMarkup(
      <WebStylesProvider>{explicit}</WebStylesProvider>,
    );
    expect(markup).toContain("@media");
    expect(markup).toContain(":focus");
    const { getByRole } = render(explicit, { wrapper: WebStylesProvider });
    const anchor = getByRole("link", { name: "Hours" });
    expect(anchor.className).toBeTruthy();
    expect(anchor).toHaveAttribute("href", "#hours");

    const inline = renderToStaticMarkup(<SDUIRenderer schema={schema} />);
    expect(inline).not.toContain("@media");
    expect(inline).toContain("padding-left:8px");
  });

  it("keeps an SDUI decorative image and its caller props on the img host", () => {
    const schema: SDUIPageSchemaV1 = {
      schemaVersion: "1.1.0",
      id: "decorative-image",
      root: {
        id: "image",
        type: "Image",
        props: {
          "data-testid": "decoration",
          alt: "",
          className: "editorial-image",
          src: "/decoration.webp",
          style: { width: 180 },
        },
        style: { source: "w-[240px] lg:w-[360px]" },
      },
    };
    render(<SDUIRenderer schema={schema} />);
    const image = screen.getByTestId("decoration");

    expect(image.tagName).toBe("IMG");
    expect(image).toHaveAttribute("alt", "");
    expect(image).toHaveAttribute("src", "/decoration.webp");
    expect(image).toHaveClass("editorial-image");
    expect(image).toHaveStyle({
      width: "180px",
      maxWidth: "100%",
      height: "auto",
    });
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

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

  it("preserves legacy dot, when and on compatibility", () => {
    const onNavigate = vi.fn();

    render(
      <SDUIRenderer
        schema={{
          type: "ProbeButton",
          dot: "p-4 bg-{{ tone }}",
          when: { path: "tone", operator: "eq", value: "rose-500" },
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

describe("SDUI root identity", () => {
  it.each(["id", "key"] as const)(
    "resets only a replaced %s subtree",
    (field) => {
      const view = (identity: string) => {
        const input = { type: "Input", props: { defaultValue: identity } };
        const schema =
          field === "id"
            ? {
                type: "Box",
                id: identity,
                children: [{ ...input, id: "name" }],
              }
            : { type: "Box", key: identity, children: [input] };
        return <SDUIRenderer schema={schema} />;
      };
      const { rerender } = render(view("first"));
      const input = screen.getByRole("textbox");
      fireEvent.change(input, { target: { value: "draft" } });
      rerender(view("first"));
      expect(screen.getByRole("textbox")).toBe(input);
      expect(input).toHaveValue("draft");
      rerender(view("second"));
      expect(screen.getByRole("textbox")).toHaveValue("second");
    },
  );
});

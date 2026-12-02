import { describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "../Accordion";

describe("Accordion", () => {
  it("should render accordion items", () => {
    render(
      <Accordion type="single">
        <AccordionItem value="item1">
          <AccordionTrigger>Item 1</AccordionTrigger>
          <AccordionContent>Content 1</AccordionContent>
        </AccordionItem>
        <AccordionItem value="item2">
          <AccordionTrigger>Item 2</AccordionTrigger>
          <AccordionContent>Content 2</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );

    const triggers = screen.getAllByRole("button");
    expect(triggers).toHaveLength(2);
    expect(screen.getByText("Item 1")).toBeInTheDocument();
    expect(screen.getByText("Item 2")).toBeInTheDocument();
  });

  it("should expand and collapse on click", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });

    render(
      <Accordion type="single">
        <AccordionItem value="item1">
          <AccordionTrigger>Item 1</AccordionTrigger>
          <AccordionContent>Content 1</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );

    const trigger = screen
      .getByText("Item 1")
      .closest("button") as HTMLButtonElement;
    const content = screen.getByText("Content 1").closest('[role="region"]');

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(content).toHaveAttribute("hidden");

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(content).not.toHaveAttribute("hidden");

    await user.click(trigger);

    // In single mode without collapsible, it should stay open
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("should support single mode", async () => {
    const user = userEvent.setup();

    render(
      <Accordion type="single">
        <AccordionItem value="item1">
          <AccordionTrigger>Item 1</AccordionTrigger>
          <AccordionContent>Content 1</AccordionContent>
        </AccordionItem>
        <AccordionItem value="item2">
          <AccordionTrigger>Item 2</AccordionTrigger>
          <AccordionContent>Content 2</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );

    const trigger1 = screen
      .getByText("Item 1")
      .closest("button") as HTMLButtonElement;
    const trigger2 = screen
      .getByText("Item 2")
      .closest("button") as HTMLButtonElement;

    await user.click(trigger1);
    expect(trigger1).toHaveAttribute("aria-expanded", "true");

    await user.click(trigger2);
    expect(trigger1).toHaveAttribute("aria-expanded", "false");
    expect(trigger2).toHaveAttribute("aria-expanded", "true");
  });

  it("should support multiple mode", async () => {
    const user = userEvent.setup();

    render(
      <Accordion type="multiple">
        <AccordionItem value="item1">
          <AccordionTrigger>Item 1</AccordionTrigger>
          <AccordionContent>Content 1</AccordionContent>
        </AccordionItem>
        <AccordionItem value="item2">
          <AccordionTrigger>Item 2</AccordionTrigger>
          <AccordionContent>Content 2</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );

    const trigger1 = screen
      .getByText("Item 1")
      .closest("button") as HTMLButtonElement;
    const trigger2 = screen
      .getByText("Item 2")
      .closest("button") as HTMLButtonElement;

    await user.click(trigger1);
    await user.click(trigger2);

    expect(trigger1).toHaveAttribute("aria-expanded", "true");
    expect(trigger2).toHaveAttribute("aria-expanded", "true");
  });

  it("should support default expanded item", () => {
    render(
      <Accordion type="single" defaultValue="item2">
        <AccordionItem value="item1">
          <AccordionTrigger>Item 1</AccordionTrigger>
          <AccordionContent>Content 1</AccordionContent>
        </AccordionItem>
        <AccordionItem value="item2">
          <AccordionTrigger>Item 2</AccordionTrigger>
          <AccordionContent>Content 2</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );

    const trigger2 = screen
      .getByText("Item 2")
      .closest("button") as HTMLButtonElement;
    expect(trigger2).toHaveAttribute("aria-expanded", "true");
  });

  it("should have proper ARIA attributes", () => {
    render(
      <Accordion type="single" defaultValue="item1">
        <AccordionItem value="item1">
          <AccordionTrigger>Item 1</AccordionTrigger>
          <AccordionContent>Content 1</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );

    const trigger = screen.getByRole("button");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const content = screen.getByRole("region");
    expect(trigger).toHaveAttribute("aria-controls", content.id);
    expect(content).toHaveAttribute("aria-labelledby", trigger.id);
  });

  it("should hide content when collapsed", () => {
    render(
      <Accordion type="single">
        <AccordionItem value="item1">
          <AccordionTrigger>Item 1</AccordionTrigger>
          <AccordionContent>Content 1</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );

    const content = screen.getByText("Content 1").closest('[role="region"]');
    expect(content).toHaveAttribute("hidden");
    expect(content).toHaveStyle({ height: "0px" });
  });

  it("should work in controlled mode", async () => {
    const handleValueChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Accordion type="single" value="item1" onValueChange={handleValueChange}>
        <AccordionItem value="item1">
          <AccordionTrigger>Item 1</AccordionTrigger>
          <AccordionContent>Content 1</AccordionContent>
        </AccordionItem>
        <AccordionItem value="item2">
          <AccordionTrigger>Item 2</AccordionTrigger>
          <AccordionContent>Content 2</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );

    const trigger2 = screen
      .getByText("Item 2")
      .closest("button") as HTMLButtonElement;
    await user.click(trigger2);

    expect(handleValueChange).toHaveBeenCalledWith("item2");
    expect(trigger2).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "Item 1" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("should support collapsible mode", async () => {
    const user = userEvent.setup();

    render(
      <Accordion type="single" collapsible>
        <AccordionItem value="item1">
          <AccordionTrigger>Item 1</AccordionTrigger>
          <AccordionContent>Content 1</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );

    const trigger = screen
      .getByText("Item 1")
      .closest("button") as HTMLButtonElement;

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Accordion owner boundaries", () => {
  it("remeasures open layout and disconnects on close/unmount, ignoring late callbacks", () => {
    const callbacks: (() => void)[] = [];
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          callbacks.push(callback);
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    try {
      const content = (value: string[]) => (
        <Accordion value={value}>
          <AccordionItem value="a">
            <AccordionTrigger>A</AccordionTrigger>
            <AccordionContent>Content</AccordionContent>
          </AccordionItem>
        </Accordion>
      );
      const { rerender, unmount } = render(content(["a"]));
      const region = screen.getByRole("region");
      const inner = region.firstElementChild!;
      Object.defineProperty(inner, "scrollHeight", {
        configurable: true,
        value: 240,
      });
      act(() => callbacks[0]());
      expect(region).toHaveStyle({ height: "240px" });
      expect(observe).toHaveBeenCalledWith(inner);
      rerender(content([]));
      expect(disconnect).toHaveBeenCalledTimes(1);
      act(() => callbacks[0]());
      expect(region).toHaveStyle({ height: "0px" });
      rerender(content(["a"]));
      unmount();
      expect(disconnect).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  const item = (value: string, label: string, disabled = false) => (
    <AccordionItem key={value} value={value} disabled={disabled}>
      <AccordionTrigger>{label}</AccordionTrigger>
      <AccordionContent>{label} details</AccordionContent>
    </AccordionItem>
  );

  it("moves focus in owner DOM order, skipping disabled, without changing expansion", async () => {
    const user = userEvent.setup();
    const callback = vi.fn();
    render(
      <Accordion onValueChange={callback}>
        {item("", "First")}
        {item("off", "Disabled", true)}
        {item('quoted"[]', "Last")}
      </Accordion>,
    );
    const first = screen.getByRole("button", { name: "First" });
    const last = screen.getByRole("button", { name: "Last" });
    first.focus();
    await user.keyboard("{ArrowDown}");
    expect(last).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(first).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(last).toHaveFocus();
    await user.keyboard("{Home}");
    expect(first).toHaveFocus();
    await user.keyboard("{End}");
    expect(last).toHaveFocus();
    expect(callback).not.toHaveBeenCalled();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("composes external key/click once and honors cancellation", async () => {
    const user = userEvent.setup();
    const key = vi.fn();
    const click = vi.fn();
    const { rerender } = render(
      <Accordion onKeyDown={key} collapsible>
        <AccordionItem value="a">
          <AccordionTrigger onClick={click}>A</AccordionTrigger>
          <AccordionContent>A details</AccordionContent>
        </AccordionItem>
        {item("b", "B")}
      </Accordion>,
    );
    screen.getByRole("button", { name: "A" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(key).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "B" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "A" }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("region", { name: "A" })).toBeVisible();
    rerender(
      <Accordion onKeyDown={(e) => e.preventDefault()} collapsible>
        <AccordionItem value="a">
          <AccordionTrigger onClick={(e) => e.preventDefault()}>
            A
          </AccordionTrigger>
          <AccordionContent>A details</AccordionContent>
        </AccordionItem>
        {item("b", "B")}
      </Accordion>,
    );
    screen.getByRole("button", { name: "A" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "A" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "A" }));
    expect(screen.getByRole("region", { name: "A" })).toBeVisible();
  });

  it("does not navigate another nested owner or hijack content controls", async () => {
    const user = userEvent.setup();
    render(
      <Accordion defaultValue="outer">
        <AccordionItem value="outer">
          <AccordionTrigger>Outer</AccordionTrigger>
          <AccordionContent>
            <input aria-label="Input" />
            <Accordion defaultValue="a">
              {item("a", "Inner A")}
              {item("b", "Inner B")}
            </Accordion>
          </AccordionContent>
        </AccordionItem>
        {item("end", "Outer end")}
      </Accordion>,
    );
    screen.getByRole("button", { name: "Inner A" }).focus();
    await user.keyboard("{End}");
    expect(screen.getByRole("button", { name: "Inner B" })).toHaveFocus();
    screen.getByRole("button", { name: "Outer" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "Outer end" })).toHaveFocus();
    screen.getByRole("textbox").focus();
    await user.keyboard("{Home}{End}{ArrowDown}");
    expect(screen.getByRole("textbox")).toHaveFocus();
  });

  it("keeps duplicate values in different instances locally labelled", () => {
    const { container } = render(
      <>
        <Accordion defaultValue="same">{item("same", "First")}</Accordion>
        <Accordion defaultValue="same">{item("same", "Second")}</Accordion>
      </>,
    );
    const ids = Array.from(container.querySelectorAll("[id]")).map(
      (node) => node.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
    for (const name of ["First", "Second"]) {
      const trigger = screen.getByRole("button", { name });
      const content = screen.getByRole("region", { name });
      expect(trigger).toHaveAttribute("aria-controls", content.id);
      expect(content).toHaveAttribute("aria-labelledby", trigger.id);
    }
  });

  it("accepts controlled parent updates and never optimistically changes multiple state", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    const { rerender } = render(
      <Accordion type="multiple" value={["a"]} onValueChange={change}>
        {item("a", "A")}
        {item("b", "B")}
      </Accordion>,
    );
    await user.click(screen.getByRole("button", { name: "B" }));
    expect(change).toHaveBeenCalledWith(["a", "b"]);
    expect(screen.getByRole("button", { name: "B" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    rerender(
      <Accordion type="multiple" value={["b"]} onValueChange={change}>
        {item("a", "A")}
        {item("b", "B")}
      </Accordion>,
    );
    expect(screen.getByRole("button", { name: "A" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByRole("button", { name: "B" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("preserves explicit empty values and changing content, does not submit forms by default", async () => {
    const user = userEvent.setup();
    const submit = vi.fn((e) => e.preventDefault());
    const { rerender } = render(
      <form onSubmit={submit}>
        <Accordion defaultValue="">{item("", "Empty")}</Accordion>
      </form>,
    );
    const trigger = screen.getByRole("button", { name: "Empty" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("type", "button");
    await user.click(trigger);
    expect(submit).not.toHaveBeenCalled();
    rerender(
      <form onSubmit={submit}>
        <Accordion defaultValue="">
          <AccordionItem value="">
            <AccordionTrigger>New long heading</AccordionTrigger>
            <AccordionContent>New details</AccordionContent>
          </AccordionItem>
        </Accordion>
      </form>,
    );
    expect(
      within(
        screen.getByRole("region", { name: "New long heading" }),
      ).getByText("New details"),
    ).toBeVisible();
  });

  it("leaves modified keys and disabled triggers unchanged", () => {
    render(
      <Accordion>
        {item("a", "A")}
        {item("off", "Off", true)}
        {item("b", "B")}
      </Accordion>,
    );
    const first = screen.getByRole("button", { name: "A" });
    first.focus();
    fireEvent.keyDown(first, { key: "End", ctrlKey: true });
    expect(first).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Off" }));
    expect(screen.getByRole("button", { name: "Off" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});

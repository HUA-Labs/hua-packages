import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type Ref, useState } from "react";
import { WebStylesProvider } from "../WebStylesProvider";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../Tabs";

describe("Tabs", () => {
  it("preserves generated Web classes when each tab part receives a caller class", () => {
    const view = (className?: string) => (
      <WebStylesProvider>
        <Tabs
          defaultValue="first"
          className={className}
          dot="md:pt-[57px]"
          data-testid="tabs"
        >
          <TabsList className={className} dot="md:pt-[57px]">
            <TabsTrigger value="first" className={className} dot="md:pt-[57px]">
              First
            </TabsTrigger>
          </TabsList>
          <TabsContent value="first" className={className} dot="md:pt-[57px]">
            Panel
          </TabsContent>
        </Tabs>
      </WebStylesProvider>
    );
    const hosts = () => [
      screen.getByTestId("tabs"),
      screen.getByRole("tablist"),
      screen.getByRole("tab"),
      screen.getByRole("tabpanel"),
    ];
    const { rerender } = render(view());
    const classes = hosts().map((node) => [...node.classList]);

    rerender(view("consumer-tabs"));
    hosts().forEach((node, index) => {
      expect(classes[index].length).toBeGreaterThan(0);
      expect(node).toHaveClass(...classes[index], "consumer-tabs");
    });
  });

  it("keeps a stable list ref and caller mount focus setup across selection and style rerenders", () => {
    const cleanup = vi.fn();
    const listRef = vi.fn((node: HTMLDivElement | null) => {
      if (!node) return;
      node.querySelector<HTMLButtonElement>('button[role="tab"]')?.focus();
      return cleanup;
    });
    function Controlled({ dim = false }: { dim?: boolean }) {
      const [value, setValue] = useState("first");
      return (
        <Tabs value={value} onValueChange={setValue}>
          <TabsList ref={listRef} style={{ opacity: dim ? 0.8 : 1 }}>
            <TabsTrigger value="first">First tab</TabsTrigger>
            <TabsTrigger value="second">Second tab</TabsTrigger>
          </TabsList>
          <TabsContent value="first">First panel</TabsContent>
          <TabsContent value="second">Second panel</TabsContent>
        </Tabs>
      );
    }
    const { rerender, unmount } = render(<Controlled />);
    const list = screen.getByRole("tablist");
    const first = screen.getByRole("tab", { name: "First tab" });
    const second = screen.getByRole("tab", { name: "Second tab" });
    const reveal = vi.fn();
    second.scrollIntoView = reveal;
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(second).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(second);
    expect(reveal).toHaveBeenCalledWith({
      block: "nearest",
      inline: "nearest",
    });
    rerender(<Controlled dim />);
    expect(screen.getByRole("tablist")).toBe(list);
    expect(document.activeElement).toBe(second);
    expect(listRef).toHaveBeenCalledTimes(1);
    expect(listRef).toHaveBeenCalledWith(list);
    expect(cleanup).not.toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("releases a replaced list callback ref and attaches the new ref to the same native node", () => {
    const firstCleanup = vi.fn();
    const secondCleanup = vi.fn();
    const firstRef = vi.fn((node: HTMLDivElement | null) => {
      if (node) return firstCleanup;
    });
    const secondRef = vi.fn((node: HTMLDivElement | null) => {
      if (node) return secondCleanup;
    });
    const view = (ref: Ref<HTMLDivElement>) => (
      <Tabs defaultValue="first">
        <TabsList ref={ref}>
          <TabsTrigger value="first">First</TabsTrigger>
        </TabsList>
        <TabsContent value="first">Panel</TabsContent>
      </Tabs>
    );
    const { rerender, unmount } = render(view(firstRef));
    const list = screen.getByRole("tablist");
    rerender(view(secondRef));
    expect(screen.getByRole("tablist")).toBe(list);
    expect(firstRef).toHaveBeenCalledTimes(1);
    expect(firstCleanup).toHaveBeenCalledTimes(1);
    expect(secondRef).toHaveBeenCalledTimes(1);
    expect(secondRef).toHaveBeenCalledWith(list);
    expect(secondCleanup).not.toHaveBeenCalled();
    unmount();
    expect(secondCleanup).toHaveBeenCalledTimes(1);
  });

  it("should render tabs with list and panels", () => {
    render(
      <Tabs defaultValue="tab1">
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
        <TabsContent value="tab2">Content 2</TabsContent>
      </Tabs>,
    );

    const tabList = screen.getByRole("tablist");
    expect(tabList).toBeInTheDocument();

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(2);
  });

  it("should switch active panel when clicking tabs", async () => {
    const user = userEvent.setup();

    render(
      <Tabs defaultValue="tab1">
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
        <TabsContent value="tab2">Content 2</TabsContent>
      </Tabs>,
    );

    const tab1 = screen.getByRole("tab", { name: "Tab 1" });
    const tab2 = screen.getByRole("tab", { name: "Tab 2" });

    expect(tab1).toHaveAttribute("aria-selected", "true");
    expect(tab2).toHaveAttribute("aria-selected", "false");

    await user.click(tab2);

    expect(tab1).toHaveAttribute("aria-selected", "false");
    expect(tab2).toHaveAttribute("aria-selected", "true");

    const panel2 = screen.getByRole("tabpanel", { hidden: false });
    expect(panel2).toHaveTextContent("Content 2");
  });

  it("should show default active tab", () => {
    render(
      <Tabs defaultValue="tab2">
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
        <TabsContent value="tab2">Content 2</TabsContent>
      </Tabs>,
    );

    const tab2 = screen.getByRole("tab", { name: "Tab 2" });
    expect(tab2).toHaveAttribute("aria-selected", "true");

    const panel = screen.getByRole("tabpanel", { hidden: false });
    expect(panel).toHaveTextContent("Content 2");
  });

  it("should work in controlled mode", async () => {
    const handleValueChange = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <Tabs value="tab1" onValueChange={handleValueChange}>
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
        <TabsContent value="tab2">Content 2</TabsContent>
      </Tabs>,
    );

    const tab2 = screen.getByRole("tab", { name: "Tab 2" });
    await user.click(tab2);

    expect(handleValueChange).toHaveBeenCalledWith("tab2");

    // Simulate parent updating value
    rerender(
      <Tabs value="tab2" onValueChange={handleValueChange}>
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
        <TabsContent value="tab2">Content 2</TabsContent>
      </Tabs>,
    );

    expect(tab2).toHaveAttribute("aria-selected", "true");
  });

  it("should have proper ARIA attributes", () => {
    render(
      <Tabs defaultValue="tab1">
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
      </Tabs>,
    );

    const tabList = screen.getByRole("tablist");
    expect(tabList).toHaveAttribute("aria-orientation", "horizontal");

    const tab = screen.getByRole("tab");
    expect(tab).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    expect(tab).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveAttribute("aria-labelledby", tab.id);
  });

  it("should support different variants", () => {
    const { container } = render(
      <Tabs variant="pills" defaultValue="tab1">
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
      </Tabs>,
    );

    const tabList = container.querySelector('[role="tablist"]') as HTMLElement;
    expect(tabList).toBeTruthy();
    // Tabs now uses inline styles (dot engine); pills variant has a muted background
    expect(tabList.style.backgroundColor).toBeTruthy();
  });

  it("should support keyboard navigation", async () => {
    const user = userEvent.setup();

    render(
      <Tabs defaultValue="tab1">
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          <TabsTrigger value="tab3">Tab 3</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
        <TabsContent value="tab2">Content 2</TabsContent>
        <TabsContent value="tab3">Content 3</TabsContent>
      </Tabs>,
    );

    const tab1 = screen.getByRole("tab", { name: "Tab 1" });
    tab1.focus();

    // Arrow right should move to next tab
    await user.keyboard("{ArrowRight}");
    const tab2 = screen.getByRole("tab", { name: "Tab 2" });
    expect(tab2).toHaveAttribute("aria-selected", "true");
  });

  it("should hide inactive tab panels", () => {
    const { container } = render(
      <Tabs defaultValue="tab1">
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
        <TabsContent value="tab2">Content 2</TabsContent>
      </Tabs>,
    );

    const panel1 = screen.getByText("Content 1").closest('[role="tabpanel"]');
    const panel2 = container.querySelector("[role=tabpanel][hidden]");

    expect(panel1).not.toHaveAttribute("hidden");
    expect(panel2).toBeNull(); // hidden panels are not rendered
  });

  it("keeps IDs and ARIA relationships local to each tabs instance", () => {
    render(
      <>
        {["A", "B"].map((name) => (
          <Tabs key={name} defaultValue="same value">
            <TabsList>
              <TabsTrigger value="same value">{name}</TabsTrigger>
            </TabsList>
            <TabsContent value="same value">{name} panel</TabsContent>
          </Tabs>
        ))}
      </>,
    );
    const tabs = screen.getAllByRole("tab");
    const panels = screen.getAllByRole("tabpanel");
    expect(tabs[0].id).not.toBe(tabs[1].id);
    expect(panels[0].id).not.toBe(panels[1].id);
    for (let index = 0; index < 2; index++) {
      expect(tabs[index].getAttribute("aria-controls")).toBe(panels[index].id);
      expect(panels[index]).toHaveAccessibleName(index === 0 ? "A" : "B");
      expect(tabs[index].id).not.toMatch(/\s/);
    }
  });

  it.each(["horizontal", "vertical"] as const)(
    "skips disabled triggers in %s navigation",
    (orientation) => {
      const change = vi.fn();
      render(
        <Tabs
          defaultValue="first"
          orientation={orientation}
          onValueChange={change}
        >
          <TabsList>
            <TabsTrigger value="first">First</TabsTrigger>
            <TabsTrigger value="disabled" disabled>
              Disabled
            </TabsTrigger>
            <TabsTrigger value={'last"[]'}>Last</TabsTrigger>
          </TabsList>
          <TabsContent value="first">First panel</TabsContent>
          <TabsContent value={'last"[]'}>Last panel</TabsContent>
        </Tabs>,
      );
      const first = screen.getByRole("tab", { name: "First" });
      const last = screen.getByRole("tab", { name: "Last" });
      first.focus();
      fireEvent.keyDown(first, {
        key: orientation === "horizontal" ? "ArrowRight" : "ArrowDown",
      });
      expect(last).toHaveFocus();
      expect(last).toHaveAttribute("aria-selected", "true");
      expect(change).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(last, { key: "Home" });
      expect(first).toHaveFocus();
      fireEvent.keyDown(first, { key: "End" });
      expect(last).toHaveFocus();
      expect(change).not.toHaveBeenCalledWith("disabled");
    },
  );

  it("composes click/key/focus/blur callbacks and honors prevented activation", async () => {
    const change = vi.fn(),
      click = vi.fn(),
      key = vi.fn(),
      focus = vi.fn(),
      blur = vi.fn();
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="a" onValueChange={change}>
        <TabsList onKeyDown={key}>
          <TabsTrigger value="a" onFocus={focus} onBlur={blur}>
            A
          </TabsTrigger>
          <TabsTrigger value="b" onClick={click}>
            B
          </TabsTrigger>
          <TabsTrigger value="c" onClick={(event) => event.preventDefault()}>
            C
          </TabsTrigger>
        </TabsList>
        <TabsContent value="a">A panel</TabsContent>
        <TabsContent value="b">B panel</TabsContent>
      </Tabs>,
    );
    const a = screen.getByRole("tab", { name: "A" }),
      b = screen.getByRole("tab", { name: "B" });
    await user.click(a);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(a.style.boxShadow).not.toContain("var(--color-ring)");
    expect(a.closest('[role="tablist"]')).toHaveStyle({
      justifyContent: "safe center",
    });
    change.mockClear();
    await user.keyboard("{ArrowRight}");
    expect(key).toHaveBeenCalledTimes(1);
    expect(blur).toHaveBeenCalledTimes(1);
    expect(b).toHaveFocus();
    expect(change).toHaveBeenCalledExactlyOnceWith("b");
    await user.click(a);
    change.mockClear();
    await user.click(b);
    expect(click).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledExactlyOnceWith("b");
    await user.click(screen.getByRole("tab", { name: "C" }));
    expect(change).toHaveBeenCalledTimes(1);
  });

  it("keeps controlled selection, supports empty values and respects key cancellation", () => {
    const change = vi.fn();
    render(
      <Tabs value="" onValueChange={change}>
        <TabsList
          onKeyDown={(event) => {
            if (event.key === "End") event.preventDefault();
          }}
        >
          <TabsTrigger value="">Empty</TabsTrigger>
          <TabsTrigger value="other">Other</TabsTrigger>
        </TabsList>
        <TabsContent value="">Empty panel</TabsContent>
      </Tabs>,
    );
    const empty = screen.getByRole("tab", { name: "Empty" }),
      other = screen.getByRole("tab", { name: "Other" });
    empty.focus();
    fireEvent.keyDown(empty, { key: "End" });
    expect(empty).toHaveFocus();
    expect(change).not.toHaveBeenCalled();
    fireEvent.keyDown(empty, { key: "ArrowRight" });
    expect(other).toHaveFocus();
    expect(change).toHaveBeenCalledExactlyOnceWith("other");
    expect(empty).toHaveAttribute("aria-selected", "true");
    expect(other).toHaveAttribute("aria-selected", "false");
  });

  it("provides one keyboard entry with no selected value while preserving explicit tabIndex", () => {
    render(
      <Tabs>
        <TabsList>
          <TabsTrigger value="disabled" disabled>
            Disabled
          </TabsTrigger>
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b" tabIndex={-1}>
            B
          </TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    expect(screen.getByRole("tab", { name: "A" })).toHaveAttribute(
      "tabindex",
      "0",
    );
    expect(screen.getByRole("tab", { name: "Disabled" })).toHaveAttribute(
      "tabindex",
      "-1",
    );
    expect(screen.getByRole("tab", { name: "B" })).toHaveAttribute(
      "tabindex",
      "-1",
    );
    expect(
      screen
        .getAllByRole("tab")
        .some((tab) => tab.getAttribute("aria-selected") === "true"),
    ).toBe(false);
  });

  it("distinguishes an omitted selection from an explicitly selected empty value", () => {
    render(
      <Tabs>
        <TabsList>
          <TabsTrigger value="">Empty key</TabsTrigger>
        </TabsList>
        <TabsContent value="">Not selected yet</TabsContent>
      </Tabs>,
    );
    expect(screen.getByRole("tab")).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tab")).toHaveAttribute("tabindex", "0");
    expect(screen.queryByRole("tabpanel")).toBeNull();
  });
});

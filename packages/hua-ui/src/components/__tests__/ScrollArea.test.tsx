import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { ScrollArea, ScrollBar } from "../ScrollArea";

describe("ScrollArea", () => {
  it("should render children", () => {
    render(<ScrollArea>Scroll content</ScrollArea>);

    expect(screen.getByText("Scroll content")).toBeInTheDocument();
  });

  it("should apply vertical orientation by default", () => {
    const { container } = render(<ScrollArea>Content</ScrollArea>);

    const area = container.firstChild as HTMLElement;
    // dot('overflow-y-auto overflow-x-hidden') → { overflowY: 'auto', overflowX: 'hidden' }
    expect(area).toHaveStyle({ overflowY: "auto", overflowX: "hidden" });
  });

  it("should apply horizontal orientation", () => {
    const { container } = render(
      <ScrollArea orientation="horizontal">Content</ScrollArea>,
    );

    const area = container.firstChild as HTMLElement;
    // dot('overflow-x-auto overflow-y-hidden') → { overflowX: 'auto', overflowY: 'hidden' }
    expect(area).toHaveStyle({ overflowX: "auto", overflowY: "hidden" });
  });

  it("should apply both orientation", () => {
    const { container } = render(
      <ScrollArea orientation="both">Content</ScrollArea>,
    );

    const area = container.firstChild as HTMLElement;
    // dot('overflow-auto') → { overflow: 'auto' }
    expect(area).toHaveStyle({ overflow: "auto" });
  });

  it("shows native scrollbar on hover while composing caller handlers", () => {
    const entered = vi.fn();
    const { getByRole } = render(
      <ScrollArea role="region" onMouseEnter={entered}>
        Content
      </ScrollArea>,
    );
    const area = getByRole("region");
    expect(area.style.scrollbarWidth).toBe("none");
    fireEvent.mouseEnter(area);
    expect(area.style.scrollbarWidth).toBe("thin");
    expect(entered).toHaveBeenCalledTimes(1);
  });

  it("cancels a pending leave hide when the pointer returns", () => {
    vi.useFakeTimers();
    try {
      const { getByRole } = render(
        <ScrollArea role="region" scrollHideDelay={100}>
          Content
        </ScrollArea>,
      );
      const area = getByRole("region");
      fireEvent.mouseEnter(area);
      fireEvent.mouseLeave(area);
      act(() => vi.advanceTimersByTime(50));
      fireEvent.mouseEnter(area);
      act(() => vi.advanceTimersByTime(100));
      expect(area.style.scrollbarWidth).toBe("thin");
      fireEvent.mouseLeave(area);
      act(() => vi.advanceTimersByTime(100));
      expect(area.style.scrollbarWidth).toBe("none");
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps always and auto native scrollbar availability without hover", () => {
    const { getByRole, rerender } = render(
      <ScrollArea role="region" type="always">
        Content
      </ScrollArea>,
    );
    expect(getByRole("region").style.scrollbarWidth).toBe("thin");
    rerender(
      <ScrollArea role="region" type="auto">
        Content
      </ScrollArea>,
    );
    expect(getByRole("region").style.scrollbarWidth).toBe("thin");
  });

  it("shows on native scroll, composes callbacks and hides after the last scroll", () => {
    vi.useFakeTimers();
    try {
      const scrolled = vi.fn();
      const { getByRole } = render(
        <ScrollArea
          role="region"
          type="scroll"
          scrollHideDelay={100}
          onScroll={scrolled}
        >
          Content
        </ScrollArea>,
      );
      const area = getByRole("region");
      expect(area.style.scrollbarWidth).toBe("none");
      fireEvent.scroll(area);
      expect(area.style.scrollbarWidth).toBe("thin");
      act(() => vi.advanceTimersByTime(50));
      fireEvent.scroll(area);
      act(() => vi.advanceTimersByTime(50));
      expect(area.style.scrollbarWidth).toBe("thin");
      act(() => vi.advanceTimersByTime(50));
      expect(area.style.scrollbarWidth).toBe("none");
      expect(scrolled).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("cancels old policy timers on type change and unmount", () => {
    vi.useFakeTimers();
    try {
      const { getByRole, rerender, unmount } = render(
        <ScrollArea role="region" scrollHideDelay={100}>
          Content
        </ScrollArea>,
      );
      fireEvent.mouseEnter(getByRole("region"));
      fireEvent.mouseLeave(getByRole("region"));
      expect(vi.getTimerCount()).toBe(1);
      rerender(
        <ScrollArea role="region" type="always" scrollHideDelay={100}>
          Content
        </ScrollArea>,
      );
      act(() => vi.advanceTimersByTime(100));
      expect(getByRole("region").style.scrollbarWidth).toBe("thin");
      rerender(
        <ScrollArea role="region" type="scroll" scrollHideDelay={100}>
          Content
        </ScrollArea>,
      );
      fireEvent.scroll(getByRole("region"));
      expect(vi.getTimerCount()).toBe(1);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("should apply custom dot prop", () => {
    const { container } = render(<ScrollArea dot="p-4">Content</ScrollArea>);

    const area = container.firstChild as HTMLElement;
    // dot('p-4') → { padding: '16px' }
    expect(area).toHaveStyle({ padding: "16px" });
  });
});

describe("ScrollBar", () => {
  it("should render vertical scrollbar by default", () => {
    const { container } = render(<ScrollBar />);

    const bar = container.firstChild as HTMLElement;
    // dot('h-full w-2.5 ...') → { height: '100%', width: '10px' }
    expect(bar).toHaveStyle({ height: "100%", width: "10px" });
  });

  it("should render horizontal scrollbar", () => {
    const { container } = render(<ScrollBar orientation="horizontal" />);

    const bar = container.firstChild as HTMLElement;
    // dot('h-2.5 flex-col ...') → { height: '10px', flexDirection: 'column' }
    expect(bar).toHaveStyle({ height: "10px", flexDirection: "column" });
  });

  it("should apply custom dot prop", () => {
    const { container } = render(<ScrollBar dot="opacity-50" />);

    const bar = container.firstChild as HTMLElement;
    // dot('opacity-50') → { opacity: '0.5' }
    expect(bar).toHaveStyle({ opacity: "0.5" });
  });
});

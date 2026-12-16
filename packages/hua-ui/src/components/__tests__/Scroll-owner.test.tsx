import React, { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ScrollIndicator } from "../ScrollIndicator";
import { ScrollProgress } from "../ScrollProgress";
import { ScrollToTop } from "../ScrollToTop";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("scroll component owner boundaries", () => {
  it("uses its own wrapper for next sibling without requiring an external ref", () => {
    const { container } = render(
      <>
        <ScrollIndicator animated={false} autoHide={false} />
        <section>Target</section>
      </>,
    );
    const scroll = vi.fn();
    container.querySelector("section")!.scrollIntoView = scroll;
    fireEvent.click(screen.getByRole("button"));
    expect(scroll).toHaveBeenCalledExactlyOnceWith({ behavior: "smooth" });
  });
  it("composes callback cleanup and object refs without using either as the owner", () => {
    const cleanup = vi.fn();
    const callback = vi.fn((_node: HTMLDivElement | null) => cleanup);
    const view = render(
      <ScrollIndicator ref={callback} animated={false} autoHide={false} />,
    );
    expect(callback.mock.calls[0][0]).toBe(view.container.firstElementChild);
    view.unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    const ref = createRef<HTMLDivElement>();
    const second = render(
      <ScrollIndicator ref={ref} animated={false} autoHide={false} />,
    );
    expect(ref.current).toBe(second.container.firstElementChild);
    second.unmount();
    expect(ref.current).toBeNull();
  });
  it("returns immediately when autoHide is disabled after becoming hidden", () => {
    vi.stubGlobal("scrollY", 300);
    const view = render(<ScrollIndicator animated={false} />);
    expect(screen.queryByRole("button")).toBeNull();
    view.rerender(<ScrollIndicator animated={false} autoHide={false} />);
    expect(screen.getByRole("button")).toBeInTheDocument();
  });
  it("uses explicit target and safely ignores a missing target", () => {
    const { rerender } = render(
      <>
        <ScrollIndicator targetId="target" animated={false} autoHide={false} />
        <section id="target">Target</section>
      </>,
    );
    const scroll = vi.fn();
    document.getElementById("target")!.scrollIntoView = scroll;
    fireEvent.click(screen.getByRole("button"));
    expect(scroll).toHaveBeenCalledTimes(1);
    rerender(
      <ScrollIndicator targetId="missing" animated={false} autoHide={false} />,
    );
    expect(() => fireEvent.click(screen.getByRole("button"))).not.toThrow();
  });
  it("measures updated document bounds and disconnects the content observer", () => {
    vi.stubGlobal("scrollY", 400);
    vi.stubGlobal("innerHeight", 500);
    let height = 1500;
    vi.spyOn(
      document.documentElement,
      "scrollHeight",
      "get",
    ).mockImplementation(() => height);
    let notify = () => {};
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(fn: () => void) {
          notify = fn;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    const view = render(
      <ScrollProgress
        animated={false}
        showPercentage
        aria-label="Reading position"
      />,
    );
    const bar = screen.getByRole("progressbar", { name: "Reading position" });
    expect(bar).toHaveAttribute("aria-valuenow", "40");
    expect((bar.children[1] as HTMLElement).style.transitionDuration).toBe("");
    height = 2500;
    act(() => notify());
    expect(bar).toHaveAttribute("aria-valuenow", "20");
    expect(observe).toHaveBeenCalledWith(document.documentElement);
    expect(observe).toHaveBeenCalledWith(document.body);
    view.unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
  it("clamps page overscroll and supports an external accessible label", () => {
    vi.stubGlobal("scrollY", -50);
    vi.stubGlobal("innerHeight", 500);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
      1000,
    );
    render(
      <>
        <span id="reading">Document position</span>
        <ScrollProgress aria-labelledby="reading" />
      </>,
    );
    const bar = screen.getByRole("progressbar", { name: "Document position" });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    vi.stubGlobal("scrollY", 600);
    fireEvent.scroll(window);
    expect(bar).toHaveAttribute("aria-valuenow", "100");
  });
  it("composes top-click callback once and never submits the ancestor form", () => {
    vi.stubGlobal("pageYOffset", 500);
    const scroll = vi.fn();
    vi.stubGlobal("scrollTo", scroll);
    const click = vi.fn();
    const submit = vi.fn();
    render(
      <form onSubmit={submit}>
        <ScrollToTop onClick={click} smooth={false} />
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Scroll to top" }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledExactlyOnceWith(0, 0);
    expect(submit).not.toHaveBeenCalled();
  });
  it("honors click cancellation before scrolling", () => {
    vi.stubGlobal("pageYOffset", 500);
    const scroll = vi.fn();
    vi.stubGlobal("scrollTo", scroll);
    render(<ScrollToTop onClick={(event) => event.preventDefault()} />);
    fireEvent.click(screen.getByRole("button", { name: "Scroll to top" }));
    expect(scroll).not.toHaveBeenCalled();
  });
  it("excludes the visually hidden top control from Tab and accessible navigation", () => {
    vi.stubGlobal("pageYOffset", 0);
    render(<ScrollToTop tabIndex={2} />);
    const button = screen.getByLabelText("Scroll to top");
    expect(button).toHaveAttribute("tabindex", "-1");
    expect(screen.queryByRole("button")).toBeNull();
    vi.stubGlobal("pageYOffset", 500);
    fireEvent.scroll(window);
    expect(button).toHaveAttribute("tabindex", "2");
    expect(screen.getByRole("button")).toBe(button);
  });
});

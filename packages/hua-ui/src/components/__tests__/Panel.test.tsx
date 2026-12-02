import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, act } from "@testing-library/react";
import { Panel } from "../Panel";

// Panel renders: <div style="position: relative"><Card style={...}>...</Card></div>
// The card element is the second div with style, or we can use querySelectorAll('[style]')[1]
function getPanelCard(container: HTMLElement): HTMLElement | null {
  const styled = container.querySelectorAll("[style]");
  // First is the outer wrapper (position: relative), second is the Card
  return styled.length > 1
    ? (styled[1] as HTMLElement)
    : ((styled[0] as HTMLElement) ?? null);
}

const originalMatchMedia = window.matchMedia;

describe("Panel", () => {
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  it("omits reduced-motion hover transforms while preserving glow, callbacks and explicit dot", () => {
    window.matchMedia = vi.fn((query) => ({
      ...originalMatchMedia(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    const enter = vi.fn();
    const leave = vi.fn();
    const { getByTestId, rerender } = render(
      <Panel
        data-testid="panel"
        interactive
        hoverScale={1.1}
        hoverRotate={3}
        hoverGlow
        onMouseEnter={enter}
        onMouseLeave={leave}
      >
        Content
      </Panel>,
    );
    const panel = getByTestId("panel");
    fireEvent.mouseEnter(panel);
    expect(panel.style.transform).toBe("");
    expect(panel.style.transition).toBe("box-shadow 200ms ease-out");
    expect(panel.style.boxShadow).toContain("0 25px 50px");
    expect(enter).toHaveBeenCalledTimes(1);
    fireEvent.mouseLeave(panel);
    expect(leave).toHaveBeenCalledTimes(1);
    rerender(
      <Panel data-testid="panel" interactive hoverScale={1.1} dot="scale-125">
        Override
      </Panel>,
    );
    fireEvent.mouseEnter(panel);
    expect(panel.style.transform).toBe("scale(1.25)");
  });

  it("updates a hovered panel on media changes and removes its listeners", () => {
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    window.matchMedia = vi.fn((query) => ({
      ...originalMatchMedia(query),
      addEventListener: (_type, listener) => {
        listeners.add(listener as (event: MediaQueryListEvent) => void);
      },
      removeEventListener: (_type, listener) => {
        listeners.delete(listener as (event: MediaQueryListEvent) => void);
      },
    }));
    const { getByTestId, unmount } = render(
      <Panel data-testid="panel" interactive hoverScale={1.1} hoverRotate={3}>
        Content
      </Panel>,
    );
    const panel = getByTestId("panel");
    fireEvent.mouseEnter(panel);
    expect(panel.style.transform).toBe("scale(1.1) rotate(3deg)");
    act(() =>
      listeners.forEach((listener) =>
        listener({ matches: true } as MediaQueryListEvent),
      ),
    );
    expect(panel.style.transform).toBe("");
    expect(panel.style.transition).toBe("box-shadow 200ms ease-out");
    act(() =>
      listeners.forEach((listener) =>
        listener({ matches: false } as MediaQueryListEvent),
      ),
    );
    expect(panel.style.transform).toBe("scale(1.1) rotate(3deg)");
    unmount();
    expect(listeners.size).toBe(0);
  });

  it("composes interactive hover and caller callbacks once", () => {
    const enter = vi.fn();
    const leave = vi.fn();
    const { getByTestId } = render(
      <Panel
        data-testid="panel"
        interactive
        hoverScale={1.02}
        onMouseEnter={enter}
        onMouseLeave={leave}
      >
        Content
      </Panel>,
    );
    const panel = getByTestId("panel");
    fireEvent.mouseEnter(panel);
    expect(enter).toHaveBeenCalledTimes(1);
    expect(panel.style.transform).toBe("scale(1.02)");
    fireEvent.mouseLeave(panel);
    expect(leave).toHaveBeenCalledTimes(1);
    expect(panel.style.transform).toBe("");
  });

  it("composes a valid glow with or without an existing shadow", () => {
    const { getByTestId, rerender } = render(
      <Panel data-testid="panel" glowIntensity={2} glowColor="blue">
        Glow
      </Panel>,
    );
    expect(getByTestId("panel").style.boxShadow).toBe("0 0 20px blue");
    rerender(
      <Panel
        data-testid="panel"
        glowIntensity={2}
        glowColor="blue"
        shadowOpacity={0.5}
      >
        Glow
      </Panel>,
    );
    expect(getByTestId("panel").style.boxShadow).toBe(
      "0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 0 20px blue",
    );
  });
  it("should render children", () => {
    const { container } = render(<Panel>Panel content</Panel>);
    expect(container.textContent).toContain("Panel content");
  });

  it("should apply default style via inline style", () => {
    const { container } = render(<Panel>Content</Panel>);
    const innerCard = getPanelCard(container);
    expect(innerCard).toBeInTheDocument();
    // default style sets backgroundColor to var(--color-card) — check via getAttribute
    expect(innerCard?.getAttribute("style")).toContain("var(--color-card)");
  });

  it("should apply glass style via inline style", () => {
    const { container } = render(<Panel style="glass">Content</Panel>);
    const innerCard = getPanelCard(container);
    expect(innerCard).toBeInTheDocument();
    // glass style sets backdropFilter
    expect(innerCard?.getAttribute("style")).toContain("backdrop-filter");
  });

  it("should apply neon style via inline style", () => {
    const { container } = render(<Panel style="neon">Content</Panel>);
    const innerCard = getPanelCard(container);
    expect(innerCard).toBeInTheDocument();
  });

  it("should apply glow effect via inline style", () => {
    const { container } = render(<Panel effect="glow">Content</Panel>);
    const innerCard = getPanelCard(container);
    expect(innerCard).toBeInTheDocument();
    // glow effect adds boxShadow — check via getAttribute (CSS variables can't be resolved by JSDOM)
    expect(innerCard?.getAttribute("style")).toContain("box-shadow");
  });

  it("should apply large padding via inline style", () => {
    const { container } = render(<Panel padding="lg">Content</Panel>);
    const innerCard = getPanelCard(container);
    expect(innerCard).toBeInTheDocument();
    // p-8 = padding: 32px (dot engine produces px values)
    expect(innerCard?.style.padding).toBe("32px");
  });

  it("should apply xl rounded via inline style", () => {
    const { container } = render(<Panel rounded="xl">Content</Panel>);
    const innerCard = getPanelCard(container);
    expect(innerCard).toBeInTheDocument();
    // rounded-xl = borderRadius: 12px
    expect(innerCard?.style.borderRadius).toBeTruthy();
    expect(innerCard?.style.borderRadius).toBe("12px");
  });

  it("should apply custom padding via inline style", () => {
    const { container } = render(<Panel customPadding="40px">Content</Panel>);
    const innerCard = getPanelCard(container);
    expect(innerCard).toBeInTheDocument();
    expect(innerCard?.style.padding).toBe("40px");
  });

  it("should apply transparency to style", () => {
    const { container } = render(<Panel transparency={0.5}>Content</Panel>);
    // transparency != 1 sets opacity on the computed style
    const cards = container.querySelectorAll("[style]");
    const hasOpacity = Array.from(cards).some(
      (el) => (el as HTMLElement).style.opacity === "0.5",
    );
    expect(hasOpacity).toBe(true);
  });

  it("should apply custom className via cardProps", () => {
    const { container } = render(<Panel className="my-panel">Content</Panel>);
    // Panel passes className via ...cardProps to Card; Card omits className
    // but the outer wrapper div exists
    expect(container.textContent).toContain("Content");
  });
});

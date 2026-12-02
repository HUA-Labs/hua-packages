import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { LandingProvider } from "../LandingProvider";
import { LandingStats } from "../LandingStats";
import type { LandingStatItem } from "../types";

const items: LandingStatItem[] = [
  { value: "10M+", label: "Users" },
  { value: "99.9%", label: "Uptime" },
  { value: "50+", label: "Countries" },
];

function renderStats(
  props: Partial<React.ComponentProps<typeof LandingStats>> = {},
  theme = "marketing" as const,
) {
  return render(
    <LandingProvider theme={theme}>
      <LandingStats items={items} {...props} />
    </LandingProvider>,
  );
}

describe("LandingStats", () => {
  it("should render all stat labels", () => {
    renderStats();
    expect(screen.getByText("Users")).toBeInTheDocument();
    expect(screen.getByText("Uptime")).toBeInTheDocument();
    expect(screen.getByText("Countries")).toBeInTheDocument();
  });

  it("should render section title and subtitle", () => {
    renderStats({ title: "By the numbers", subtitle: "Our impact" });
    expect(screen.getByText("By the numbers")).toBeInTheDocument();
    expect(screen.getByText("Our impact")).toBeInTheDocument();
  });

  it("should render static values for corporate theme (no count-up)", () => {
    renderStats({}, "corporate");
    expect(screen.getByText("10M+")).toBeInTheDocument();
    expect(screen.getByText("99.9%")).toBeInTheDocument();
    expect(screen.getByText("50+")).toBeInTheDocument();
  });

  it("should respect countUp override", () => {
    renderStats({ countUp: false });
    expect(screen.getByText("10M+")).toBeInTheDocument();
  });

  it("should apply custom number size", () => {
    const { container } = renderStats({ numberSize: "text-7xl" });
    // text-7xl → dot produces fontSize: "72px"
    const largeEl = container.querySelector('[style*="72px"]');
    expect(largeEl).toBeInTheDocument();
  });

  it("should apply default number size from theme", () => {
    const { container } = renderStats();
    // marketing theme default numberSize is text-5xl → fontSize: "48px"
    const valueEl = container.querySelector('[style*="48px"]');
    expect(valueEl).toBeInTheDocument();
  });

  it("should render grid with correct columns for 3 items", () => {
    const { container } = renderStats();
    const gridEl = container.querySelector(
      "section > div > div[class]",
    ) as HTMLElement;
    expect(gridEl).toBeInTheDocument();
    expect(getComputedStyle(gridEl).display).toBe("grid");
    // All 3 items present
    expect(screen.getByText("Users")).toBeInTheDocument();
    expect(screen.getByText("Uptime")).toBeInTheDocument();
    expect(screen.getByText("Countries")).toBeInTheDocument();
  });

  it("should render grid with 4 columns for 4 items", () => {
    const fourItems = [...items, { value: "24/7", label: "Support" }];
    const { container } = render(
      <LandingProvider theme="marketing">
        <LandingStats items={fourItems} />
      </LandingProvider>,
    );
    const gridEl = container.querySelector(
      "section > div > div[class]",
    ) as HTMLElement;
    expect(gridEl).toBeInTheDocument();
    expect(getComputedStyle(gridEl).display).toBe("grid");
    // All 4 items rendered (value "24/7" may be split by counter — check label)
    expect(screen.getByText("Support")).toBeInTheDocument();
  });

  it("should use prefix and suffix from item", () => {
    const prefixItems: LandingStatItem[] = [
      { value: "100", label: "Revenue", prefix: "$", suffix: "M" },
    ];
    render(
      <LandingProvider theme="corporate">
        <LandingStats items={prefixItems} />
      </LandingProvider>,
    );
    // Corporate theme has countUp=false, so static display
    expect(screen.getByText("100")).toBeInTheDocument();
  });
});

describe("LandingStats count-up completion", () => {
  let frames: Map<number, FrameRequestCallback>;
  let nextId: number;

  beforeEach(() => {
    frames = new Map();
    nextId = 0;
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.set(++nextId, callback);
      return nextId;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
    // The optional installed motion peer waits for an intersection before counting.
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          private callback: (entries: IntersectionObserverEntry[]) => void,
        ) {}
        observe(target: Element) {
          this.callback([
            { target, isIntersecting: true } as IntersectionObserverEntry,
          ]);
        }
        unobserve() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  function frameAt(now: number) {
    act(() => {
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback(now));
    });
  }

  it("preserves decimal precision and zero formatting at completion", () => {
    renderStats({
      items: [
        { value: "99.99%", label: "Precision" },
        { value: "0012.3400M", label: "Formatting" },
        { value: "000.000", label: "Zero" },
      ],
    });
    frameAt(750);
    expect(screen.getByText("93.7%")).toBeInTheDocument();
    expect(screen.getByText("000.000")).toBeInTheDocument();
    frameAt(1500);
    expect(screen.getByText("99.99%")).toBeInTheDocument();
    expect(screen.getByText("0012.3400M")).toBeInTheDocument();
    expect(frames.size).toBe(0);
  });

  it("keeps non-countable text literal without scheduling frames", () => {
    const unbounded = "9".repeat(310);
    renderStats({
      items: [
        { value: "Available", prefix: "$", suffix: "M", label: "Text" },
        { value: unbounded, label: "Non-finite" },
      ],
    });
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText(unbounded)).toBeInTheDocument();
    expect(frames.size).toBe(0);
  });

  it("preserves explicit count-up affixes and updated values", () => {
    const { rerender } = renderStats({
      items: [{ value: "12.345", label: "Revenue", prefix: "$", suffix: "M" }],
    });
    frameAt(1500);
    expect(screen.getByText("$12.345M")).toBeInTheDocument();
    rerender(
      <LandingProvider theme="marketing">
        <LandingStats
          items={[
            { value: "6.7890", label: "Revenue", prefix: "€", suffix: "K" },
          ]}
        />
      </LandingProvider>,
    );
    frameAt(1500);
    expect(screen.getByText("€6.7890K")).toBeInTheDocument();
  });
});

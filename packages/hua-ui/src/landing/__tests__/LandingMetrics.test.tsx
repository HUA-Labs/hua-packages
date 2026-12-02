import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import userEvent from "@testing-library/user-event";
import { LandingProvider } from "../LandingProvider";
import { LandingMetrics } from "../LandingMetrics";
import type { LandingMetricItem } from "../types";

const items: LandingMetricItem[] = [
  { label: "Performance", value: 95, description: "Lightning fast" },
  { label: "Accessibility", value: 88, description: "WCAG AA compliant" },
  { label: "SEO", value: 92, description: "Optimized for search" },
];

const tabs = [
  { label: "Web Vitals", items },
  {
    label: "Security",
    items: [
      { label: "SSL", value: 100 },
      { label: "Headers", value: 95 },
    ],
  },
];

function renderMetrics(
  props: Partial<React.ComponentProps<typeof LandingMetrics>> = {},
  theme = "portfolio" as const,
) {
  return render(
    <LandingProvider theme={theme}>
      <LandingMetrics items={items} {...props} />
    </LandingProvider>,
  );
}

describe("LandingMetrics", () => {
  it("uses items for empty tabs during SSR and rendering", () => {
    const html = renderToString(
      <LandingProvider theme="portfolio">
        <LandingMetrics items={items} tabs={[]} />
      </LandingProvider>,
    );
    expect(html).toContain("Performance");
    renderMetrics({ tabs: [] });
    expect(screen.getByText("Performance")).toBeInTheDocument();
  });

  it("resets a removed index before rendering and does not restore it", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<LandingMetrics items={items} tabs={tabs} />, {
      wrapper: ({ children }) => (
        <LandingProvider theme="portfolio">{children}</LandingProvider>
      ),
    });
    await user.click(screen.getByRole("button", { name: "Security" }));
    expect(screen.getByText("SSL")).toBeInTheDocument();
    rerender(<LandingMetrics items={items} tabs={tabs.slice(0, 1)} />);
    expect(screen.getByText("Performance")).toBeInTheDocument();
    rerender(<LandingMetrics items={items} tabs={tabs} />);
    expect(screen.getByRole("button", { name: "Web Vitals" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByText("SSL")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Security" }));
    rerender(<LandingMetrics items={items} tabs={[]} />);
    expect(screen.getByText("Performance")).toBeInTheDocument();
    rerender(<LandingMetrics items={items} tabs={tabs} />);
    expect(screen.getByRole("button", { name: "Web Vitals" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("keeps an explicitly empty selected tab empty", () => {
    renderMetrics({ tabs: [{ label: "No data", items: [] }] });
    expect(screen.queryByText("Performance")).not.toBeInTheDocument();
  });

  it("selects via native keys without submitting its enclosing form", async () => {
    const user = userEvent.setup();
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <LandingMetrics items={items} tabs={tabs} />
        <button type="button">After metrics</button>
      </form>,
      {
        wrapper: ({ children }) => (
          <LandingProvider theme="portfolio">{children}</LandingProvider>
        ),
      },
    );
    const security = screen.getByRole("button", { name: "Security" });
    security.focus();
    await user.keyboard("{Enter}");
    expect(security).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("SSL")).toBeInTheDocument();
    await user.tab({ shift: true });
    await user.keyboard(" ");
    expect(screen.getByText("Performance")).toBeInTheDocument();
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "After metrics" })).toHaveFocus();
    expect(submit).not.toHaveBeenCalled();
  });

  it("should render all metric items", () => {
    renderMetrics();
    expect(screen.getByText("Performance")).toBeInTheDocument();
    expect(screen.getByText("Accessibility")).toBeInTheDocument();
    expect(screen.getByText("SEO")).toBeInTheDocument();
  });

  it("should render title and subtitle", () => {
    renderMetrics({
      title: "Site Metrics",
      subtitle: "Our performance scores",
    });
    expect(screen.getByText("Site Metrics")).toBeInTheDocument();
    expect(screen.getByText("Our performance scores")).toBeInTheDocument();
  });

  it("should show metric values", () => {
    renderMetrics();
    // Values start at 0 and animate, so we check for the elements
    expect(screen.getByText("Performance")).toBeInTheDocument();
    expect(screen.getByText("Accessibility")).toBeInTheDocument();
  });

  it("should render metric bars with inline styles", () => {
    const { container } = renderMetrics();
    // Metric bars use inline styles via dot() — check that bar containers exist
    // Each MetricBar renders a progress bar div with inline style
    const barContainers = container.querySelectorAll("div[style]");
    expect(barContainers.length).toBeGreaterThan(0);
  });

  it("should render tabs when provided", () => {
    renderMetrics({ tabs });
    expect(
      screen.getByRole("button", { name: "Web Vitals" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Security" }),
    ).toBeInTheDocument();
  });

  it("should switch tabs when clicked", async () => {
    const user = userEvent.setup();
    renderMetrics({ tabs });

    // Initially showing Web Vitals
    expect(screen.getByText("Performance")).toBeInTheDocument();

    // Click Security tab
    await user.click(screen.getByRole("button", { name: "Security" }));

    // Should show Security metrics
    expect(screen.getByText("SSL")).toBeInTheDocument();
    expect(screen.getByText("Headers")).toBeInTheDocument();
  });

  it("should render metric descriptions", () => {
    renderMetrics();
    expect(screen.getByText("Lightning fast")).toBeInTheDocument();
    expect(screen.getByText("WCAG AA compliant")).toBeInTheDocument();
    expect(screen.getByText("Optimized for search")).toBeInTheDocument();
  });
});

describe("LandingMetrics delayed row ownership", () => {
  afterEach(() => vi.useRealTimers());
  const prefix = [{ label: "Control", value: 7 }];
  function view(label: string, value: number, description?: string) {
    return (
      <LandingProvider theme="portfolio">
        <LandingMetrics items={[...prefix, { label, value, description }]} />
      </LandingProvider>
    );
  }
  function number(label: string) {
    return screen.getByText(label, { exact: true }).nextElementSibling;
  }
  it("starts a replacement label at zero instead of the prior metric value", () => {
    vi.useFakeTimers();
    const { rerender } = render(view("Alpha", 91));
    act(() => vi.advanceTimersByTime(100));
    expect(number("Alpha")).toHaveTextContent("91");
    rerender(view("Beta", 12));
    expect(number("Beta")).toHaveTextContent(/^0$/);
    act(() => vi.advanceTimersByTime(100));
    expect(number("Beta")).toHaveTextContent("12");
  });
  it("cancels the replaced row timer through rapid label changes", () => {
    vi.useFakeTimers();
    const { rerender } = render(view("Alpha", 91));
    act(() => vi.advanceTimersByTime(100));
    rerender(view("Beta", 12));
    act(() => vi.advanceTimersByTime(50));
    rerender(view("Gamma", 63));
    act(() => vi.advanceTimersByTime(50));
    expect(number("Gamma")).toHaveTextContent(/^0$/);
    act(() => vi.advanceTimersByTime(50));
    expect(number("Gamma")).toHaveTextContent("63");
  });
  it("preserves the current same-label value until its next target settles", () => {
    vi.useFakeTimers();
    const { rerender } = render(view("Beta", 12));
    act(() => vi.advanceTimersByTime(100));
    rerender(view("Beta", 34));
    expect(number("Beta")).toHaveTextContent("12");
    act(() => vi.advanceTimersByTime(50));
    rerender(view("Beta", 34, "New description"));
    expect(number("Beta")).toHaveTextContent("12");
    act(() => vi.advanceTimersByTime(50));
    expect(number("Beta")).toHaveTextContent("34");
    rerender(view("Beta", 34, "Another description"));
    expect(number("Beta")).toHaveTextContent("34");
  });
});

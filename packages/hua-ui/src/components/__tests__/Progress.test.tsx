import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Progress } from "../Progress";
import { createRef } from "react";

describe("Progress", () => {
  it("exposes the same numeric range as its visual bar and updates its name", () => {
    const { rerender } = render(
      <Progress
        value={35}
        max={200}
        label="Upload"
        description="Sending files"
      />,
    );
    const progress = screen.getByRole("progressbar", { name: "Upload" });
    expect(progress).toHaveAttribute("aria-valuemin", "0");
    expect(progress).toHaveAttribute("aria-valuemax", "200");
    expect(progress).toHaveAttribute("aria-valuenow", "35");
    expect(progress).toHaveAccessibleDescription("Sending files");
    rerender(<Progress value={250} max={200} label="Finished" />);
    expect(screen.getByRole("progressbar", { name: "Finished" })).toBe(
      progress,
    );
    expect(progress).toHaveAttribute("aria-valuenow", "200");
    expect(progress).not.toHaveAttribute("aria-describedby");
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "normalizes invalid max %s before visual and accessible range calculation",
    (max) => {
      const { container } = render(
        <Progress value={25} max={max} label="Task" />,
      );
      expect(screen.getByRole("progressbar")).toHaveAttribute(
        "aria-valuemax",
        "100",
      );
      expect(screen.getByRole("progressbar")).toHaveAttribute(
        "aria-valuenow",
        "25",
      );
      expect(
        container.querySelector('div[style*="width: 25%"]'),
      ).not.toBeNull();
    },
  );

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "normalizes value %s without emitting invalid CSS or ARIA numbers",
    (value) => {
      const { container } = render(<Progress value={value} label="Task" />);
      expect(screen.getByRole("progressbar")).toHaveAttribute(
        "aria-valuenow",
        "0",
      );
      expect(container.querySelector('div[style*="width: 0%"]')).not.toBeNull();
    },
  );

  it("preserves caller semantics, style precedence and the existing inner-track ref", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <>
        <span id="task-name">External name</span>
        <span id="task-help">External help</span>
        <Progress
          ref={ref}
          label="Visual label"
          description="Visual help"
          aria-labelledby="task-name"
          aria-describedby="task-help"
          aria-valuetext="One file remaining"
          value={50}
          dot="opacity-50"
          style={{ opacity: 0.8 }}
        />
      </>,
    );
    const progress = screen.getByRole("progressbar", { name: "External name" });
    expect(progress).toHaveAccessibleDescription("External help");
    expect(progress).toHaveAttribute("aria-valuetext", "One file remaining");
    expect(progress).toHaveStyle({ opacity: 0.8 });
    expect(ref.current?.parentElement).toBe(progress);
    expect(ref.current).not.toHaveAttribute("role");
  });

  it("should render progress bar", () => {
    const { container } = render(<Progress value={50} />);

    // The inner bar div has height: '100%' (from h-full via dotVariants)
    const progressBar = container.querySelector('div[style*="height: 100%"]');
    expect(progressBar).toBeInTheDocument();
  });

  it("should set correct width percentage", () => {
    const { container } = render(<Progress value={50} max={100} />);

    // Find inner bar by its width style
    const progressBar = container.querySelector('div[style*="width: 50%"]');
    expect(progressBar).toBeInTheDocument();
    expect(progressBar).toHaveStyle({ width: "50%" });
  });

  it("should handle value greater than max", () => {
    const { container } = render(<Progress value={150} max={100} />);

    const progressBar = container.querySelector('div[style*="width: 100%"]');
    expect(progressBar).toBeInTheDocument();
    expect(progressBar).toHaveStyle({ width: "100%" });
  });

  it("should handle negative value", () => {
    const { container } = render(<Progress value={-50} max={100} />);

    const progressBar = container.querySelector('div[style*="width: 0%"]');
    expect(progressBar).toBeInTheDocument();
    expect(progressBar).toHaveStyle({ width: "0%" });
  });

  it("should show label when provided", () => {
    render(<Progress value={50} label="Upload" />);

    const label = screen.getByText("Upload");
    expect(label).toBeInTheDocument();
  });

  it("should show percentage when showValue is true", () => {
    render(<Progress value={75} showValue />);

    const percentage = screen.getByText("75%");
    expect(percentage).toBeInTheDocument();
  });

  it("should show description when provided", () => {
    render(<Progress value={50} description="Loading data..." />);

    const description = screen.getByText("Loading data...");
    expect(description).toBeInTheDocument();
  });

  it("should apply success variant styles", () => {
    const { container } = render(<Progress value={50} variant="success" />);

    // dotVariants converts 'bg-[var(--progress-success,]' → { backgroundColor: 'var(--progress-success,' }
    const progressBar = container.querySelector(
      'div[style*="var(--progress-success,"]',
    );
    expect(progressBar).toBeInTheDocument();
    expect(progressBar?.getAttribute("style")).toContain(
      "var(--progress-success,",
    );
  });

  it("should apply warning variant styles", () => {
    const { container } = render(<Progress value={50} variant="warning" />);

    const progressBar = container.querySelector(
      'div[style*="var(--progress-warning,"]',
    );
    expect(progressBar).toBeInTheDocument();
    expect(progressBar?.getAttribute("style")).toContain(
      "var(--progress-warning,",
    );
  });

  it("should apply error variant styles", () => {
    const { container } = render(<Progress value={50} variant="error" />);

    const progressBar = container.querySelector(
      'div[style*="var(--progress-error,"]',
    );
    expect(progressBar).toBeInTheDocument();
    expect(progressBar?.getAttribute("style")).toContain(
      "var(--progress-error,",
    );
  });

  it("should apply small size variant", () => {
    const { container } = render(<Progress value={50} size="sm" />);

    // h-2 → height: 8px (dot engine produces px values)
    const track = container.querySelector('div[style*="8px"]');
    expect(track).toBeInTheDocument();
    expect(track).toHaveStyle({ height: "8px" });
  });

  it("should apply medium size variant", () => {
    const { container } = render(<Progress value={50} size="md" />);

    // h-3 → height: 12px
    const track = container.querySelector('div[style*="12px"]');
    expect(track).toBeInTheDocument();
    expect(track).toHaveStyle({ height: "12px" });
  });

  it("should apply large size variant", () => {
    const { container } = render(<Progress value={50} size="lg" />);

    // h-4 → height: 16px
    const track = container.querySelector('div[style*="16px"]');
    expect(track).toBeInTheDocument();
    expect(track).toHaveStyle({ height: "16px" });
  });

  it("should render without error with custom style", () => {
    // Progress has Omit<..., "className"> so className is not accepted
    // Test that inline style prop works instead
    const { container } = render(
      <Progress value={50} style={{ opacity: 0.9 }} />,
    );
    const wrapper = container.querySelector("div");
    expect(wrapper).toHaveStyle({ opacity: "0.9" });
  });

  describe("autoVariant", () => {
    it("should use success variant when value > 50%", () => {
      const { container } = render(<Progress value={60} autoVariant />);
      const progressBar = container.querySelector(
        'div[style*="var(--progress-success,"]',
      );
      expect(progressBar).toBeInTheDocument();
      expect(progressBar?.getAttribute("style")).toContain(
        "var(--progress-success,",
      );
    });

    it("should use warning variant when value > 25% and <= 50%", () => {
      const { container } = render(<Progress value={30} autoVariant />);
      const progressBar = container.querySelector(
        'div[style*="var(--progress-warning,"]',
      );
      expect(progressBar).toBeInTheDocument();
      expect(progressBar?.getAttribute("style")).toContain(
        "var(--progress-warning,",
      );
    });

    it("should use error variant when value <= 25%", () => {
      const { container } = render(<Progress value={20} autoVariant />);
      const progressBar = container.querySelector(
        'div[style*="var(--progress-error,"]',
      );
      expect(progressBar).toBeInTheDocument();
      expect(progressBar?.getAttribute("style")).toContain(
        "var(--progress-error,",
      );
    });

    it("should respect explicit variant when autoVariant is false", () => {
      const { container } = render(<Progress value={10} variant="success" />);
      const progressBar = container.querySelector(
        'div[style*="var(--progress-success,"]',
      );
      expect(progressBar).toBeInTheDocument();
      expect(progressBar?.getAttribute("style")).toContain(
        "var(--progress-success,",
      );
    });

    it("should handle custom max with autoVariant", () => {
      // 60/200 = 0.3 → > 0.25 → warning
      const { container } = render(
        <Progress value={60} max={200} autoVariant />,
      );
      const progressBar = container.querySelector(
        'div[style*="var(--progress-warning,"]',
      );
      expect(progressBar).toBeInTheDocument();
      expect(progressBar?.getAttribute("style")).toContain(
        "var(--progress-warning,",
      );
    });
  });
});

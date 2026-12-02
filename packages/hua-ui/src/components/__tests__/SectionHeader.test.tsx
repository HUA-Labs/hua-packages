import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SectionHeader } from "../SectionHeader";

describe("SectionHeader", () => {
  it("should render title", () => {
    render(<SectionHeader title="Settings" />);

    expect(screen.getByText("Settings")).toBeInTheDocument();
  });

  it("should render title as h3", () => {
    render(<SectionHeader title="Settings" />);

    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
      "Settings",
    );
  });

  it("should render description", () => {
    render(
      <SectionHeader title="Settings" description="Manage your preferences" />,
    );

    expect(screen.getByText("Manage your preferences")).toBeInTheDocument();
  });

  it("should not render description when not provided", () => {
    render(<SectionHeader title="Settings" />);

    // Description <p> is only rendered when description prop is provided
    const desc = screen.queryByRole("paragraph");
    expect(desc).not.toBeInTheDocument();
  });

  it("should render action element", () => {
    render(
      <SectionHeader
        title="Notifications"
        action={<button>Mark all read</button>}
      />,
    );

    expect(screen.getByText("Mark all read")).toBeInTheDocument();
  });

  it("should not render action when not provided", () => {
    render(<SectionHeader title="Settings" />);

    // When action is not provided, the action wrapper div is not rendered
    // The component conditionally renders {action && <div ...>{action}</div>}
    expect(screen.queryByText(/mark/i)).not.toBeInTheDocument();
  });

  it("should apply custom dot prop", () => {
    const { container } = render(
      <SectionHeader title="Settings" dot="opacity-50" />,
    );

    const header = container.firstChild as HTMLElement;
    // dot('opacity-50') → { opacity: '0.5' }
    expect(header).toHaveStyle({ opacity: "0.5" });
  });

  it("should have border-b styling", () => {
    const { container } = render(<SectionHeader title="Settings" />);

    const header = container.firstChild as HTMLElement;
    // resolveDot('... border-b border-border ...') → { borderBottomWidth: '1px', ... }
    expect(header).toHaveStyle({ borderBottomWidth: "1px" });
  });
});

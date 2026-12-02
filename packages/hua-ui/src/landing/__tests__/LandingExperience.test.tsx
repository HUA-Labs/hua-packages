import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { LandingProvider } from "../LandingProvider";
import { LandingExperience } from "../LandingExperience";
import type { LandingExperienceItem } from "../types";

const items: LandingExperienceItem[] = [
  {
    title: "Senior Software Engineer",
    company: "Tech Corp",
    period: "2022 - Present",
    description: "Leading frontend development team.",
    current: true,
  },
  {
    title: "Software Engineer",
    company: "StartupXYZ",
    period: "2020 - 2022",
    description: "Built scalable web applications.",
  },
  {
    title: "Junior Developer",
    company: "Code Studio",
    period: "2018 - 2020",
  },
];

function renderExperience(
  props: Partial<React.ComponentProps<typeof LandingExperience>> = {},
  theme = "portfolio" as const,
) {
  return render(
    <LandingProvider theme={theme}>
      <LandingExperience items={items} {...props} />
    </LandingProvider>,
  );
}

describe("LandingExperience", () => {
  it("should render all experience items", () => {
    renderExperience();
    expect(screen.getByText("Senior Software Engineer")).toBeInTheDocument();
    expect(screen.getByText("Software Engineer")).toBeInTheDocument();
    expect(screen.getByText("Junior Developer")).toBeInTheDocument();
  });

  it("should render title and subtitle", () => {
    renderExperience({
      title: "Work Experience",
      subtitle: "My career journey",
    });
    expect(screen.getByText("Work Experience")).toBeInTheDocument();
    expect(screen.getByText("My career journey")).toBeInTheDocument();
  });

  it("should render company and period", () => {
    renderExperience();
    expect(screen.getByText("Tech Corp")).toBeInTheDocument();
    expect(screen.getByText("2022 - Present")).toBeInTheDocument();
    expect(screen.getByText("StartupXYZ")).toBeInTheDocument();
    expect(screen.getByText("2020 - 2022")).toBeInTheDocument();
  });

  it("should mark current items with badge", () => {
    renderExperience();
    expect(screen.getByText("Current")).toBeInTheDocument();
  });

  it("should render descriptions", () => {
    renderExperience();
    expect(
      screen.getByText("Leading frontend development team."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Built scalable web applications."),
    ).toBeInTheDocument();
  });

  it("should render timeline markers for each item", () => {
    const { container } = renderExperience();
    // Timeline dots: w-3 h-3 → width: 12px, height: 12px (specific to timeline markers)
    const timelineDots = container.querySelectorAll(
      '[style*="width: 12px"][style*="height: 12px"]',
    );
    expect(timelineDots.length).toBe(items.length);
    // Verify dots have rounded shape
    const firstDot = timelineDots[0] as HTMLElement;
    expect(firstDot.style.borderRadius).toBe("9999px");
  });

  it("should highlight current item dot with primary color", () => {
    const { container } = renderExperience();
    // Timeline dots with w-3 h-3
    const dots = container.querySelectorAll(
      '[style*="width: 12px"][style*="height: 12px"]',
    );
    const currentDot = dots[0] as HTMLElement; // first item is current
    const pastDot = dots[1] as HTMLElement;
    // Current dot: bg-primary → backgroundColor contains primary
    expect(currentDot.getAttribute("style")).toContain("var(--color-primary)");
    // Past dot: bg-background → backgroundColor contains background, not primary bg
    expect(pastDot.getAttribute("style")).toContain("var(--color-background)");
  });
});

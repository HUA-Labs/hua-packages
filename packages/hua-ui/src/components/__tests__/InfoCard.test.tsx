import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { InfoCard } from "../InfoCard";

describe("InfoCard", () => {
  it("should render title", () => {
    render(
      <InfoCard icon="info" title="Information">
        Content here
      </InfoCard>,
    );

    expect(screen.getByText("Information")).toBeInTheDocument();
  });

  it("should render children content", () => {
    render(
      <InfoCard icon="info" title="Info">
        This is the body
      </InfoCard>,
    );

    expect(screen.getByText("This is the body")).toBeInTheDocument();
  });

  it("should apply blue tone border via style attribute", () => {
    const { container } = render(
      <InfoCard icon="info" title="Info">
        Content
      </InfoCard>,
    );

    const card = container.firstChild as HTMLElement;
    const styleAttr = card.getAttribute("style") || "";
    expect(styleAttr).toContain("var(--ic-blue-border)");
    // rounded-lg -> borderRadius: 8px in dot engine
    expect(card.style.borderRadius).toBe("8px");
  });

  it("should apply green tone border via style attribute", () => {
    const { container } = render(
      <InfoCard icon="check" title="Success" tone="green">
        Done
      </InfoCard>,
    );

    const card = container.firstChild as HTMLElement;
    const styleAttr = card.getAttribute("style") || "";
    expect(styleAttr).toContain("var(--ic-green-border)");
  });

  it("should apply purple tone border via style attribute", () => {
    const { container } = render(
      <InfoCard icon="info" title="Note" tone="purple">
        Note content
      </InfoCard>,
    );

    const card = container.firstChild as HTMLElement;
    const styleAttr = card.getAttribute("style") || "";
    expect(styleAttr).toContain("var(--ic-purple-border)");
  });

  it("should apply orange tone border via style attribute", () => {
    const { container } = render(
      <InfoCard icon="info" title="Warning" tone="orange">
        Be careful
      </InfoCard>,
    );

    const card = container.firstChild as HTMLElement;
    const styleAttr = card.getAttribute("style") || "";
    expect(styleAttr).toContain("var(--ic-orange-border)");
  });

  it("should accept dot prop for extra spacing", () => {
    const { container } = render(
      <InfoCard icon="info" title="Info" dot="mt-4">
        Content
      </InfoCard>,
    );

    const card = container.firstChild as HTMLElement;
    // dot prop is resolved to inline style — card should still render
    expect(card).toBeTruthy();
    expect(screen.getByText("Info")).toBeInTheDocument();
  });

  it("should accept style prop", () => {
    const { container } = render(
      <InfoCard icon="info" title="Info" style={{ marginTop: "2rem" }}>
        Content
      </InfoCard>,
    );

    const card = container.firstChild as HTMLElement;
    expect(card.style.marginTop).toBe("2rem");
  });

  it("should have border styling", () => {
    const { container } = render(
      <InfoCard icon="info" title="Info">
        Content
      </InfoCard>,
    );

    const card = container.firstChild as HTMLElement;
    // rounded-lg -> 8px
    expect(card.style.borderRadius).toBe("8px");
    // border is set via style attribute with CSS variable
    const styleAttr = card.getAttribute("style") || "";
    expect(styleAttr).toContain("border");
  });

  it("restores the one-pixel border after a caller longhand is withdrawn", () => {
    const { container, rerender } = render(
      <InfoCard icon="info" title="Info" style={{ borderWidth: 4 }}>
        Content
      </InfoCard>,
    );
    const card = container.firstChild as HTMLElement;
    expect(card.style.borderTopWidth).toBe("4px");
    rerender(
      <InfoCard icon="info" title="Info">
        Content
      </InfoCard>,
    );
    expect(container.firstChild).toBe(card);
    expect(card.style.borderTopWidth).toBe("1px");
    expect(card.style.borderTopStyle).toBe("solid");
  });

  it("keeps an explicit caller shorthand authoritative and restores the current tone after withdrawal", () => {
    const { container, rerender } = render(
      <InfoCard
        icon="info"
        title="Info"
        style={{ border: "4px dashed purple" }}
      >
        Content
      </InfoCard>,
    );
    const card = container.firstChild as HTMLElement;
    expect(card.style.borderTopWidth).toBe("4px");
    expect(card.style.borderTopStyle).toBe("dashed");
    expect(card.style.borderTopColor).toBe("purple");
    rerender(
      <InfoCard icon="info" title="Info" tone="green">
        Content
      </InfoCard>,
    );
    expect(container.firstChild).toBe(card);
    expect(card.style.borderTopWidth).toBe("1px");
    expect(card.style.borderTopStyle).toBe("solid");
    expect(card.getAttribute("style")).toContain("var(--ic-green-border)");
  });
});

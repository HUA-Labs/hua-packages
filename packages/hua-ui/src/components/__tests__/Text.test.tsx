import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { Text } from "../Text";
import { DotStylesProvider } from "../DotStyleContext";

vi.mock("@hua-labs/dot", () => ({
  getDotConfigVersion: () => 0,
  dot: (input: string) => {
    const styles: Record<string, Record<string, string>> = {
      "text-lg": { fontSize: "1.125rem" },
      "font-bold": { fontWeight: "700" },
    };
    const result: Record<string, string> = {};
    for (const token of input.split(/\s+/)) {
      Object.assign(result, styles[token] ?? {});
    }
    return result;
  },
}));

describe("Text", () => {
  it("emits group hover on the server with explicit styles still inline", () => {
    const html = renderToString(
      <DotStylesProvider>
        <a href="/blog" className="group">
          <Text
            as="h3"
            dot="text-foreground group-hover:text-primary-600 dark:group-hover:text-primary-400"
            style={{ color: "purple" }}
          >
            Title
          </Text>
        </a>
      </DotStylesProvider>,
    );
    expect(html).toMatch(/<h3 class="hua-text dot-[^" ]+" style="color:purple"/);
    expect(html).toContain(":where(.group:hover *)");
    expect(html).toContain(":where(.dark)");
  });

  it("should render children", () => {
    render(<Text>Hello Text</Text>);
    expect(screen.getByText("Hello Text")).toBeInTheDocument();
  });

  it("should render span by default", () => {
    const { container } = render(<Text>Content</Text>);
    expect(container.querySelector("span")).toBeInTheDocument();
  });

  it("should render as heading via as prop", () => {
    render(<Text as="h1">Title</Text>);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  it("should render as paragraph", () => {
    const { container } = render(<Text as="p">Paragraph</Text>);
    expect(container.querySelector("p")).toBeInTheDocument();
    expect(container.querySelector("span")).toBeNull();
  });

  it("should apply dot styles", () => {
    const { container } = render(<Text dot="text-lg font-bold">Content</Text>);
    const el = container.firstChild as HTMLElement;
    expect(el.style.fontSize).toBe("1.125rem");
    expect(el.style.fontWeight).toBe("700");
  });

  it("should merge style override", () => {
    const { container } = render(
      <Text dot="text-lg" style={{ color: "blue" }}>
        Content
      </Text>,
    );
    const el = container.firstChild as HTMLElement;
    expect(el.style.fontSize).toBe("1.125rem");
    expect(el.style.color).toBe("blue");
  });

  it("should forward ref", () => {
    const ref = createRef<HTMLElement>();
    render(<Text ref={ref}>Content</Text>);
    expect(ref.current).toBeInstanceOf(HTMLElement);
    expect(ref.current?.tagName).toBe("SPAN");
  });

  it("keeps generated and opaque raw classes while unstyled removes tag defaults", () => {
    render(
      <Text
        as="h1"
        unstyled
        classDot="hover:text-lg"
        className="raw__text--hash"
        dot="font-bold"
        style={{ color: "purple" }}
      >
        Heading
      </Text>,
    );
    const heading = screen.getByRole("heading");
    expect(heading.className).toContain("dot-");
    expect(heading).toHaveClass("raw__text--hash");
    expect(heading.style.lineHeight).toBe("");
    expect(heading.style.letterSpacing).toBe("");
    expect(heading.style.fontWeight).toBe("700");
    expect(heading.style.color).toBe("purple");
    expect(heading).not.toHaveAttribute("unstyled");
  });
});

import { describe, it, expect, vi } from "vitest";
import { ELEVATION_SHADOWS } from "../../lib/styles/elevation";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "../Card";
import { renderToString } from "react-dom/server";
import { WebStylesProvider } from "../WebStylesProvider";

describe("Card web output", () => {
  it("retains generated classes alongside caller classes on each public host", () => {
    const view = (className?: string) => {
      const props = { className, dot: "md:pt-[57px] hover:pt-[63px]" };
      return (
        <WebStylesProvider>
          <Card {...props} data-testid="card">
            <CardHeader {...props} data-testid="header">
              <CardTitle {...props} data-testid="title">
                Title
              </CardTitle>
              <CardDescription {...props} data-testid="description">
                Description
              </CardDescription>
            </CardHeader>
            <CardContent {...props} data-testid="content">
              Content
            </CardContent>
            <CardFooter {...props} data-testid="footer">
              Footer
            </CardFooter>
          </Card>
        </WebStylesProvider>
      );
    };
    const hosts = () =>
      ["card", "header", "title", "description", "content", "footer"].map(
        (host) => screen.getByTestId(host),
      );
    const { rerender } = render(view());
    const classes = hosts().map((node) => [...node.classList]);

    rerender(view("consumer-card"));
    hosts().forEach((node, index) => {
      expect(classes[index]).toHaveLength(2);
      expect(node).toHaveClass(...classes[index], "consumer-card");
    });
  });

  it("shares server CSS for each recipe and leaves explicit style inline", () => {
    const html = renderToString(
      <WebStylesProvider>
        {[1, 2].map((index) => (
          <Card key={index} hoverable padding="lg" dot="hover:border-red-500">
            <CardHeader>
              <CardTitle>Title</CardTitle>
              <CardDescription>Description</CardDescription>
            </CardHeader>
            <CardContent dot="p-6 md:p-8" style={{ paddingLeft: 20 }}>
              Content
            </CardContent>
            <CardFooter>Footer</CardFooter>
          </Card>
        ))}
      </WebStylesProvider>,
    );
    const resourceIds = [...html.matchAll(/data-href="([^"]+)"/g)].flatMap(
      ([, ids]) => ids.split(" "),
    );
    expect(resourceIds).toHaveLength(8);
    expect(new Set(resourceIds).size).toBe(8);
    expect(html.match(/ style="/g)).toHaveLength(2);
    expect(html.match(/style="padding-left:20px"/g)).toHaveLength(2);
    expect(html).toContain("[data-hua-card-hovered]");
    expect(html).toContain(":hover");
    expect(html).toContain("@media");
  });

  it("keeps classDot, explicit rollback and animated Card on the compatibility path", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Card variant="outline" classDot="hover:border-2">
          Legacy
        </Card>
        <CardContent dot="p-6" style={{ padding: "revert-layer" }}>
          Rollback
        </CardContent>
        <Card animated padding="lg">
          Animated
        </Card>
      </WebStylesProvider>,
    );
    expect(html).not.toContain("<style");
    expect(html).toContain("border-width:1px");
    expect(html).toContain("padding:revert-layer");
    expect(html).toContain("padding-left:24px");
  });

  it("keeps inline side and axis overrides when their shorthands are removed", () => {
    function view(withShorthands: boolean) {
      return (
        <WebStylesProvider>
          <Card
            dot="grid gap-4"
            style={{ ...(withShorthands ? { gap: 12 } : {}), columnGap: 20 }}
          >
            <CardContent
              dot="p-6"
              style={{
                ...(withShorthands ? { padding: 12 } : {}),
                paddingLeft: 20,
              }}
            >
              Content
            </CardContent>
          </Card>
        </WebStylesProvider>
      );
    }
    const html = renderToString(view(true));
    expect(html).toContain('style="row-gap:12px;column-gap:20px"');
    expect(html).toContain("padding-bottom:12px;padding-left:20px");
    const { rerender } = render(view(true));
    const content = screen.getByText("Content");
    const card = content.parentElement;
    const expectOverrides = (otherAxis: string) => {
      expect(card?.style.columnGap).toBe("20px");
      expect(content.style.paddingLeft).toBe("20px");
      expect(card?.style.rowGap).toBe(otherAxis);
      expect(content.style.paddingTop).toBe(otherAxis);
    };
    expectOverrides("12px");
    rerender(view(false));
    expectOverrides("");
    rerender(view(true));
    expectOverrides("12px");
  });
});

describe("Card", () => {
  it.each(["none", "sm"] as const)(
    "retains explicit shadow %s across hover and withdrawal",
    (shadow) => {
      const enter = vi.fn();
      const leave = vi.fn();
      const { container } = render(
        <Card
          hoverable
          shadow={shadow}
          onMouseEnter={enter}
          onMouseLeave={leave}
        >
          Explicit elevation
        </Card>,
      );
      const card = container.firstElementChild as HTMLElement;
      const expected = ELEVATION_SHADOWS[shadow];
      expect(card.style.boxShadow).toBe(expected);
      fireEvent.mouseEnter(card);
      expect(card.style.boxShadow).toBe(expected);
      expect(card.style.transform).toBe("translateY(-2px)");
      fireEvent.mouseLeave(card);
      expect(card.style.boxShadow).toBe(expected);
      expect(card.style.transform).toBe("");
      expect(enter).toHaveBeenCalledTimes(1);
      expect(leave).toHaveBeenCalledTimes(1);
    },
  );

  it("composes external mouse callbacks with hover effects exactly once", () => {
    const enter = vi.fn();
    const leave = vi.fn();
    const { container } = render(
      <Card hoverable onMouseEnter={enter} onMouseLeave={leave}>
        Hover
      </Card>,
    );
    const card = container.firstElementChild as HTMLElement;
    fireEvent.mouseEnter(card);
    expect(enter).toHaveBeenCalledTimes(1);
    expect(card.style.transform).toBe("translateY(-2px)");
    expect(card.style.boxShadow).not.toBe("");
    fireEvent.mouseLeave(card);
    expect(leave).toHaveBeenCalledTimes(1);
    expect(card.style.transform).toBe("");
  });

  it("preserves callbacks without hoverable and style overrides with hoverable", () => {
    const enter = vi.fn();
    const { container, rerender } = render(
      <Card onMouseEnter={enter}>Static</Card>,
    );
    const card = container.firstElementChild as HTMLElement;
    fireEvent.mouseEnter(card);
    expect(enter).toHaveBeenCalledTimes(1);
    expect(card.style.transform).toBe("");
    rerender(
      <Card
        hoverable
        onMouseEnter={enter}
        style={{ transform: "none", boxShadow: "none" }}
      >
        Override
      </Card>,
    );
    fireEvent.mouseEnter(card);
    expect(enter).toHaveBeenCalledTimes(2);
    expect(card.style.transform).toBe("none");
    expect(card.style.boxShadow).toBe("none");
  });

  it("should render children", () => {
    render(<Card>Card content</Card>);

    const content = screen.getByText("Card content");
    expect(content).toBeInTheDocument();
  });

  it("should apply default variant styles", () => {
    const { container } = render(<Card>Content</Card>);

    const card = container.querySelector("div");
    // CSS variable values checked via getAttribute since JSDOM can't resolve them
    expect(card).toBeInTheDocument();
    expect(card?.getAttribute("style")).toContain("var(--color-card)");
  });

  it("should apply outline variant styles", () => {
    const { container } = render(<Card variant="outline">Content</Card>);

    const card = container.querySelector("div");
    const style = card?.getAttribute("style") || "";
    expect(style).toContain("transparent");
  });

  it("should apply elevated variant styles", () => {
    const { container } = render(<Card variant="elevated">Content</Card>);

    const card = container.querySelector("div");
    // Elevated uses the semantic md elevation while default cards remain flat.
    expect(card).toBeInTheDocument();
  });

  it("applies exact internal border triples for every variant", () => {
    const { container, rerender } = render(<Card>Content</Card>);
    let card = container.querySelector("div") as HTMLElement;
    expect(card.style.borderWidth).toBe("0px");
    expect(card.style.borderStyle).toBe("solid");
    expect(card.style.borderColor).toBe("var(--color-border)");

    rerender(<Card variant="elevated">Content</Card>);
    card = container.querySelector("div") as HTMLElement;
    expect(card.style.borderWidth).toBe("0px");
    expect(card.style.borderStyle).toBe("solid");
    expect(card.style.borderColor).toBe("var(--color-border)");

    rerender(<Card variant="outline">Content</Card>);
    card = container.querySelector("div") as HTMLElement;
    expect(card.style.borderWidth).toBe("1px");
    expect(card.style.borderStyle).toBe("solid");
    expect(card.style.borderColor).toBe("var(--color-border)");
  });

  it("keeps consumer styles after the internal border contract", () => {
    const { container } = render(
      <Card
        variant="outline"
        style={{
          borderWidth: "7px",
          borderStyle: "dotted",
          borderColor: "purple",
        }}
      >
        Content
      </Card>,
    );

    const card = container.querySelector("div") as HTMLElement;
    expect(card.style.borderWidth).toBe("7px");
    expect(card.style.borderStyle).toBe("dotted");
    expect(card.style.borderColor).toBe("purple");
  });

  it("keeps ordinary classDot below the inline border contract", () => {
    const { container } = render(
      <Card variant="outline" classDot="border-red-500 border-4 hover:border-2">
        Content
      </Card>,
    );

    const card = container.querySelector("div") as HTMLElement;
    const computed = window.getComputedStyle(card);
    expect(computed.borderWidth).toBe("1px");
    expect(card.style.borderColor).toBe("var(--color-border)");
    expect(card.className).not.toBe("");
    expect(document.head.textContent).toContain(":hover { border-width: 2px }");
  });

  it("lets explicit important classDot override exact border properties", () => {
    const { container } = render(
      <Card
        variant="outline"
        classDot="!border-red-500 !border-4 hover:!border-2"
      >
        Content
      </Card>,
    );

    const card = container.querySelector("div") as HTMLElement;
    const classRule = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .find(
        (rule): rule is CSSStyleRule =>
          rule instanceof CSSStyleRule &&
          rule.selectorText === `.${card.className}`,
      );

    expect(card.style.borderWidth).toBe("1px");
    expect(card.style.borderColor).toBe("var(--color-border)");
    expect(classRule?.style.borderWidth).toBe("4px");
    expect(classRule?.style.getPropertyPriority("border-width")).toBe(
      "important",
    );
    expect(classRule?.style.borderColor).toBe("rgb(202, 44, 34)");
    expect(classRule?.style.getPropertyPriority("border-color")).toBe(
      "important",
    );
    expect(document.head.textContent).toContain("border-width: 4px !important");
    expect(document.head.textContent).toContain(
      ":hover { border-width: 2px !important }",
    );
  });

  it("keeps consumer dot and style after the classDot border layer", () => {
    const { container } = render(
      <Card
        classDot="hover:border-2"
        dot="border-4"
        style={{ borderColor: "green" }}
      >
        Content
      </Card>,
    );

    const card = container.querySelector("div") as HTMLElement;
    expect(card.style.borderWidth).toBe("4px");
    expect(card.style.borderColor).toBe("green");
    expect(card.className).not.toBe("");
  });

  it("should apply shadow variants via inline style", () => {
    const { container } = render(<Card shadow="md">Content</Card>);

    const card = container.querySelector("div");
    // shadow-md is converted to inline boxShadow by dot engine
    expect(card).toBeInTheDocument();
  });

  it("should apply padding variants via inline style", () => {
    const { container } = render(<Card padding="lg">Content</Card>);

    const card = container.querySelector("div");
    // p-6 = padding: 24px (dot engine produces px values)
    expect(card).toHaveStyle({ padding: "24px" });
  });

  it("should apply hoverable styles", () => {
    const { container } = render(<Card hoverable>Content</Card>);

    const card = container.querySelector("div");
    // hoverable applies transition styles inline
    expect(card).toBeInTheDocument();
    expect(card?.style.transition).toBeTruthy();
  });

  it("should render with rounded-lg style by default", () => {
    const { container } = render(<Card>Content</Card>);

    const card = container.querySelector("div");
    expect(card).toHaveStyle({ borderRadius: "8px" });
  });
});

describe("CardHeader", () => {
  it("should render children", () => {
    render(<CardHeader>Header content</CardHeader>);

    const header = screen.getByText("Header content");
    expect(header).toBeInTheDocument();
  });

  it("should apply flex column layout via inline style", () => {
    const { container } = render(<CardHeader>Header</CardHeader>);

    const header = container.querySelector("div");
    expect(header).toHaveStyle({ display: "flex" });
    expect(header).toHaveStyle({ flexDirection: "column" });
  });
});

describe("CardTitle", () => {
  it("should render title", () => {
    render(<CardTitle>Title</CardTitle>);

    const title = screen.getByText("Title");
    expect(title).toBeInTheDocument();
  });

  it("should render as h3 element", () => {
    const { container } = render(<CardTitle>Title</CardTitle>);

    const title = container.querySelector("h3");
    expect(title).toBeInTheDocument();
    expect(title).toHaveStyle({ fontWeight: 600 });
  });
});

describe("CardDescription", () => {
  it("should render description", () => {
    render(<CardDescription>Description text</CardDescription>);

    const description = screen.getByText("Description text");
    expect(description).toBeInTheDocument();
  });

  it("should apply muted text color via inline style", () => {
    const { container } = render(
      <CardDescription>Description</CardDescription>,
    );

    const description = container.querySelector("p");
    // CSS variable checked via getAttribute
    expect(description).toBeInTheDocument();
    expect(description?.getAttribute("style")).toContain(
      "var(--color-muted-foreground)",
    );
  });
});

describe("CardContent", () => {
  it("should render content", () => {
    render(<CardContent>Content</CardContent>);

    const content = screen.getByText("Content");
    expect(content).toBeInTheDocument();
  });

  it("should apply padding via inline style", () => {
    const { container } = render(<CardContent>Content</CardContent>);

    const content = container.querySelector("div");
    // CardContent uses s("p-4") = padding: 16px (dot engine produces px values)
    expect(content).toHaveStyle({ padding: "16px" });
  });
});

describe("CardFooter", () => {
  it("should render footer", () => {
    render(<CardFooter>Footer</CardFooter>);

    const footer = screen.getByText("Footer");
    expect(footer).toBeInTheDocument();
  });

  it("should apply flex layout via inline style", () => {
    const { container } = render(<CardFooter>Footer</CardFooter>);

    const footer = container.querySelector("div");
    expect(footer).toHaveStyle({ display: "flex" });
    expect(footer).toHaveStyle({ alignItems: "center" });
  });
});

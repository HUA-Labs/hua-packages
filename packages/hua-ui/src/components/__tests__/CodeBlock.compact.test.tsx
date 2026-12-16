import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sugar from "sugar-high";
import { CodeBlock, CodeBlockWrapProvider } from "../CodeBlock";

vi.mock("sugar-high", async (importOriginal) => {
  const real = await importOriginal<typeof import("sugar-high")>();
  return { ...real, highlight: vi.fn(real.highlight) };
});

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
});
afterEach(() => {
  writeText.mockReset();
  vi.restoreAllMocks();
});

describe("CodeBlock compact public presentation", () => {
  it("allows a localized region name without changing the filename", () => {
    render(
      <CodeBlock
        variant="compact"
        code="42"
        filename="index.ts"
        regionLabel="예시 코드"
      />,
    );
    expect(screen.getByRole("region", { name: "예시 코드" })).toHaveAttribute(
      "tabindex",
      "0",
    );
    expect(screen.getByText("index.ts")).toBeInTheDocument();
  });

  it("toggles local wrapping without changing source numbering or clipboard bytes", async () => {
    const code = "  first\r\n\tsecond  ";
    const { container } = render(
      <CodeBlock
        variant="compact"
        showWrapToggle
        code={code}
        startLine={8}
        showLineNumbers
      />,
    );
    const toggle = screen.getByRole("button", { name: "Wrap lines" });
    const pre = container.querySelector("pre")!;
    const initialPadding = pre.style.padding;
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggle);
    expect(pre.style.whiteSpace).toBe("pre-wrap");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(
      Array.from(container.querySelectorAll("[data-hua-code-line]"), (row) =>
        row.getAttribute("data-hua-code-line"),
      ),
    ).toEqual(["8", "9"]);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    });
    expect(writeText).toHaveBeenCalledExactlyOnceWith(code);
    fireEvent.click(toggle);
    expect(pre.style.whiteSpace).toBe("pre");
    expect(pre.style.padding).toBe(initialPadding);
    expect(pre.style.paddingRight).toBe("16px");
  });

  it("honors shared wrapping, explicit overrides and controlled updates", () => {
    const change = vi.fn();
    const { container } = render(
      <CodeBlockWrapProvider wrap onWrapChange={change} wrapLabel="줄바꿈">
        <CodeBlock code="a" />
        <CodeBlock code="b" wrap={false} />
        <CodeBlock code="c" showWrapToggle={false} />
      </CodeBlockWrapProvider>,
    );
    const toggle = screen.getByRole("button", { name: "줄바꿈" });
    fireEvent.click(toggle);
    expect(change).toHaveBeenCalledExactlyOnceWith(false);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(
      Array.from(
        container.querySelectorAll("pre"),
        (pre) => pre.style.whiteSpace,
      ),
    ).toEqual(["pre-wrap", "pre", "pre-wrap"]);
  });

  it("owns semantic, decoration-free geometry and a Phosphor 44px copy control", () => {
    const { container } = render(
      <CodeBlock
        variant="compact"
        code="const value = 1"
        language="typescript"
      />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute("data-hua-code-variant", "compact");
    expect(root.style.backgroundColor).toBe("var(--color-card)");
    expect(root.style.borderStyle).toBe("none");
    expect(root.style.borderRadius).toBe("8px");
    expect(root.style.gap).toBe("8px");
    const header = root.querySelector<HTMLElement>("[data-hua-code-header]")!;
    expect(header.style.paddingTop).toBe("4px");
    expect(header.style.paddingLeft).toBe("16px");
    expect(header.style.paddingRight).toBe("4px");
    expect(
      header.querySelectorAll('span[style*="background-color"]'),
    ).toHaveLength(0);
    const copy = screen.getByRole("button", { name: "Copy code" });
    expect(copy.style.width).toBe("44px");
    expect(copy.style.height).toBe("44px");
    expect(copy.querySelector("svg")).toHaveAttribute("viewBox", "0 0 256 256");
  });

  it("keeps the existing default presentation opt-in boundary", () => {
    const { container } = render(<CodeBlock code="x" />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute("data-hua-code-variant", "default");
    expect(root.style.backgroundColor).toBe("rgb(13, 17, 23)");
    expect(root.style.borderWidth).toBe("1px");
    expect(screen.getByRole("button", { name: "Copy code" }).style.width).toBe(
      "32px",
    );
    expect(
      root.querySelectorAll(
        '[data-hua-code-header] span[style*="background-color"]',
      ),
    ).toHaveLength(3);
  });

  it.each(["default", "compact"] as const)(
    "switches only the header decoration on the %s presentation",
    (variant) => {
      const props = {
        variant,
        code: "const first = 1;\nconst second = 2;",
        filename: "sample.ts",
        language: "typescript",
        showLineNumbers: true,
        startLine: 9,
        theme: "light",
      } as const;
      const { container, rerender } = render(<CodeBlock {...props} />);
      const body = () => container.querySelector("[data-hua-code-scroll]")!;
      const original = body();
      const markup = original.outerHTML;
      const copy = screen.getByRole("button", { name: "Copy code" });

      for (const headerVariant of ["mac", "plain"] as const) {
        rerender(<CodeBlock {...props} headerVariant={headerVariant} />);
        const header = container.querySelector("[data-hua-code-header]")!;
        expect(
          header.querySelectorAll('[aria-hidden="true"] > span'),
        ).toHaveLength(headerVariant === "mac" ? 3 : 0);
        expect(header).toHaveTextContent(props.filename);
        expect(header).toHaveTextContent(props.language);
        expect(screen.getByRole("button")).toBe(copy);
        expect(body()).toBe(original);
        expect(body().outerHTML).toBe(markup);
      }
      rerender(<CodeBlock {...props} headerVariant="mac" showHeader={false} />);
      expect(container.querySelector("[data-hua-code-header]")).toBeNull();
      expect(screen.queryByRole("button")).toBeNull();
      expect(body().outerHTML).toBe(markup);
    },
  );

  it("uses a plain fallback label without requiring a copy action", () => {
    render(<CodeBlock code="x" headerVariant="plain" showCopyButton={false} />);
    expect(screen.getByText("Code")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("keeps caller dot and explicit style final over compact defaults", () => {
    const { container } = render(
      <CodeBlock
        variant="compact"
        code="x"
        dot="p-2 rounded-full"
        style={{ borderRadius: 4 }}
      />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.style.padding).toBe("8px");
    expect(root.style.borderRadius).toBe("4px");
  });

  it("exposes a focusable scroll region and inherits the surrounding text scale", () => {
    const { container } = render(
      <CodeBlock
        variant="compact"
        code={"x".repeat(1000)}
        language="unknown-language"
        maxHeight={240}
      />,
    );
    const region = screen.getByRole("region", {
      name: "unknown-language code",
    });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region.style.overflow).toBe("auto");
    expect(region.style.maxHeight).toBe("240px");
    const pre = container.querySelector("pre")!;
    expect(pre.style.width).toBe("max-content");
    expect(pre.style.whiteSpace).toBe("pre");
    expect(pre.style.fontSize).toBe("inherit");
    expect(pre.style.lineHeight).toBe("inherit");
    expect(container.querySelector("code")!.textContent).toBe("x".repeat(1000));
  });

  it("retains unknown language, incomplete syntax, and unsafe-looking code as literal content", () => {
    const code =
      '<img src=x onerror="alert(1)">\n<script>alert(1)</script>\nconst partial = "';
    const { container } = render(
      <CodeBlock variant="compact" code={code} language="not-a-grammar" />,
    );
    expect(screen.getByText("not-a-grammar")).toBeInTheDocument();
    expect(container.querySelector("code")!.textContent).toBe(code);
    expect(container.querySelector("img, script")).toBeNull();
    expect(container.querySelector("code span")).toBeTruthy();
  });

  it("wraps numbered file slices without a header and uses the Python preset", () => {
    const { container } = render(
      <CodeBlock
        variant="compact"
        language="py"
        filename="sample.py"
        code={"def example():\n    # Keep the same source text"}
        startLine={251}
        lineNumberColumns={4}
        showHeader={false}
        showLineNumbers
        wrap
      />,
    );
    expect(container.querySelector("[data-hua-code-header]")).toBeNull();
    const pre = screen
      .getByRole("region", { name: "sample.py" })
      .querySelector("pre")!;
    expect(pre.style.whiteSpace).toBe("pre-wrap");
    const row = pre.querySelector('[data-hua-code-line="251"]')!;
    expect((row.firstElementChild as HTMLElement).style.minWidth).toBe("4ch");
    expect(row.querySelector(".sh__token--keyword")).toHaveTextContent("def");
    expect(pre.querySelector(".sh__token--comment")).toHaveTextContent(
      "Keep the same source text",
    );
  });

  it("normalizes CRLF only for display while copying the exact original bytes", async () => {
    const code = "const value = 1\r\nconsole.log(value)\r\n";
    const { container } = render(
      <CodeBlock
        variant="compact"
        code={code}
        language="mystery"
        copyLabel="코드 복사"
        copySuccessMessage="복사됨"
      />,
    );
    expect(container.querySelector("code")!.textContent).toBe(
      code.replace(/\r\n/g, "\n"),
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "코드 복사" }));
    });
    expect(writeText).toHaveBeenCalledExactlyOnceWith(code);
    expect(screen.getByRole("button", { name: "복사됨" })).toBeInTheDocument();
  });

  it("never marks new streamed content copied after an older pending write completes", async () => {
    let finish!: () => void;
    writeText.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const onCopy = vi.fn();
    const { rerender } = render(
      <CodeBlock variant="compact" code="const partial =" onCopy={onCopy} />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    });
    rerender(
      <CodeBlock
        variant="compact"
        code="const partial = 1\n"
        onCopy={onCopy}
      />,
    );
    await act(async () => {
      finish();
    });
    expect(
      screen.getByRole("button", { name: "Copy code" }),
    ).toBeInTheDocument();
    expect(onCopy).toHaveBeenCalledOnce();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("const partial =");
  });

  it("uses escaped plain text if highlighting cannot tokenize an unfinished fragment", () => {
    vi.mocked(sugar.highlight).mockImplementationOnce(() => {
      throw new Error("unfinished");
    });
    const code = '<script>\nconst incomplete = "';
    const { container } = render(<CodeBlock variant="compact" code={code} />);
    expect(container.querySelector("code")!.textContent).toBe(code);
    expect(container.querySelector("script")).toBeNull();
  });
});

import { createRef } from "react";
import { renderToString } from "react-dom/server.node";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { WebStylesProvider } from "../WebStylesProvider";

describe("Text and Pressable web styles", () => {
  it("shares Text's rules at SSR and keeps the tag, inline override, and unstyled contract", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Text as="h2" dot="text-base md:text-xl hover:hidden">
          First
        </Text>
        <Text as="h2" dot="text-base md:text-xl hover:hidden">
          Second
        </Text>
        <Text as="p" unstyled style={{ fontSize: 24 }}>
          Custom
        </Text>
      </WebStylesProvider>,
    );
    expect(html.match(/font-size: 16px/g)).toHaveLength(1);
    expect(html).toContain("@media (min-width: 768px)");
    expect(html).not.toContain("display: none");
    expect(html.match(/<h2 class="hua-text dot-/g)).toHaveLength(2);
    expect(html).toContain('<p style="font-size:24px">Custom</p>');
  });

  it("forwards the Pressable classes, slot ref, and parent-first disabled guard to the same host", () => {
    const ref = createRef<HTMLAnchorElement>();
    const calls: string[] = [];
    const tree = (disabled: boolean) => (
      <WebStylesProvider>
        <Pressable
          asChild
          disabled={disabled}
          dot="px-4 hover:px-8 disabled:opacity-50"
          onClick={() => calls.push("parent")}
        >
          <a
            href="#test"
            ref={ref}
            onClick={(event) => {
              calls.push("child");
              event.preventDefault();
            }}
          >
            Open
          </a>
        </Pressable>
      </WebStylesProvider>
    );
    const view = render(tree(false));
    const link = screen.getByRole("link");
    expect(link).toHaveClass("hua-pressable", "hua-pressable-touch");
    expect(link).not.toHaveAttribute("style");
    expect(ref.current).toBe(link);
    fireEvent.click(link);
    expect(calls).toEqual(["parent", "child"]);
    view.rerender(tree(true));
    expect(ref.current).toBe(link);
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("tabindex", "-1");
    expect(link).toHaveAttribute("data-dot-disabled");
    expect(fireEvent.click(link)).toBe(false);
    expect(calls).toEqual(["parent", "child"]);
  });

  it("keeps slotted style clears and important precedence on the compatibility path", () => {
    render(
      <WebStylesProvider>
        <Pressable asChild dot="pl-4 pr-8" disableMinTouch>
          <a href="#clear" style={{ paddingLeft: undefined }}>
            Clear
          </a>
        </Pressable>
      </WebStylesProvider>,
    );
    const link = screen.getByRole("link");
    expect(link.style.paddingLeft).toBe("");
    expect(link.style.paddingRight).toBe("32px");
    expect(link).not.toHaveClass("hua-pressable-touch");
    const html = renderToString(
      <WebStylesProvider>
        <Text dot="!text-base">Important</Text>
      </WebStylesProvider>,
    );
    expect(html).toContain('style="font-size:16px !important"');
  });
});

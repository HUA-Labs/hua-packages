import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { createRef, useEffect, useRef } from "react";
import {
  Icon,
  LoadingIcon,
  SuccessIcon,
  ErrorIcon,
  type IconProps,
} from "../Icon";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Icon semantic wrapper across its lifecycle", () => {
  it("gives a named icon one image role and hides its SVG child", () => {
    render(<Icon name="heart" aria-label="Favorite" />);
    const icon = screen.getByRole("img", { name: "Favorite" });
    expect(icon).toHaveAttribute("aria-hidden", "false");
    expect(icon.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
  it("keeps explicit hidden above a label and follows later prop changes", () => {
    const { rerender, container } = render(
      <Icon name="heart" aria-label="Favorite" aria-hidden />,
    );
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).toBeNull();
    rerender(
      <Icon name="heart" aria-label="New favorite" aria-hidden={false} />,
    );
    expect(
      screen.getByRole("img", { name: "New favorite" }),
    ).toBeInTheDocument();
  });
  it("keeps unlabeled resolved icons decorative", () => {
    const { container } = render(<Icon name="heart" />);
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).toBeNull();
  });
  it("honors hidden on a missing icon and exposes its diagnostic when requested", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container, rerender } = render(
      <Icon name={"missing-icon" as never} aria-label="Missing" aria-hidden />,
    );
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).toBeNull();
    rerender(
      <Icon
        name={"missing-icon" as never}
        aria-label="Missing"
        aria-hidden={false}
      />,
    );
    expect(screen.getByRole("img", { name: "Missing" })).toBeInTheDocument();
    rerender(<Icon name={"missing-icon" as never} />);
    expect(
      screen.getByRole("img", { name: /아이콘을 찾을 수 없음/ }),
    ).toBeInTheDocument();
  });
  it("preserves named/hidden semantics and inline size during SSR", () => {
    const html = renderToString(
      <Icon name="heart" aria-label="Favorite" size={32} />,
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-hidden="false"');
    expect(html).toContain("display:inline-flex");
    expect(html).toContain("width:32px");
    expect(html).not.toContain("<svg");
    expect(
      renderToString(<Icon name="heart" aria-label="Hidden" aria-hidden />),
    ).toContain('aria-hidden="true"');
  });
  it("keeps caller classes on the server span and client icon", () => {
    const rawClassName = "app-icon  opacity-50";
    const icon = (
      <Icon
        name="heart"
        aria-label="Favorite"
        className={rawClassName}
        classDot="md:mt-8"
        dot="opacity-75"
        style={{ opacity: 0.9 }}
      />
    );
    const server = document.createElement("div");
    server.innerHTML = renderToString(icon);
    const serverSpan = server.firstElementChild;
    expect(serverSpan?.getAttribute("class")).toMatch(
      new RegExp("^dot-\\S+ " + rawClassName + "$"),
    );
    expect(serverSpan).toHaveStyle({ opacity: "0.9" });

    render(icon);
    const clientSpan = screen.getByRole("img", { name: "Favorite" });
    expect(clientSpan.getAttribute("class")).toBe(
      serverSpan?.getAttribute("class"),
    );
    expect(clientSpan).toHaveStyle({ opacity: "0.9" });
    expect(clientSpan.querySelector("svg")).not.toHaveClass("app-icon");
  });
  it.each([null, false, 0, ""])(
    "keeps the generated class when a JS caller passes className=%s",
    (className) => {
      const icon = (
        <Icon
          name="heart"
          aria-label="Favorite"
          className={className as IconProps["className"]}
          classDot="md:mt-8"
        />
      );
      const server = document.createElement("div");
      server.innerHTML = renderToString(icon);
      const serverClass = server.firstElementChild?.getAttribute("class");
      expect(serverClass).toMatch(/^dot-\S+$/);

      render(icon);
      expect(screen.getByRole("img", { name: "Favorite" })).toHaveAttribute(
        "class",
        serverClass,
      );
    },
  );
  it("attaches the span ref before the parent mount effect", () => {
    const seen: string[] = [];
    function Parent() {
      const ref = useRef<HTMLSpanElement>(null);
      useEffect(() => {
        seen.push(ref.current?.tagName ?? "missing");
      }, []);
      return <Icon name="heart" ref={ref} />;
    }
    render(<Parent />);
    expect(seen).toEqual(["SPAN"]);
  });
  it("status shortcuts forward the actual span type and named image semantics", () => {
    const ref = createRef<HTMLSpanElement>();
    const { rerender } = render(<LoadingIcon ref={ref} />);
    expect(ref.current?.tagName).toBe("SPAN");
    expect(screen.getByRole("img", { name: "로딩 중" })).toBeInTheDocument();
    rerender(<SuccessIcon ref={ref} />);
    expect(screen.getByRole("img", { name: "성공" })).toBeInTheDocument();
    rerender(<ErrorIcon ref={ref} />);
    expect(screen.getByRole("img", { name: "오류" })).toBeInTheDocument();
  });
});

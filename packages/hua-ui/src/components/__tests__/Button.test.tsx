import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import userEvent from "@testing-library/user-event";
import { createDotConfig } from "@hua-labs/dot";
import { Button } from "../Button";
import { ButtonStylesProvider } from "../ButtonStyleContext";
import { WebStylesProvider } from "../WebStylesProvider";

describe("Button package CSS", () => {
  it("keeps fixed defaults out of the server HTML after opting in at the app boundary", () => {
    const html = renderToString(
      <ButtonStylesProvider>
        <Button>Save</Button>
        <Button size="icon" iconOnly aria-label="Add" icon={<svg />} />
      </ButtonStylesProvider>,
    );
    expect(html).not.toContain(" style=");
    expect(html).not.toContain("<style");
    expect(html).toContain('data-hua-button-size="icon"');
    expect(html).toContain('aria-label="Add"');
  });

  it.each([true, false])(
    "centers standalone icons and localizes loading with shared CSS %s",
    (shared) => {
      const buttons = (
        <>
          <Button
            iconOnly
            aria-label="Add"
            icon={<svg />}
            iconPosition="right"
          />
          <Button iconOnly aria-label="Save" loading loadingLabel="Saving" />
        </>
      );
      render(
        shared ? (
          <ButtonStylesProvider>{buttons}</ButtonStylesProvider>
        ) : (
          buttons
        ),
      );
      const icon = screen
        .getByRole("button", { name: "Add" })
        .querySelector("svg")!.parentElement!;
      const status = screen.getByRole("status");
      expect(status).toHaveTextContent("Saving");
      expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute(
        "aria-busy",
        "true",
      );
      if (shared) {
        expect(icon).toHaveClass("hua-button__icon-only");
        expect(status).toHaveAttribute("data-hua-icon-only");
      } else {
        expect(icon.style.display).toBe("inline-flex");
        for (const node of [status, icon]) {
          expect(node.style.marginLeft).toBe("");
          expect(node.style.marginRight).toBe("");
        }
      }
    },
  );

  it.each([true, false])(
    "replaces direct and slotted icons only while loading (CSS %s)",
    (shared) => {
      const example = (loading: boolean) => {
        const buttons = (
          <>
            <Button size="icon" iconOnly aria-label="Save" loading={loading}>
              <svg data-original="" />
            </Button>
            <Button
              size="icon"
              iconOnly
              aria-label="Open"
              loading={loading}
              asChild
            >
              <a href="#open">
                <svg data-original="" />
              </a>
            </Button>
            <Button loading={loading}>Submit</Button>
          </>
        );
        return shared ? (
          <ButtonStylesProvider>{buttons}</ButtonStylesProvider>
        ) : (
          buttons
        );
      };
      const { rerender } = render(example(true));
      const button = screen.getByRole("button", { name: "Save" });
      const link = screen.getByRole("link", { name: "Open" });
      expect(link).toHaveAttribute("href", "#open");
      expect(screen.getByText("Submit")).toHaveAttribute("aria-busy", "true");
      for (const host of [button, link]) {
        expect(host.querySelectorAll("svg")).toHaveLength(1);
        expect(host.querySelector('[role="status"] svg')).toBeInTheDocument();
      }
      rerender(example(false));
      for (const host of [button, link]) {
        expect(host.querySelector("svg[data-original]")).toBeInTheDocument();
        expect(host.querySelector('[role="status"]')).toBeNull();
      }
    },
  );

  it("emits shared geometry CSS for native and slotted Buttons with caller style intact", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Button dot="w-11 p-2">Native</Button>
        <Button href="#direct" dot="w-11 p-2">
          Direct
        </Button>
        <Button asChild dot="w-11 p-2" style={{ width: 40 }}>
          <a href="#child" style={{ width: 36 }}>
            Slotted
          </a>
        </Button>
      </WebStylesProvider>,
    );
    expect(html.match(/<style\b/g)).toHaveLength(1);
    expect(html).toContain("width: 44px");
    expect(html).not.toContain('style="width:44px');
    expect(html).toContain('style="width:36px"');
    expect(html).toContain('href="#direct"');
    expect(html).toContain('href="#child"');
  });

  it("retains inline precedence for opaque classes, disabled hosts and important rules", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Button className="legacy" dot="p-2">
          Legacy
        </Button>
        <Button asChild dot="p-2">
          <a href="#plain" className="legacy">
            Child
          </a>
        </Button>
        <Button dot="p-2" disabled>
          Disabled
        </Button>
        <Button dot="!p-2">Important</Button>
      </WebStylesProvider>,
    );
    expect(html).not.toContain("<style");
    expect(html.match(/style="padding-top:8px;/g)).toHaveLength(3);
    expect(html).toContain('style="padding:8px !important"');
  });

  it("keeps Dot geometry inline when caller or child styles roll back the layer", () => {
    const rollback = { padding: "revert-layer", width: "revert-layer" };
    const html = renderToString(
      <WebStylesProvider>
        <Button dot="p-2 w-11" style={rollback}>
          Native
        </Button>
        <Button asChild dot="p-2 w-11">
          <a href="#child" style={rollback}>
            Slotted
          </a>
        </Button>
      </WebStylesProvider>,
    );
    expect(html).not.toContain("<style");
    expect(html.match(/width:revert-layer/g)).toHaveLength(2);
    expect(html.match(/padding:revert-layer/g)).toHaveLength(2);
  });

  it("emits project token overrides once for repeated buttons", () => {
    try {
      createDotConfig({ theme: { spacing: { "6": "40px" } } });
      const html = renderToString(
        <>
          <ButtonStylesProvider>
            <Button>One</Button>
          </ButtonStylesProvider>
          <ButtonStylesProvider>
            <Button>Two</Button>
          </ButtonStylesProvider>
        </>,
      );
      expect(html.match(/<style\b/g)).toHaveLength(1);
      expect(html).toContain("--hua-button-size-md-padding-left: 40px");
      expect(html.match(/<button[^>]+data-hua-button-theme=/g)).toHaveLength(2);
      expect(html).not.toContain(" style=");
    } finally {
      createDotConfig();
    }
  });
});

describe("Button", () => {
  it("restores its component border after caller border shorthand is removed", () => {
    const { rerender } = render(
      <Button style={{ border: "3px dashed red" }}>Changing caller</Button>,
    );
    const button = screen.getByRole("button", { name: "Changing caller" });
    for (const border of [undefined, null, ""] as const) {
      rerender(
        <Button style={{ border: "3px dashed red" }}>Changing caller</Button>,
      );
      expect(button.style.borderWidth).toBe("3px");
      expect(button.style.borderStyle).toBe("dashed");

      rerender(
        <Button style={{ border } as React.CSSProperties}>
          Changing caller
        </Button>,
      );
      expect(button.style.borderWidth).toBe("");
      expect(button.style.borderStyle).toBe("");

      rerender(<Button style={{}}>Changing caller</Button>);
      expect(button.style.borderWidth).toBe("0px");
      expect(button.style.borderStyle).toBe("solid");
      expect(button.style.borderRadius).toBe("6px");
      expect(screen.getByRole("button", { name: "Changing caller" })).toBe(
        button,
      );
    }
  });

  it.each([
    ["default", "0px"],
    ["destructive", "0px"],
    ["secondary", "0px"],
    ["ghost", "0px"],
    ["link", "0px"],
    ["gradient", "0px"],
    ["outline", "1px"],
    ["neon", "1px"],
    ["glass", "1px"],
  ] as const)(
    "owns the %s border without an application reset",
    (variant, width) => {
      render(<Button variant={variant}>Border owner</Button>);
      const button = screen.getByRole("button", { name: "Border owner" });
      expect(button.style.borderWidth).toBe(width);
      expect(button.style.borderStyle).toBe("solid");
    },
  );

  it("retains explicit variant borders while changing glass, outline, and default", () => {
    const { rerender } = render(<Button variant="glass">Changing</Button>);
    const button = screen.getByRole("button", { name: "Changing" });
    for (const variant of ["outline", "default", "neon", "default"] as const) {
      rerender(<Button variant={variant}>Changing</Button>);
      expect(button.style.borderWidth).toBe(
        variant === "outline" || variant === "neon" ? "1px" : "0px",
      );
      expect(button.style.borderStyle).toBe("solid");
    }
  });

  it("keeps caller dot/style borders above focus and disabled states", () => {
    const { rerender } = render(
      <Button dot="border-2 border-dashed">Caller</Button>,
    );
    const button = screen.getByRole("button", { name: "Caller" });
    fireEvent.focus(button);
    expect(button.style.borderWidth).toBe("2px");
    expect(button.style.borderStyle).toBe("dashed");
    rerender(
      <Button
        disabled
        dot="border-2 border-dashed"
        style={{ borderWidth: 4, borderStyle: "dotted" }}
      >
        Caller
      </Button>,
    );
    expect(button).toBeDisabled();
    expect(button.style.borderWidth).toBe("4px");
    expect(button.style.borderStyle).toBe("dotted");
  });

  it("leaves border ownership to the caller in unstyled mode", () => {
    const { rerender } = render(<Button unstyled>Plain</Button>);
    const button = screen.getByRole("button", { name: "Plain" });
    expect(button.style.borderWidth).toBe("");
    expect(button.style.borderStyle).toBe("");
    rerender(
      <Button unstyled dot="border-2 border-dashed">
        Plain
      </Button>,
    );
    expect(button.style.borderWidth).toBe("2px");
    expect(button.style.borderStyle).toBe("dashed");
  });

  it("supports the existing ghost XL API with its current dimensions", () => {
    render(
      <Button variant="ghost" size="xl">
        Ghost XL
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Ghost XL" });
    expect(button.style.height).toBe("56px");
    expect(button.style.padding).toBe("16px 40px");
    expect(button.style.borderRadius).toBe("10px");
    expect(button.style.borderWidth).toBe("0px");
  });

  it.each(["default", "destructive", "secondary", "link"] as const)(
    "retains caller dot/style through %s hover, active and focus states",
    (variant) => {
      const { rerender } = render(
        <Button
          variant={variant}
          hover="scale"
          dot="bg-[#123456]"
          style={{ color: "rgb(9, 8, 7)" }}
        >
          Override
        </Button>,
      );
      const button = screen.getByRole("button", { name: "Override" });
      for (const event of [
        fireEvent.mouseEnter,
        fireEvent.mouseDown,
        fireEvent.focus,
      ]) {
        event(button);
        expect(button.style.backgroundColor).toBe("rgb(18, 52, 86)");
        expect(button.style.color).toBe("rgb(9, 8, 7)");
      }
      expect(button.style.transform).toBe("scale(0.985)");
      rerender(
        <Button
          variant={variant}
          hover="scale"
          dot="bg-[#123456]"
          style={{ backgroundColor: "rgb(1, 2, 3)" }}
        >
          Override
        </Button>,
      );
      expect(button.style.backgroundColor).toBe("rgb(1, 2, 3)");
      fireEvent.mouseUp(button);
      fireEvent.mouseLeave(button);
      fireEvent.blur(button);
      expect(button.style.backgroundColor).toBe("rgb(1, 2, 3)");
      expect(button.style.transform).toBe("");
      rerender(<Button variant={variant}>Override</Button>);
      expect(button.style.backgroundColor).not.toBe("rgb(1, 2, 3)");
      expect(button.style.color).not.toBe("rgb(9, 8, 7)");
    },
  );

  it("should render button element", () => {
    render(<Button>Click me</Button>);

    const button = screen.getByRole("button", { name: "Click me" });
    expect(button).toBeInTheDocument();
  });

  it("should call onClick when clicked", async () => {
    const handleClick = vi.fn();
    const user = userEvent.setup();

    render(<Button onClick={handleClick}>Click me</Button>);

    const button = screen.getByRole("button");
    await user.click(button);

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("preserves an explicit submit type and submits its owner form", async () => {
    const handleSubmit = vi.fn((event: React.FormEvent) =>
      event.preventDefault(),
    );
    const user = userEvent.setup();

    render(
      <form onSubmit={handleSubmit}>
        <Button type="submit">Submit form</Button>
      </form>,
    );

    const button = screen.getByRole("button", { name: "Submit form" });
    expect(button).toHaveAttribute("type", "submit");
    await user.click(button);
    expect(handleSubmit).toHaveBeenCalledTimes(1);
  });

  it("defaults native buttons to a non-submitting button type", () => {
    render(<Button>Safe default</Button>);
    expect(
      screen.getByRole("button", { name: "Safe default" }),
    ).toHaveAttribute("type", "button");
  });

  it("should be disabled when disabled prop is set", () => {
    render(<Button disabled>Disabled</Button>);

    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-disabled", "true");
  });

  it("should show loading state", () => {
    render(<Button loading>Loading</Button>);

    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  it("should render as anchor when href is provided", () => {
    render(<Button href="/test">Link</Button>);

    const link = screen.getByRole("link");
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/test");
  });

  it("should apply variant styles via inline style", () => {
    const { container } = render(<Button variant="destructive">Delete</Button>);

    const button = container.querySelector("button");
    expect(button).toHaveStyle({ backgroundColor: "var(--color-destructive)" });
  });

  it("owns loading semantics and activation through asChild", () => {
    const buttonClick = vi.fn();
    const childClick = vi.fn();
    render(
      <Button
        asChild
        loading
        aria-busy={false}
        aria-disabled={false}
        onClick={buttonClick}
      >
        <a
          href="/save"
          className="consumer-link"
          style={{ color: "red" }}
          onClick={childClick}
        >
          Save
        </a>
      </Button>,
    );

    const link = screen.getByRole("link", { name: /save/i });
    expect(link).toHaveAttribute("aria-busy", "true");
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("tabindex", "-1");
    expect(link).toHaveClass("consumer-link");
    expect(link.style.color).toBe("red");
    expect(screen.getByRole("status")).toHaveTextContent("로딩 중");

    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(buttonClick).not.toHaveBeenCalled();
    expect(childClick).not.toHaveBeenCalled();
  });

  it("preserves non-loading asChild props, ref, and event composition", async () => {
    const buttonClick = vi.fn();
    const childClick = vi.fn();
    const ref = React.createRef<HTMLAnchorElement>();
    const user = userEvent.setup();
    render(
      <Button asChild ref={ref} aria-busy onClick={buttonClick}>
        <a
          href="#save"
          className="consumer-link"
          style={{ color: "red" }}
          onClick={childClick}
        >
          Save
        </a>
      </Button>,
    );

    const link = screen.getByRole("link", { name: "Save" });
    expect(ref.current).toBe(link);
    expect(link).toHaveAttribute("href", "#save");
    expect(link).toHaveAttribute("aria-busy", "true");
    expect(link).toHaveClass("consumer-link");
    expect(link.style.color).toBe("red");
    await user.click(link);
    expect(buttonClick).toHaveBeenCalledTimes(1);
    expect(childClick).toHaveBeenCalledTimes(1);
  });

  it("preserves an exact string-only child contract without adornments", () => {
    function StringOnlyChild({
      children,
      ...props
    }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { children: string }) {
      return <a {...props}>{children.toUpperCase()}</a>;
    }

    render(
      <Button asChild>
        <StringOnlyChild href="#save">save</StringOnlyChild>
      </Button>,
    );

    expect(screen.getByRole("link", { name: "SAVE" })).toHaveAttribute(
      "href",
      "#save",
    );
  });

  it("preserves generated and opaque raw classes in native and anchor modes", () => {
    const { rerender } = render(
      <Button classDot="hover:p-2" className="raw__button--hash">
        Native
      </Button>,
    );
    const native = screen.getByRole("button");
    expect(native.className).toContain("dot-");
    expect(native).toHaveClass("raw__button--hash");

    rerender(
      <Button href="#anchor" classDot="hover:p-2" className="raw__anchor--hash">
        Anchor
      </Button>,
    );
    const anchor = screen.getByRole("link");
    expect(anchor.className).toContain("dot-");
    expect(anchor).toHaveClass("raw__anchor--hash");
  });

  it("orders generated, raw, and asChild classes without token loss", () => {
    render(
      <Button asChild classDot="hover:p-2" className="raw__button--hash">
        <a className="child-class" href="#child">
          Child
        </a>
      </Button>,
    );
    const link = screen.getByRole("link");
    const tokens = link.className.split(" ").filter(Boolean);
    expect(tokens[0]).toMatch(/^dot-/);
    expect(tokens).toContain("raw__button--hash");
    expect(tokens.at(-1)).toBe("child-class");
    expect(link.className.match(/raw__button--hash/g)).toHaveLength(1);
  });

  it("removes owned visual defaults in unstyled mode while preserving dot and style", () => {
    render(
      <Button
        unstyled
        className="raw-button"
        dot="m-2"
        style={{ color: "purple" }}
      >
        Plain
      </Button>,
    );
    const button = screen.getByRole("button");
    expect(button).toHaveClass("raw-button");
    expect(button.style.display).toBe("");
    expect(button.style.backgroundColor).toBe("");
    expect(button.style.margin).not.toBe("");
    expect(button.style.color).toBe("purple");
    expect(button).not.toHaveAttribute("unstyled");
  });

  it("does not reintroduce default variant visuals while unstyled is hovered", () => {
    render(<Button unstyled>Plain hover</Button>);
    const button = screen.getByRole("button");
    expect(button.style.opacity).toBe("");
    expect(button.style.transform).toBe("");

    fireEvent.mouseEnter(button);
    expect(button.style.opacity).toBe("");
    expect(button.style.transform).toBe("");

    fireEvent.mouseLeave(button);
    expect(button.style.opacity).toBe("");
    expect(button.style.transform).toBe("");
  });

  it("preserves an explicitly requested hover effect while unstyled", () => {
    render(
      <Button unstyled hover="scale">
        Requested hover
      </Button>,
    );
    const button = screen.getByRole("button");
    expect(button.style.transition).toContain("transform");

    fireEvent.mouseEnter(button);
    expect(button.style.transform).toBe("scale(1.015)");
  });

  it("keeps default hover and press free of scale and shadow", () => {
    render(<Button>Default appearance</Button>);
    const button = screen.getByRole("button", { name: "Default appearance" });
    expect(button.style.boxShadow).toBe("none");
    fireEvent.mouseEnter(button);
    expect(button.style.transform).toBe("");
    fireEvent.mouseDown(button);
    expect(button.style.transform).toBe("");
    expect(button.style.boxShadow).toBe("none");
  });

  it.each(["native", "anchor", "asChild"] as const)(
    "keeps explicit unstyled style final over requested %s hover and clears it when disabled",
    (mode) => {
      const renderButton = (disabled = false) =>
        mode === "native" ? (
          <Button
            unstyled
            hover="scale"
            disabled={disabled}
            style={{ transform: "rotate(10deg)" }}
          >
            Native precedence
          </Button>
        ) : mode === "anchor" ? (
          <Button
            href="#precedence"
            unstyled
            hover="scale"
            disabled={disabled}
            style={{ transform: "rotate(10deg)" }}
          >
            Anchor precedence
          </Button>
        ) : (
          <Button
            asChild
            unstyled
            hover="scale"
            disabled={disabled}
            style={{ transform: "rotate(10deg)" }}
          >
            <a href="#precedence">Child precedence</a>
          </Button>
        );

      const { rerender } = render(renderButton());
      const target = screen.getByRole(mode === "native" ? "button" : "link");
      expect(target.style.transform).toBe("rotate(10deg)");

      fireEvent.mouseEnter(target);
      expect(target.style.transform).toBe("rotate(10deg)");

      rerender(renderButton(true));
      expect(target.style.transform).toBe("rotate(10deg)");

      rerender(renderButton());
      expect(target.style.transform).toBe("rotate(10deg)");
    },
  );

  it.each(["native", "anchor", "asChild"] as const)(
    "suppresses held unstyled %s hover across a disabled transition",
    (mode) => {
      const renderButton = (disabled = false) =>
        mode === "native" ? (
          <Button unstyled hover="scale" disabled={disabled}>
            Native disabled transition
          </Button>
        ) : mode === "anchor" ? (
          <Button
            href="#disabled-transition"
            unstyled
            hover="scale"
            disabled={disabled}
          >
            Anchor disabled transition
          </Button>
        ) : (
          <Button asChild unstyled hover="scale" disabled={disabled}>
            <a href="#disabled-transition">Child disabled transition</a>
          </Button>
        );

      const { rerender } = render(renderButton());
      const target = screen.getByRole(mode === "native" ? "button" : "link");
      fireEvent.mouseEnter(target);
      expect(target.style.transform).toBe("scale(1.015)");

      rerender(renderButton(true));
      expect(target.style.transform).toBe("");

      rerender(renderButton());
      expect(target.style.transform).toBe("");
    },
  );

  it.each(["disabled", "loading"] as const)(
    "guards %s asChild capture before Button and child callbacks",
    (blockedState) => {
      const buttonCapture = vi.fn();
      const childCapture = vi.fn();
      render(
        <Button
          asChild
          unstyled
          onClickCapture={buttonCapture}
          {...(blockedState === "disabled"
            ? { disabled: true }
            : { loading: true })}
        >
          <a href="#blocked-capture" onClickCapture={childCapture}>
            Blocked capture
          </a>
        </Button>,
      );

      const click = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      screen.getByRole("link").dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
      expect(buttonCapture).not.toHaveBeenCalled();
      expect(childCapture).not.toHaveBeenCalled();
    },
  );

  it("composes enabled asChild capture parent-first exactly once", () => {
    const order: string[] = [];
    render(
      <Button asChild unstyled onClickCapture={() => order.push("button")}>
        <a href="#enabled-capture" onClickCapture={() => order.push("child")}>
          Enabled capture
        </a>
      </Button>,
    );

    fireEvent.click(screen.getByRole("link"));
    expect(order).toEqual(["button", "child"]);
  });

  it.each(["disabled", "loading"] as const)(
    "guards %s anchor capture before the Button callback",
    (blockedState) => {
      const capture = vi.fn();
      render(
        <Button
          href="#blocked-anchor-capture"
          unstyled
          onClickCapture={capture}
          {...(blockedState === "disabled"
            ? { disabled: true }
            : { loading: true })}
        >
          Blocked anchor capture
        </Button>,
      );

      const click = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      screen.getByRole("link").dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
      expect(capture).not.toHaveBeenCalled();
    },
  );

  it("keeps enabled anchor capture exactly once", () => {
    const capture = vi.fn();
    render(
      <Button href="#enabled-anchor-capture" unstyled onClickCapture={capture}>
        Enabled anchor capture
      </Button>,
    );

    fireEvent.click(screen.getByRole("link"));
    expect(capture).toHaveBeenCalledTimes(1);
  });

  it.each(["native", "anchor", "asChild"] as const)(
    "composes %s Button-level focus and mouse handlers with internal state exactly once",
    (mode) => {
      const calls = {
        focus: vi.fn(),
        blur: vi.fn(),
        enter: vi.fn(),
        leave: vi.fn(),
        down: vi.fn(),
        up: vi.fn(),
      };
      const childCalls = {
        focus: vi.fn(),
        blur: vi.fn(),
        enter: vi.fn(),
        leave: vi.fn(),
        down: vi.fn(),
        up: vi.fn(),
      };
      const common = {
        hover: "springy" as const,
        onFocus: calls.focus,
        onBlur: calls.blur,
        onMouseEnter: calls.enter,
        onMouseLeave: calls.leave,
        onMouseDown: calls.down,
        onMouseUp: calls.up,
      };

      render(
        mode === "native" ? (
          <Button {...common}>Native events</Button>
        ) : mode === "anchor" ? (
          <Button href="#events" {...common}>
            Anchor events
          </Button>
        ) : (
          <Button asChild {...common}>
            <a
              href="#events"
              onFocus={childCalls.focus}
              onBlur={childCalls.blur}
              onMouseEnter={childCalls.enter}
              onMouseLeave={childCalls.leave}
              onMouseDown={childCalls.down}
              onMouseUp={childCalls.up}
            >
              Child events
            </a>
          </Button>
        ),
      );
      const target = screen.getByRole(mode === "native" ? "button" : "link");
      const initialShadow = target.style.boxShadow;

      fireEvent.focus(target);
      expect(target.style.boxShadow).not.toBe(initialShadow);
      fireEvent.mouseEnter(target);
      expect(target.style.transform).toBe("scale(1.015)");
      fireEvent.mouseDown(target);
      expect(target.style.transform).toBe("scale(0.985)");
      fireEvent.mouseUp(target);
      fireEvent.mouseLeave(target);
      fireEvent.blur(target);

      for (const callback of Object.values(calls)) {
        expect(callback).toHaveBeenCalledTimes(1);
      }
      for (const callback of Object.values(childCalls)) {
        expect(callback).toHaveBeenCalledTimes(mode === "asChild" ? 1 : 0);
      }
      expect(target.style.boxShadow).toBe(initialShadow);
      expect(target.style.transform).toBe("");
    },
  );

  it("preserves Slot parent-first and defaultPrevented child suppression", () => {
    const order: string[] = [];
    render(
      <Button
        asChild
        onMouseDown={(event) => {
          order.push("button");
          event.preventDefault();
        }}
      >
        <a
          href="#suppressed"
          onMouseDown={() => {
            order.push("child");
          }}
        >
          Suppressed child
        </a>
      </Button>,
    );

    const down = new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
    });
    fireEvent(screen.getByRole("link"), down);
    expect(down.defaultPrevented).toBe(true);
    expect(order).toEqual(["button"]);
  });

  it.each(["native", "anchor", "asChild"] as const)(
    "hydrates deterministic %s class bytes without replacing the server node",
    async (mode) => {
      const rawClass = `raw__${mode}--hash`;
      const element =
        mode === "native" ? (
          <Button classDot="hover:p-2" className={rawClass}>
            Native hydrate
          </Button>
        ) : mode === "anchor" ? (
          <Button href="#hydrate" classDot="hover:p-2" className={rawClass}>
            Anchor hydrate
          </Button>
        ) : (
          <Button asChild classDot="hover:p-2" className={rawClass}>
            <a className="child-hydrate" href="#hydrate">
              Child hydrate
            </a>
          </Button>
        );
      const serverMarkup = renderToString(element);
      const container = document.createElement("div");
      container.innerHTML = serverMarkup;
      const serverNode = container.firstElementChild;
      const recoverable = vi.fn();
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined);
      let root: ReturnType<typeof hydrateRoot> | undefined;

      try {
        await React.act(async () => {
          root = hydrateRoot(container, element, {
            onRecoverableError: recoverable,
          });
          await Promise.resolve();
        });

        const hydrated = container.firstElementChild as HTMLElement;
        expect(hydrated).toBe(serverNode);
        expect(container.innerHTML).toBe(serverMarkup);
        expect(hydrated.tagName).toBe(mode === "native" ? "BUTTON" : "A");
        expect(
          hydrated.className.match(new RegExp(rawClass, "g")),
        ).toHaveLength(1);
        expect(hydrated.className.match(/dot-/g)).toHaveLength(1);
        if (mode === "asChild") {
          expect(hydrated.className.match(/child-hydrate/g)).toHaveLength(1);
        }
        expect(recoverable).not.toHaveBeenCalled();
        expect(consoleError).not.toHaveBeenCalled();
      } finally {
        await React.act(async () => root?.unmount());
        consoleError.mockRestore();
      }
    },
  );
});

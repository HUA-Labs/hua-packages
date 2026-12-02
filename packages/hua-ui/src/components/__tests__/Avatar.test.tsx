import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Avatar, AvatarFallback, AvatarImage } from "../Avatar";
import { WebStylesProvider } from "../WebStylesProvider";

describe("Avatar", () => {
  it("retries each changed source after failure, including a previously failed URL", () => {
    const { rerender } = render(
      <Avatar src="/a.png" alt="Ada" fallbackText="AE" />,
    );
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByText("AE")).toBeInTheDocument();
    rerender(<Avatar src="/b.png" alt="Ada" fallbackText="AE" />);
    expect(screen.getByRole("img")).toHaveAttribute("src", "/b.png");
    rerender(<Avatar src="/a.png" alt="Ada" fallbackText="AE" />);
    expect(screen.getByRole("img")).toHaveAttribute("src", "/a.png");
    fireEvent.error(screen.getByRole("img"));
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("recognizes an already completed broken image on attachment", () => {
    const complete = vi
      .spyOn(HTMLImageElement.prototype, "complete", "get")
      .mockReturnValue(true);
    const natural = vi
      .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
      .mockReturnValue(0);
    try {
      render(<Avatar src="/cached-broken.png" alt="Ada" fallbackText="AE" />);
      expect(screen.getByText("AE")).toBeInTheDocument();
      expect(screen.queryByRole("img")).not.toBeInTheDocument();
    } finally {
      complete.mockRestore();
      natural.mockRestore();
    }
  });

  it("preserves explicitly decorative alt and the omitted-alt default", () => {
    const { container, rerender } = render(<Avatar src="/a.png" alt="" />);
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
    rerender(<Avatar src="/a.png" />);
    expect(container.querySelector("img")).toHaveAttribute("alt", "avatar");
  });
  it("should render image when src provided", () => {
    render(<Avatar src="/avatar.jpg" alt="User" />);

    const img = screen.getByRole("img");
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("src", "/avatar.jpg");
    expect(img).toHaveAttribute("alt", "User");
  });

  it("should show fallback when no image", () => {
    render(<Avatar alt="John Doe" />);

    const fallback = screen.getByText("J");
    expect(fallback).toBeInTheDocument();
  });

  it("should show fallback when image fails to load", () => {
    render(<Avatar src="/broken.jpg" alt="User" />);

    const img = screen.getByRole("img");
    fireEvent.error(img);

    const fallback = screen.getByText("U");
    expect(fallback).toBeInTheDocument();
  });

  it("should use fallbackText when provided", () => {
    render(<Avatar fallbackText="JD" alt="John Doe" />);

    const fallback = screen.getByText("JD");
    expect(fallback).toBeInTheDocument();
  });

  it("should use children as fallback", () => {
    render(<Avatar alt="User">AB</Avatar>);

    const fallback = screen.getByText("AB");
    expect(fallback).toBeInTheDocument();
  });

  it("should apply small size variant via inline style", () => {
    const { container } = render(<Avatar size="sm" alt="User" />);

    const avatar = container.querySelector("div");
    // w-8 h-8 = 32px (dot engine produces px values)
    expect(avatar).toHaveStyle({ width: "32px" });
    expect(avatar).toHaveStyle({ height: "32px" });
  });

  it("should apply medium size variant (default) via inline style", () => {
    const { container } = render(<Avatar alt="User" />);

    const avatar = container.querySelector("div");
    // w-10 h-10 = 40px
    expect(avatar).toHaveStyle({ width: "40px" });
    expect(avatar).toHaveStyle({ height: "40px" });
  });

  it("should apply large size variant via inline style", () => {
    const { container } = render(<Avatar size="lg" alt="User" />);

    const avatar = container.querySelector("div");
    // w-12 h-12 = 48px
    expect(avatar).toHaveStyle({ width: "48px" });
    expect(avatar).toHaveStyle({ height: "48px" });
  });

  it("should apply glass variant styles via inline style", () => {
    const { container } = render(<Avatar variant="glass" alt="User" />);

    const avatar = container.querySelector("div");
    // glass variant adds backdrop-blur-sm (backdropFilter) and GLASS_EXTRAS (boxShadow)
    expect(avatar).toBeInTheDocument();
    expect(avatar?.style.boxShadow).toBeTruthy();
  });

  it("should apply rounded-full style", () => {
    const { container } = render(<Avatar alt="User" />);

    const avatar = container.querySelector("div");
    // rounded-full = borderRadius: 9999px
    expect(avatar).toHaveStyle({ borderRadius: "9999px" });
  });
});

describe.each([false, true])(
  "Avatar parts with WebStylesProvider=%s",
  (provider) => {
    it("preserves unowned DOM styles and distinguishes clearing a gap from withdrawing it", () => {
      function parts(dot: string, style?: React.CSSProperties, title?: string) {
        const props = { dot, style, title };
        const children = (
          <>
            <AvatarImage data-testid="image" {...props} />
            <AvatarFallback data-testid="fallback" {...props} />
          </>
        );
        return provider ? (
          <WebStylesProvider>{children}</WebStylesProvider>
        ) : (
          children
        );
      }
      const { rerender } = render(parts("p-1 md:p-2"));
      const hosts = ["image", "fallback"].map((id) => screen.getByTestId(id));
      for (const host of hosts) {
        host.style.gap = "9px";
        host.style.border = "3px dashed red";
      }
      rerender(parts("p-1 md:p-2", undefined, "updated"));
      for (const host of hosts) {
        expect(host.style.gap).toBe("9px");
        expect(host.style.border).toBe("3px dashed red");
      }
      rerender(parts("gap-4"));
      for (const host of hosts) expect(host.style.gap).toBe("16px");
      rerender(parts("gap-4", { gap: "" }));
      for (const host of hosts) expect(host.style.gap).toBe("");
      rerender(parts("gap-4", { rowGap: "" }));
      for (const host of hosts) {
        expect(host.style.rowGap).toBe("");
        expect(host.style.columnGap).toBe("16px");
      }
      rerender(parts("gap-4"));
      for (const host of hosts) expect(host.style.gap).toBe("16px");
    });
  },
);

it("keeps caller classes and the remaining gap on conditional Avatar parts", () => {
  function parts(className: unknown, style: React.CSSProperties) {
    // JavaScript consumers can pass DOM values outside the public string type.
    const props = {
      className: className as string,
      style,
      dot: "gap-4 md:gap-8",
    };
    return (
      <WebStylesProvider>
        <AvatarImage data-testid="image" {...props} />
        <AvatarFallback data-testid="fallback" {...props} />
      </WebStylesProvider>
    );
  }
  const gap = { gap: "9px 15px" };
  const { rerender } = render(parts(false, { ...gap, rowGap: "12px" }));
  const hosts = ["image", "fallback"].map((id) => screen.getByTestId(id));
  const classes = hosts.map((host) => host.className);
  rerender(parts(0, gap));
  hosts.forEach((host, i) => {
    expect(host.style.gap).toBe("9px 15px");
    expect(host.className).toBe(classes[i] + " 0");
  });
  rerender(parts(null, { ...gap, columnGap: "12px" }));
  rerender(parts("a  b", gap));
  hosts.forEach((host, i) => {
    expect(host.style.gap).toBe("9px 15px");
    expect(host.className).toBe(classes[i] + " a  b");
  });
});

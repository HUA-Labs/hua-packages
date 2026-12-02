import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LanguageToggle } from "../LanguageToggle";

describe("LanguageToggle", () => {
  it("should render current language flag", () => {
    render(<LanguageToggle currentLanguage="ko" />);
    expect(screen.getByText("🇰🇷")).toBeInTheDocument();
  });

  it("should cycle to next language on button click", () => {
    const handleChange = vi.fn();
    render(
      <LanguageToggle currentLanguage="ko" onLanguageChange={handleChange} />,
    );
    fireEvent.click(screen.getByText("🇰🇷"));
    expect(handleChange).toHaveBeenCalledWith("en");
  });

  it("should wrap around languages", () => {
    const handleChange = vi.fn();
    render(
      <LanguageToggle currentLanguage="zh" onLanguageChange={handleChange} />,
    );
    fireEvent.click(screen.getByText("🇨🇳"));
    expect(handleChange).toHaveBeenCalledWith("ko");
  });

  it("should show label when showLabel is true", () => {
    render(<LanguageToggle showLabel currentLanguage="en" />);
    expect(screen.getByText("English")).toBeInTheDocument();
  });

  it("should render dropdown variant", () => {
    render(<LanguageToggle variant="dropdown" currentLanguage="ko" />);
    fireEvent.click(screen.getByText("🇰🇷"));
    // Dropdown opens, showing all languages
    expect(screen.getByText("English")).toBeInTheDocument();
    expect(screen.getByText("日本語")).toBeInTheDocument();
  });

  it("should select language from dropdown", () => {
    const handleChange = vi.fn();
    render(
      <LanguageToggle
        variant="dropdown"
        currentLanguage="ko"
        onLanguageChange={handleChange}
      />,
    );
    fireEvent.click(screen.getByText("🇰🇷"));
    fireEvent.click(screen.getByText("English"));
    expect(handleChange).toHaveBeenCalledWith("en");
  });

  it("should render icon variant", () => {
    render(<LanguageToggle variant="icon" currentLanguage="ko" />);
    fireEvent.click(screen.getByText("🇰🇷"));
    expect(screen.getByText("한국어")).toBeInTheDocument();
  });

  it("should close dropdown on outside click", () => {
    render(<LanguageToggle variant="dropdown" currentLanguage="ko" />);
    fireEvent.click(screen.getByText("🇰🇷"));
    expect(screen.getByText("English")).toBeInTheDocument();
    // Click outside
    fireEvent.mouseDown(document.body);
    expect(screen.queryByText("English")).not.toBeInTheDocument();
  });

  it("should apply custom dot style", () => {
    const { container } = render(<LanguageToggle style={{ opacity: 0.5 }} />);
    const button = container.querySelector("button");
    expect(button).toBeTruthy();
    expect(button?.style.opacity).toBe("0.5");
  });

  it.each(["button", "dropdown", "icon"] as const)(
    "forwards the %s native root without republishing a stable ref on rerender",
    (variant) => {
      const attached = vi.fn();
      const cleanup = vi.fn();
      const ref = (node: HTMLElement | null) => {
        if (!node) return;
        attached(node);
        return cleanup;
      };
      const { container, rerender, unmount } = render(
        <LanguageToggle variant={variant} ref={ref} data-ref-target="" />,
      );
      const root = container.querySelector("[data-ref-target]");
      expect(root?.tagName).toBe(variant === "button" ? "BUTTON" : "DIV");
      expect(attached).toHaveBeenCalledExactlyOnceWith(root);
      rerender(
        <LanguageToggle
          variant={variant}
          ref={ref}
          data-ref-target=""
          currentLanguage="en"
          style={{ opacity: 0.6 }}
        />,
      );
      expect(attached).toHaveBeenCalledTimes(1);
      expect(cleanup).not.toHaveBeenCalled();
      unmount();
      expect(cleanup).toHaveBeenCalledTimes(1);
    },
  );

  it("replaces caller refs while retaining private outside-click containment", () => {
    const cleanupA = vi.fn();
    const cleanupB = vi.fn();
    const attachedB = vi.fn();
    const refA = (node: HTMLElement | null) => (node ? cleanupA : undefined);
    const refB = (node: HTMLElement | null) => {
      if (!node) return;
      attachedB(node);
      return cleanupB;
    };
    const { container, rerender, unmount } = render(
      <LanguageToggle variant="dropdown" ref={refA} />,
    );
    const root = container.firstElementChild;
    rerender(<LanguageToggle variant="dropdown" ref={refB} />);
    expect(cleanupA).toHaveBeenCalledTimes(1);
    expect(attachedB).toHaveBeenCalledExactlyOnceWith(root);
    fireEvent.click(screen.getByRole("button"));
    fireEvent.mouseDown(root!);
    expect(screen.getByText("English")).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByText("English")).not.toBeInTheDocument();
    unmount();
    expect(cleanupB).toHaveBeenCalledTimes(1);
  });

  it("releases the old root before attaching a different native variant", () => {
    const attached = vi.fn();
    const cleanup = vi.fn();
    const ref = (node: HTMLElement | null) => {
      if (!node) return;
      attached(node);
      return cleanup;
    };
    const { container, rerender, unmount } = render(
      <LanguageToggle variant="dropdown" ref={ref} />,
    );
    rerender(<LanguageToggle variant="button" ref={ref} />);
    expect(attached).toHaveBeenCalledTimes(2);
    expect(attached).toHaveBeenLastCalledWith(container.firstElementChild);
    expect(container.firstElementChild?.tagName).toBe("BUTTON");
    expect(cleanup).toHaveBeenCalledTimes(1);
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(2);
  });
});

describe("LanguageToggle form ownership", () => {
  it.each(["button", "dropdown", "icon"] as const)(
    "keeps %s actions out of ancestor submission",
    (variant) => {
      const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
      const changed = vi.fn();
      render(
        <form onSubmit={submit}>
          <LanguageToggle
            variant={variant}
            currentLanguage="ko"
            onLanguageChange={changed}
          />
        </form>,
      );
      fireEvent.click(screen.getByRole("button"));
      if (variant !== "button") fireEvent.click(screen.getByText("English"));
      expect(changed).toHaveBeenCalledWith("en");
      expect(submit).not.toHaveBeenCalled();
    },
  );
});

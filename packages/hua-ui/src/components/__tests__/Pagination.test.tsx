import { describe, it, expect, vi } from "vitest";
import { createRef } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { IconProvider } from "../Icon";
import {
  Pagination,
  PaginationMinimal,
  PaginationOutlined,
  PaginationWithInfo,
} from "../Pagination";
import { WebStylesProvider } from "../WebStylesProvider";

describe("Pagination", () => {
  it.each([
    Pagination,
    PaginationOutlined,
    PaginationMinimal,
    PaginationWithInfo,
  ])(
    "preserves the controls ref, caller class, and generated wrapper styles",
    (Component) => {
      const ref = createRef<HTMLDivElement>();
      render(
        <WebStylesProvider>
          <Component
            ref={ref}
            id="controls"
            className="caller-controls"
            dot="p-2"
            style={{ paddingLeft: 20 }}
            currentPage={1}
            totalPages={3}
            onPageChange={() => {}}
          />
        </WebStylesProvider>,
      );

      const controls = ref.current!;
      expect(controls).toHaveAttribute("id", "controls");
      expect(controls).toHaveClass("caller-controls");
      expect(controls.className).toMatch(/\bhua-pagination-/);
      const styled =
        Component === PaginationWithInfo ? controls.parentElement! : controls;
      if (styled !== controls)
        expect(styled).not.toHaveClass("caller-controls");
      expect(styled.className).toMatch(/\bdot-/);
      expect(styled).toHaveStyle({ paddingLeft: "20px" });
    },
  );

  it.each(["phosphor", "lucide"] as const)(
    "renders all four navigation glyphs in server HTML with the %s provider",
    (set) => {
      const html = renderToString(
        <WebStylesProvider>
          <IconProvider set={set}>
            <Pagination
              currentPage={3}
              totalPages={5}
              onPageChange={() => {}}
            />
          </IconProvider>
        </WebStylesProvider>,
      );
      const container = document.createElement("div");
      container.innerHTML = html;
      for (const name of [
        "첫 페이지로 이동",
        "이전 페이지로 이동",
        "다음 페이지로 이동",
        "마지막 페이지로 이동",
      ]) {
        const button = within(container).getByRole("button", { name });
        const svg = button.querySelector("svg");
        expect(svg).toHaveAttribute("aria-hidden", "true");
        expect(svg?.querySelector("path[d]")).toBeTruthy();
      }
    },
  );

  it("keeps a retained numbered button and its focus when the visible window moves", async () => {
    const onPageChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <Pagination
        currentPage={5}
        totalPages={20}
        onPageChange={onPageChange}
      />,
    );
    const sixth = screen.getByRole("button", { name: "6페이지로 이동" });
    await user.click(sixth);
    expect(onPageChange).toHaveBeenCalledWith(6);
    rerender(
      <Pagination
        currentPage={6}
        totalPages={20}
        onPageChange={onPageChange}
      />,
    );
    expect(screen.getByRole("button", { name: "6페이지로 이동" })).toBe(sixth);
    expect(sixth).toHaveFocus();
    expect(sixth).toHaveAttribute("aria-current", "page");
    await user.keyboard("{Enter}");
    expect(onPageChange).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText("...")).toHaveLength(2);
  });

  it("should render page numbers", () => {
    const handlePageChange = vi.fn();

    render(
      <Pagination
        currentPage={1}
        totalPages={5}
        onPageChange={handlePageChange}
      />,
    );

    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("should highlight current page", () => {
    const handlePageChange = vi.fn();

    render(
      <Pagination
        currentPage={3}
        totalPages={5}
        onPageChange={handlePageChange}
      />,
    );

    const currentPageButton = screen.getByRole("button", {
      name: "3페이지로 이동",
    });
    expect(currentPageButton).toHaveAttribute("aria-current", "page");
  });

  it("should show previous and next buttons", () => {
    const handlePageChange = vi.fn();

    render(
      <Pagination
        currentPage={3}
        totalPages={5}
        onPageChange={handlePageChange}
      />,
    );

    expect(screen.getByLabelText("이전 페이지로 이동")).toBeInTheDocument();
    expect(screen.getByLabelText("다음 페이지로 이동")).toBeInTheDocument();
  });

  it("should call onChange when clicking page", async () => {
    const handlePageChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Pagination
        currentPage={1}
        totalPages={5}
        onPageChange={handlePageChange}
      />,
    );

    const page3Button = screen.getByRole("button", { name: "3페이지로 이동" });
    await user.click(page3Button);

    expect(handlePageChange).toHaveBeenCalledWith(3);
  });

  it("should hide previous button on first page", () => {
    const handlePageChange = vi.fn();

    render(
      <Pagination
        currentPage={1}
        totalPages={5}
        onPageChange={handlePageChange}
      />,
    );

    expect(
      screen.queryByLabelText("이전 페이지로 이동"),
    ).not.toBeInTheDocument();
  });

  it("should hide next button on last page", () => {
    const handlePageChange = vi.fn();

    render(
      <Pagination
        currentPage={5}
        totalPages={5}
        onPageChange={handlePageChange}
      />,
    );

    expect(
      screen.queryByLabelText("다음 페이지로 이동"),
    ).not.toBeInTheDocument();
  });

  it("should show first and last page buttons", () => {
    const handlePageChange = vi.fn();

    render(
      <Pagination
        currentPage={5}
        totalPages={10}
        onPageChange={handlePageChange}
      />,
    );

    expect(screen.getByLabelText("첫 페이지로 이동")).toBeInTheDocument();
    expect(screen.getByLabelText("마지막 페이지로 이동")).toBeInTheDocument();
  });

  it("should navigate to previous page", async () => {
    const handlePageChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Pagination
        currentPage={3}
        totalPages={5}
        onPageChange={handlePageChange}
      />,
    );

    const prevButton = screen.getByLabelText("이전 페이지로 이동");
    await user.click(prevButton);

    expect(handlePageChange).toHaveBeenCalledWith(2);
  });

  it("should navigate to next page", async () => {
    const handlePageChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Pagination
        currentPage={3}
        totalPages={5}
        onPageChange={handlePageChange}
      />,
    );

    const nextButton = screen.getByLabelText("다음 페이지로 이동");
    await user.click(nextButton);

    expect(handlePageChange).toHaveBeenCalledWith(4);
  });

  it("should show ellipsis for many pages", () => {
    const handlePageChange = vi.fn();

    render(
      <Pagination
        currentPage={10}
        totalPages={20}
        onPageChange={handlePageChange}
        maxVisiblePages={5}
      />,
    );

    const ellipsis = screen.getAllByText("...");
    expect(ellipsis.length).toBeGreaterThan(0);
  });

  it("should navigate to first page", async () => {
    const handlePageChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Pagination
        currentPage={5}
        totalPages={10}
        onPageChange={handlePageChange}
      />,
    );

    const firstButton = screen.getByLabelText("첫 페이지로 이동");
    await user.click(firstButton);

    expect(handlePageChange).toHaveBeenCalledWith(1);
  });

  it("should navigate to last page", async () => {
    const handlePageChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Pagination
        currentPage={5}
        totalPages={10}
        onPageChange={handlePageChange}
      />,
    );

    const lastButton = screen.getByLabelText("마지막 페이지로 이동");
    await user.click(lastButton);

    expect(handlePageChange).toHaveBeenCalledWith(10);
  });

  it("should support different variants", () => {
    const handlePageChange = vi.fn();

    const { container } = render(
      <Pagination
        currentPage={1}
        totalPages={5}
        onPageChange={handlePageChange}
        variant="outlined"
      />,
    );

    // Outlined variant uses border with CSS var for active page
    const button = container.querySelector('button[aria-current="page"]');
    expect(button).toBeInTheDocument();
    expect(button?.getAttribute("style")).toContain("var(--color-primary)");
  });
});

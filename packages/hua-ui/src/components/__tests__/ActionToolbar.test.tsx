import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ActionToolbar } from "../ActionToolbar";
import { renderToStaticMarkup } from "react-dom/server";

describe("ActionToolbar", () => {
  it("restores the one-pixel root border after caller borderWidth is withdrawn", () => {
    const { container, rerender } = render(
      <ActionToolbar style={{ borderWidth: 4 }} />,
    );
    const root = container.firstChild as HTMLElement;
    expect(root.style.borderTopWidth).toBe("4px");
    rerender(<ActionToolbar />);
    expect(container.firstChild).toBe(root);
    expect(root.style.borderTopWidth).toBe("1px");
    expect(root.style.borderTopStyle).toBe("solid");
  });

  it("preserves explicit caller border shorthand and independent radius through withdrawal", () => {
    const { container, rerender } = render(
      <ActionToolbar
        style={{ border: "6px dashed purple", borderRadius: 21 }}
      />,
    );
    const root = container.firstChild as HTMLElement;
    expect(root.style.borderTopWidth).toBe("6px");
    expect(root.style.borderTopStyle).toBe("dashed");
    expect(root.style.borderRadius).toBe("21px");
    rerender(<ActionToolbar />);
    expect(container.firstChild).toBe(root);
    expect(root.style.borderTopWidth).toBe("1px");
    expect(root.style.borderTopStyle).toBe("solid");
    expect(root.style.borderRadius).toBe("8px");
    expect(root.getAttribute("style")).toContain("var(--color-border)");
  });

  it("ships responsive label CSS in server markup without host utilities", () => {
    const html = renderToStaticMarkup(
      <ActionToolbar
        actions={[
          {
            label: "Desktop label",
            labelMobile: "Mobile label",
            onClick: () => {},
          },
        ]}
      />,
    );
    expect(html).toContain("<style>");
    expect(html).toContain("@media");
    expect(html).toContain("640px");
    expect(html).toMatch(/display:\s*none/);
    expect(html).not.toContain('class="hidden sm:inline"');
  });
  const mockAction = {
    label: "Mark all read",
    labelMobile: "Read",
    onClick: vi.fn(),
  };

  it("should render normal mode actions", () => {
    render(<ActionToolbar actions={[mockAction]} />);
    expect(screen.getByText("Mark all read")).toBeInTheDocument();
  });

  it("should render select mode toggle button", () => {
    const onToggle = vi.fn();
    render(<ActionToolbar onToggleSelectMode={onToggle} totalCount={5} />);
    const btn = screen.getByText("선택");
    fireEvent.click(btn);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("should disable select button when totalCount is 0", () => {
    render(<ActionToolbar onToggleSelectMode={vi.fn()} totalCount={0} />);
    const btn = screen.getByTitle("항목이 없습니다");
    expect(btn).toBeDisabled();
  });

  it("should render select mode UI", () => {
    const onCancel = vi.fn();
    render(
      <ActionToolbar
        isSelectMode
        selectedCount={2}
        totalCount={5}
        onCancelSelect={onCancel}
      />,
    );
    expect(screen.getByText("취소")).toBeInTheDocument();
  });

  it("should call onToggleSelectAll", () => {
    const onSelectAll = vi.fn();
    render(
      <ActionToolbar
        isSelectMode
        selectedCount={0}
        totalCount={5}
        onToggleSelectAll={onSelectAll}
      />,
    );
    fireEvent.click(screen.getByText("전체 선택"));
    expect(onSelectAll).toHaveBeenCalledTimes(1);
  });

  it("should show 전체 해제 when all selected", () => {
    render(
      <ActionToolbar
        isSelectMode
        selectedCount={5}
        totalCount={5}
        onToggleSelectAll={vi.fn()}
      />,
    );
    expect(screen.getByText("전체 해제")).toBeInTheDocument();
  });

  it("should call onCancelSelect", () => {
    const onCancel = vi.fn();
    render(<ActionToolbar isSelectMode onCancelSelect={onCancel} />);
    fireEvent.click(screen.getByText("취소"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("should render badge with count", () => {
    const action = {
      label: "Delete",
      onClick: vi.fn(),
      badge: { count: 3, color: "red" as const },
    };
    render(<ActionToolbar actions={[action]} />);
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("should disable actions when loading", () => {
    const action = { label: "Do it", onClick: vi.fn() };
    render(<ActionToolbar actions={[action]} loading />);
    const btns = screen.getAllByRole("button");
    const actionBtn = btns.find((b) => b.textContent?.includes("Do it"));
    expect(actionBtn).toBeDisabled();
  });

  it("should apply custom dot style", () => {
    const { container } = render(<ActionToolbar dot="p-4" />);
    // dot is resolved to inline style, component renders without error
    expect(container.firstChild).toBeInTheDocument();
  });
});

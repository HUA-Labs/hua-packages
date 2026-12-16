import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  KanbanBoard,
  KanbanCard,
  KanbanColumnHeader,
  KanbanProvider,
} from "../dashboard/kanban";

// jsdom lacks nested layer resolution. Inspect the rule actually attached
// to this scope and check computed styles in the packed browser.
function partRule(element: HTMLElement, part: string, state = "") {
  expect(element).toHaveClass(part);
  const owner = element.closest('[class*="hua-kanban-parts"]')!;
  const scope = Array.from(owner.classList).find((c) =>
    c.startsWith("hua-kanban-parts"),
  );
  const css = Array.from(
    document.querySelectorAll("style"),
    (s) => s.textContent,
  ).join("");
  return css.split("." + scope + " ." + part + state + "){")[1]?.split("}")[0];
}

function rootRule(element: HTMLElement, prefix: string) {
  const scope = Array.from(element.classList).find((c) => c.startsWith(prefix));
  expect(scope).toBeDefined();
  return Array.from(document.querySelectorAll("style"), (s) => s.textContent)
    .join("")
    .split("." + scope + "){")[1]
    ?.split("}")[0];
}

const columns = [{ id: "todo", title: "Todo" }];
const cards = [
  { id: "alpha", columnId: "todo", title: "Alpha", description: "Description" },
];
describe("Kanban semantic surfaces", () => {
  for (const variant of [
    "default",
    "gradient",
    "outline",
    "elevated",
  ] as const) {
    it(`${variant} uses semantic surface roles with CSS fallbacks`, () => {
      render(<KanbanBoard columns={columns} cards={cards} variant={variant} />);
      const card = screen.getByRole("listitem", { name: "Alpha" });
      const column = screen.getByRole("group", { name: "Todo 컬럼" });
      expect(
        partRule(
          screen.getByRole("heading", { name: "Alpha" }),
          "kb-card-title",
        ),
      ).toContain("color:var(--color-card-foreground, #1f2937)");
      expect(
        partRule(screen.getByText("Description"), "kb-description"),
      ).toContain("color:var(--color-muted-foreground, #6b7280)");
      if (variant === "gradient") {
        expect(card.style.background).toContain("var(--color-card, #ffffff)");
        expect(rootRule(column, "hua-kanban-column")).toContain(
          "var(--color-muted, #f3f4f6)",
        );
      } else if (variant === "outline") {
        expect(card.style.border).toContain("var(--color-border, #e5e7eb)");
      } else {
        expect(card.style.backgroundColor).toBe("var(--color-card, #ffffff)");
      }
    });
  }
  it("keeps explicit card style above dot and theme", () => {
    render(
      <KanbanProvider columns={columns} cards={cards}>
        <KanbanCard
          card={cards[0]}
          index={0}
          className="custom-card"
          dot="bg-red-100"
          style={{ backgroundColor: "rgb(1, 2, 3)" }}
        />
      </KanbanProvider>,
    );
    expect(screen.getByRole("listitem")).toHaveClass("custom-card");
    expect(screen.getByRole("listitem").style.backgroundColor).toBe(
      "rgb(1, 2, 3)",
    );
  });
  it("keeps add form and title hover-reset in the semantic contract", () => {
    render(<KanbanBoard columns={columns} cards={cards} />);
    const heading = screen.getByRole("heading", { name: "Todo" });
    expect(partRule(heading, "kb-rename", ":hover")).toContain(
      "color:var(--color-primary, #4f46e5)",
    );
    expect(partRule(heading, "kb-title")).toContain(
      "color:var(--color-card-foreground, #1f2937)",
    );
    const remove = screen.getByRole("button", { name: "카드 삭제" });
    expect(partRule(remove, "kb-action")).toContain("min-width:32px");
    expect(partRule(remove, "kb-remove")).toContain("opacity:1");
    fireEvent.click(screen.getByRole("button", { name: "카드 추가" }));
    const input = screen.getByRole("textbox");
    expect(input.style.color).toBe("var(--color-card-foreground, #1f2937)");
    expect(input.parentElement?.style.backgroundColor).toBe(
      "var(--color-card, #ffffff)",
    );
  });
});

it("preserves column overrides and scopes both layouts to the same recipe", () => {
  const props = {
    cardCount: 1,
    className: "custom-header",
    dot: "gap-1",
    style: { gap: 13 },
  };
  const { rerender, container } = render(
    <KanbanColumnHeader {...props} column={columns[0]} />,
  );
  const root = container.firstElementChild!;
  expect(root).toHaveClass("custom-header");
  expect(root).toHaveStyle({ gap: "13px" });
  const scope = root.className;
  expect(partRule(screen.getByRole("heading"), "kb-title")).toContain(
    "text-overflow:ellipsis",
  );
  rerender(
    <KanbanColumnHeader
      {...props}
      column={{ ...columns[0], collapsed: true }}
    />,
  );
  expect(container.firstElementChild?.className).toBe(scope);
  expect(container.firstElementChild).toHaveStyle({ gap: "13px" });
  expect(partRule(screen.getByText("Todo"), "kb-vertical")).toContain(
    "writing-mode:vertical-rl",
  );
});

it("keeps board and column layout in the applied recipes across add and cancel", () => {
  render(
    <KanbanBoard
      columns={columns}
      cards={[]}
      allowAddColumn
      className="mine"
      dot="gap-1"
      style={{ gap: 19 }}
    />,
  );
  const board = screen.getByRole("region", { name: "칸반 보드" });
  expect(board).toHaveClass("mine");
  expect(board.style.gap).toBe("19px");
  expect(board.style.display).toBe("");
  expect(rootRule(board, "hua-kanban-board")).toContain("overflow-x:auto");
  const column = screen.getByRole("group", { name: "Todo 컬럼" });
  expect(rootRule(column, "hua-kanban-column")).toContain(
    "flex-direction:column",
  );
  expect(column.style.flexDirection).toBe("");
  expect(screen.getByRole("list")).not.toHaveAttribute("style");
  const trigger = screen.getByRole("button", { name: /새 컬럼 추가/ });
  expect(trigger.style.minHeight).toBe("");
  expect(rootRule(trigger, "hua-kanban-add-column")).toContain("flex-shrink:0");
  fireEvent.click(trigger);
  const input = screen.getByPlaceholderText("컬럼 제목 입력...");
  expect(input).toHaveFocus();
  expect(input).not.toHaveAttribute("style");
  expect(screen.getByRole("button", { name: "추가" })).toBeDisabled();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(
    screen.getByRole("button", { name: /새 컬럼 추가/ }),
  ).toBeInTheDocument();
});

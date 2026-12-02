import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { KanbanBoard, KanbanCard, KanbanProvider } from "../dashboard/kanban";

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
      expect(screen.getByRole("heading", { name: "Alpha" }).style.color).toBe(
        "var(--color-card-foreground, #1f2937)",
      );
      expect(screen.getByText("Description").style.color).toBe(
        "var(--color-muted-foreground, #6b7280)",
      );
      if (variant === "gradient") {
        expect(card.style.background).toContain("var(--color-card, #ffffff)");
        expect(column.style.background).toContain(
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
          dot="bg-red-100"
          style={{ backgroundColor: "rgb(1, 2, 3)" }}
        />
      </KanbanProvider>,
    );
    expect(screen.getByRole("listitem").style.backgroundColor).toBe(
      "rgb(1, 2, 3)",
    );
  });
  it("keeps add form and title hover-reset in the semantic contract", () => {
    render(<KanbanBoard columns={columns} cards={cards} />);
    const heading = screen.getByRole("heading", { name: "Todo" });
    fireEvent.mouseEnter(heading);
    expect(heading.style.color).toBe("var(--color-primary, #4f46e5)");
    fireEvent.mouseLeave(heading);
    expect(heading.style.color).toBe("var(--color-card-foreground, #1f2937)");
    fireEvent.click(screen.getByRole("button", { name: "카드 추가" }));
    const input = screen.getByRole("textbox");
    expect(input.style.color).toBe("var(--color-card-foreground, #1f2937)");
    expect(input.parentElement?.style.backgroundColor).toBe(
      "var(--color-card, #ffffff)",
    );
  });
});

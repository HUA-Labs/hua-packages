import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  KanbanBoard,
  KanbanProvider,
  KanbanAddCard,
  KanbanAddColumn,
  KanbanColumnHeader,
} from "../dashboard/kanban";

const columns = [{ id: "todo", title: "Todo" }];
const cards = [{ id: "alpha", columnId: "todo", title: "Alpha" }];
afterEach(() => vi.useRealTimers());
describe("Kanban input and delayed action owners", () => {
  for (const kind of ["card", "column"] as const) {
    it(`${kind} ignores composing/repeat Enter and accepts one explicit Enter`, () => {
      const add = vi.fn();
      render(
        <KanbanProvider columns={columns} cards={cards}>
          {kind === "card" ? (
            <KanbanAddCard columnId="todo" onAdd={add} />
          ) : (
            <KanbanAddColumn onAdd={add} />
          )}
        </KanbanProvider>,
      );
      fireEvent.click(screen.getByRole("button"));
      const input = screen.getByRole("textbox");
      expect(input).toHaveAccessibleName();
      fireEvent.change(input, { target: { value: "New title" } });
      fireEvent.keyDown(input, { key: "Enter", isComposing: true });
      fireEvent.keyDown(input, { key: "Enter", repeat: true });
      fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
      expect(add).not.toHaveBeenCalled();
      expect(input).toHaveValue("New title");
      fireEvent.keyDown(input, { key: "Enter" });
      expect(add).toHaveBeenCalledExactlyOnceWith({ title: "New title" });
    });
  }
  it("edits title by native keyboard button and cancels composing/Escape without a proposal", () => {
    const change = vi.fn();
    render(
      <KanbanColumnHeader
        column={columns[0]}
        cardCount={1}
        onTitleChange={change}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Todo" }));
    const input = screen.getByRole("textbox", { name: "컬럼 제목" });
    fireEvent.change(input, { target: { value: "Edited" } });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(change).not.toHaveBeenCalled();
    expect(input).toHaveValue("Edited");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Todo" })).toHaveFocus();
  });
  it("title Enter prevents form submission and emits a single proposal", () => {
    const change = vi.fn();
    render(
      <form>
        <KanbanColumnHeader
          column={columns[0]}
          cardCount={1}
          onTitleChange={change}
        />
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Todo" }));
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "Edited" } });
    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);
    expect(change).toHaveBeenCalledExactlyOnceWith("Edited");
    expect(screen.getByRole("button", { name: "Todo" })).toHaveFocus();
  });
  it("delete uses latest readOnly admission and does not run after unmount", () => {
    vi.useFakeTimers();
    const remove = vi.fn();
    const view = render(
      <KanbanBoard columns={columns} cards={cards} onCardDelete={remove} />,
    );
    const button = screen.getByRole("button", { name: "카드 삭제" });
    expect(button).toHaveClass("kb-action", "kb-remove");
    fireEvent.focus(button);
    expect(button).toHaveClass("kb-remove");
    fireEvent.mouseLeave(button);
    fireEvent.click(button);
    expect(button).toBeDisabled();
    view.rerender(
      <KanbanBoard
        columns={columns}
        cards={cards}
        onCardDelete={remove}
        readOnly
      />,
    );
    act(() => vi.advanceTimersByTime(250));
    expect(remove).not.toHaveBeenCalled();
    view.rerender(
      <KanbanBoard columns={columns} cards={cards} onCardDelete={remove} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "카드 삭제" }));
    view.unmount();
    act(() => vi.advanceTimersByTime(250));
    expect(remove).not.toHaveBeenCalled();
  });
  it("a refused delete resets presentation and admits only one pending callback", () => {
    vi.useFakeTimers();
    const remove = vi.fn();
    render(
      <KanbanBoard columns={columns} cards={cards} onCardDelete={remove} />,
    );
    const card = screen.getByRole("listitem", { name: "Alpha" });
    const button = within(card).getByRole("button", { name: "카드 삭제" });
    fireEvent.click(button);
    fireEvent.click(button);
    act(() => vi.advanceTimersByTime(250));
    expect(remove).toHaveBeenCalledExactlyOnceWith("alpha");
    expect(button).not.toBeDisabled();
    expect(card.style.animation).toContain("kanban-card-enter");
  });
  it("nested delete keyboard activation belongs to the button, not the drag sensor", () => {
    const start = vi.fn();
    render(
      <KanbanBoard columns={columns} cards={cards} onKanbanDragStart={start} />,
    );
    const button = screen.getByRole("button", { name: "카드 삭제" });
    expect(fireEvent.keyDown(button, { key: "Enter", code: "Enter" })).toBe(
      true,
    );
    expect(start).not.toHaveBeenCalled();
  });
});

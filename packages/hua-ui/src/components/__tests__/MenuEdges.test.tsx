import { expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Dropdown, DropdownItem, DropdownMenu } from "../Dropdown";
import { ContextMenu, ContextMenuItem, ContextMenuGroup } from "../ContextMenu";

function checkEdges() {
  const panel = screen.getByRole("menu");
  const group = screen.getByTestId("group");
  for (const node of [panel, group]) {
    expect(node.style.paddingTop).toBe("");
    expect(node.style.paddingBottom).toBe("");
  }
  return panel;
}

it.each([false, true])(
  "clips dropdown rows inside the corners (arrow %s)",
  (arrow) => {
    render(
      <Dropdown trigger={<button>Open</button>} showArrow={arrow}>
        <DropdownMenu data-testid="group">
          <DropdownItem>Action</DropdownItem>
        </DropdownMenu>
      </Dropdown>,
    );
    fireEvent.click(screen.getByRole("button"));
    const panel = checkEdges();
    const clip = screen.getByTestId("group").parentElement!;
    expect(clip.style.overflow).toBe("hidden");
    if (arrow) {
      expect(clip.style.borderRadius).toBe("inherit");
      expect(panel.style.overflow).toBe("");
      expect(panel.querySelector("svg")?.parentElement).toBe(panel);
    }
  },
);

it("preserves context menu scrolling without panel or group insets", () => {
  render(
    <ContextMenu trigger={<button>Open</button>}>
      <ContextMenuGroup data-testid="group">
        <ContextMenuItem>Action</ContextMenuItem>
      </ContextMenuGroup>
    </ContextMenu>,
  );
  fireEvent.contextMenu(screen.getByRole("button"));
  expect(checkEdges().style.overflowY).toBe("auto");
});

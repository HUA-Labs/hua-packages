import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DotNav } from "../advanced/DotNav";

it("tracks only the supplied region, including a short last panel", () => {
  const items = [{ id: "first" }, { id: "last" }];
  const root = document.createElement("div");
  root.innerHTML =
    '<section id="first"></section><section id="last"></section>';
  Object.defineProperties(root, {
    clientHeight: { value: 160 },
    scrollHeight: { value: 260 },
    scrollTo: { value: vi.fn() },
  });
  vi.spyOn(root.lastElementChild!, "getBoundingClientRect").mockReturnValue({
    top: 180,
  } as DOMRect);
  const view = render(<DotNav items={items} scrollContainer={root} />);
  const last = screen.getByRole("button", { name: "last" });
  fireEvent.click(last);
  expect(root.scrollTo).toHaveBeenCalledWith(
    expect.objectContaining({ top: 180 }),
  );
  root.scrollTop = 100;
  fireEvent.scroll(root);
  expect(last).toHaveAttribute("aria-current", "true");
  root.scrollTop = 0;
  fireEvent.scroll(root);
  expect(last).not.toHaveAttribute("aria-current");
  view.rerender(<DotNav items={items} scrollContainer={null} />);
  fireEvent.click(last);
  expect(root.scrollTo).toHaveBeenCalledTimes(1);
});

it.each([1, 0.8])("tracks a short middle section at scale %s", (scale) => {
  const root = document.createElement("div");
  const scrollTo = vi.fn();
  const items = ["first", "middle", "last"].map((id) => ({ id }));
  Object.defineProperties(root, {
    clientTop: { value: 3 },
    clientHeight: { value: 160 },
    offsetHeight: { value: 166 },
    scrollHeight: { value: 500 },
    scrollTo: { value: scrollTo },
  });
  vi.spyOn(root, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 50, 200, 166 * scale),
  );
  items.forEach(({ id }, i) => {
    const panel = document.createElement("section");
    panel.id = id;
    root.append(panel);
    vi.spyOn(panel, "getBoundingClientRect").mockImplementation(
      () =>
        new DOMRect(
          0,
          50 + ([0, 210, 290][i] + 3 - root.scrollTop) * scale,
          200,
          (i === 1 ? 80 : 210) * scale,
        ),
    );
  });
  render(<DotNav items={items} scrollContainer={root} />);
  const middle = screen.getByRole("button", { name: "middle" });
  fireEvent.click(middle);
  expect(scrollTo.mock.calls[0][0].top).toBeCloseTo(210);
  root.scrollTop = 210;
  fireEvent.scroll(root);
  expect(middle).toHaveAttribute("aria-current", "true");
  root.scrollTop = 340;
  fireEvent.scroll(root);
  fireEvent.click(screen.getByRole("button", { name: "first" }));
  expect(scrollTo.mock.calls[1][0].top).toBeCloseTo(0);
});

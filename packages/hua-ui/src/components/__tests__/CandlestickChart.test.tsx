import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CandlestickChart } from "../dashboard/CandlestickChart";
import { candleLayout } from "../dashboard/candlestick-layout";

const first = {
  date: "2026-12-14",
  open: 10,
  high: 15,
  low: 8,
  close: 14,
  volume: 60,
};
const last = { ...first, date: "2026-12-15", open: 11, close: 9, volume: 30 };
const layout = (data: (typeof first)[]) =>
  candleLayout(data, 200, 200, true, 12);
it("uses the same center and independent scales for prices and volume", () => {
  const l = layout([first, last]);
  if (l.state !== "ready") throw Error(l.state);
  expect(l.barWidth).toBe(12);
  expect(l.columns.map((c) => [c.x, c.volume])).toEqual([
    [50, 40],
    [150, 20],
  ]);
  expect(l.columns[0].high).toBe(6);
  expect(l.columns[1].low).toBe(l.priceHeight - 6);
  expect(l.columns[0].close).toBeLessThan(l.columns[1].close);
});
it.each([
  { low: 12 },
  { high: 10 },
  { open: NaN },
  { close: Infinity },
  { volume: -1 },
  { date: " " },
])("rejects invalid data %o", (bad) => {
  expect(layout([first, { ...last, ...bad }]).state).toBe("invalid");
});
it("centers a constant doji and tolerates zero volume", () => {
  const l = layout([
    { ...first, open: 0, close: 0, high: 0, low: 0, volume: 0 },
  ]);
  if (l.state !== "ready") throw Error(l.state);
  expect(l.columns[0]).toMatchObject({
    body: 0,
    close: l.priceHeight / 2,
    volume: 0,
    x: 100,
  });
});
it("discards inspection across invalid and empty data", () => {
  const { rerender } = render(
    <CandlestickChart locale="en" data={[first, last]} />,
  );
  const group = screen.getByRole("group");
  fireEvent.focus(group);
  expect(group.getAttribute("aria-description")).toContain(first.date);
  fireEvent.keyDown(group, { key: "End" });
  expect(group.getAttribute("aria-description")).toContain(last.date);
  fireEvent.keyDown(group, { key: "ArrowLeft" });
  expect(group.getAttribute("aria-description")).toContain(first.date);
  rerender(<CandlestickChart locale="en" data={[]} />);
  expect(screen.getByRole("status")).toHaveTextContent("No data");
  rerender(<CandlestickChart locale="en" data={[{ ...first, low: 20 }]} />);
  expect(screen.getByRole("status")).toHaveTextContent("Invalid");
  rerender(<CandlestickChart locale="en" data={[first, last]} />);
  expect(screen.getByRole("group").getAttribute("aria-description")).toContain(
    last.date,
  );
});

it("tracks the default and inspected close without overlapping extreme ticks", () => {
  const { container } = render(
    <CandlestickChart
      locale="en"
      data={[
        { ...first, close: 15, volume: undefined },
        { ...last, close: 8, volume: 0 },
      ]}
    />,
  );
  const axis =
    container.querySelector("svg")!.parentElement!.nextElementSibling!;
  const group = screen.getByRole("group");
  expect(axis.firstElementChild).toHaveTextContent("8");
  expect(axis.children).toHaveLength(3);
  expect(group.getAttribute("aria-description")).toContain("Volume 0, Down");
  fireEvent.keyDown(group, { key: "Home" });
  expect(axis.firstElementChild).toHaveTextContent("15");
  expect(axis.children).toHaveLength(3);
  expect(group.getAttribute("aria-description")).toContain("Volume —, Up");
  fireEvent.keyDown(group, { key: "Escape" });
  expect(axis.firstElementChild).toHaveTextContent("8");
});

it("aligns intermediate labels to candle centers and retains keyboard inspection on mouse exit", () => {
  const data = Array.from({ length: 30 }, (_, i) => ({
    ...first,
    date: String(i + 1),
  }));
  const { container } = render(<CandlestickChart data={data} />);
  const group = screen.getByRole("group");
  const plot = container.querySelector("svg")!.parentElement!;
  const dates = plot.parentElement!.lastElementChild!;
  const middle = dates.children[1] as HTMLElement;
  expect(parseFloat(middle.style.left)).toBeCloseTo(
    ((Number(middle.textContent) - 0.5) * 100) / 30,
  );
  const leave = () => fireEvent.pointerLeave(plot, { pointerType: "mouse" });
  fireEvent.keyDown(group, { key: "Home" });
  leave();
  expect(group.getAttribute("aria-description")).toMatch(/^30,/);
  group.focus();
  fireEvent.keyDown(group, { key: "Home" });
  fireEvent.keyDown(group, { key: "ArrowRight" });
  leave();
  expect(group.getAttribute("aria-description")).toMatch(/^2,/);
});

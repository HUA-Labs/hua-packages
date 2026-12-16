import React from "react";
import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { DashboardGrid } from "../dashboard/DashboardGrid";

it("ships a width-limited track minimum for each gap before hydration", () => {
  for (const [gap, width] of [
    ["sm", "0.75rem"],
    ["md", "1.5rem"],
    ["lg", "2rem"],
    ["xl", "3rem"],
  ] as const) {
    const html = renderToStaticMarkup(<DashboardGrid columns={6} gap={gap} />);
    expect(html).toContain("repeat(auto-fill, minmax(min(100%, max(12rem,");
    expect(html).toContain(`(100% - 5 * ${width}) / 6`);
  }
});

it("preserves fixed tracks, root ref and caller overrides", () => {
  const ref = React.createRef<HTMLDivElement>();
  const { container, rerender } = render(
    <DashboardGrid ref={ref} columns={6} responsive={false} />,
  );
  expect(ref.current).toBe(container.firstElementChild);
  const grid = ref.current!;
  expect(grid.style.gridTemplateColumns).toBe("repeat(6, minmax(0, 1fr))");
  rerender(<DashboardGrid dot="grid-cols-2" />);
  expect(grid.style.gridTemplateColumns).toContain("repeat(2,");
  rerender(
    <DashboardGrid
      dot="grid-cols-2"
      style={{ gridTemplateColumns: "1fr 2fr" }}
    />,
  );
  expect(grid.style.gridTemplateColumns).toBe("1fr 2fr");
});

it("uses the caller's horizontal spacing in the responsive track calculation", () => {
  const length = "calc(1rem + min(2px, 1vw))";
  const html = renderToStaticMarkup(
    <DashboardGrid columns={3} style={{ gap: `8px ${length}` }} />,
  );
  expect(html).toContain(`(100% - 2 * ${length}) / 3`);
  expect(
    renderToStaticMarkup(
      <DashboardGrid columns={3} style={{ columnGap: 8 }} />,
    ),
  ).toContain("(100% - 2 * 8px) / 3");
});

it.each(["var(--pair)", "var(--unset, 8px 16px)", "var(--missing)"])(
  "keeps unresolved gap %s out of track arithmetic",
  (gap) => {
    const html = renderToStaticMarkup(
      <DashboardGrid columns={3} style={{ gap }} />,
    );
    expect(html).toContain(`gap:${gap}`);
    expect(html).toContain("(100% + 1px) / 4");
  },
);

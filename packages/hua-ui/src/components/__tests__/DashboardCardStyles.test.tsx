import { render } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { StatCard } from "../dashboard/StatCard";
import { MetricCard } from "../dashboard/MetricCard";
import { NotificationCard } from "../dashboard/NotificationCard";
import { ProgressCard } from "../dashboard/ProgressCard";
import { QuickActionCard } from "../dashboard/QuickActionCard";

it("uses scoped CSS without inline styles on static dashboard parts", () => {
  const item = { title: "Notice", message: "Hello", timestamp: new Date() };
  const action = vi.fn();
  const { container } = render(
    <>
      <StatCard title="Empty" value={null} />
      <MetricCard
        title="Jobs"
        value={42}
        trend={{ value: 2, label: "Yesterday" }}
        showChart
        chartData={[1, 2]}
      />
      <NotificationCard items={[]} />
      <NotificationCard
        items={[
          { ...item, id: "a", href: "#notice" },
          { ...item, id: "b", onClick: action },
        ]}
      />
      <ProgressCard title="Progress" current={1} total={2} unit="tasks" />
      <ProgressCard title="Loading" current={0} total={1} loading />
      <QuickActionCard title="Save" loading />
    </>,
  );
  for (const part of [
    "empty-title",
    "empty-text",
    "chart-frame",
    "trend-row",
    "empty-icon",
    "item-link",
    "item-button",
    "current-unit",
    "total-unit",
    "loading-stack",
    "loading-bar",
  ]) {
    const el = container.querySelector<HTMLElement>(
      `[class^="hua-dashboard-${part}-"]`,
    );
    expect(el, part).toBeTruthy();
    expect(el?.getAttribute("style")).toBeNull();
  }
  expect(container.querySelector("a")?.getAttribute("href")).toBe("#notice");
  container
    .querySelector<HTMLButtonElement>(
      "button[class^=hua-dashboard-item-button]",
    )!
    .click();
  expect(action).toHaveBeenCalledOnce();
});

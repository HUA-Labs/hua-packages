import React from "react";
import { render, screen, within } from "@testing-library/react";
import { it, expect } from "vitest";
import { MembershipBadge } from "../dashboard/MembershipBadge";
import { EntityList } from "../dashboard/EntityList";
import { ProfileCard } from "../dashboard/ProfileCard";
import { SettlementTimeline } from "../dashboard/SettlementTimeline";
import { Timeline } from "../Timeline";

it.each(["basic", "pro", "premium", "admin"] as const)(
  "keeps %s inline and consistent with the profile",
  (tier) => {
    const ref = React.createRef<HTMLSpanElement>();
    render(
      <>
        <MembershipBadge
          tier={tier}
          ref={ref}
          label="Standalone"
          dot="text-red-500"
          style={{ color: "teal" }}
        />
        <ProfileCard name="User" membershipTier={tier} membershipLabel="Tier" />
      </>,
    );
    const profile = screen.getByText("Tier");
    expect(ref.current?.tagName).toBe("SPAN");
    expect(ref.current?.style.color).toBe("teal");
    expect(profile.style.backgroundImage).toContain("linear-gradient");
    expect(profile.style.backgroundImage).toBe(
      ref.current?.style.backgroundImage,
    );
    expect(profile.querySelector("path")?.getAttribute("d")).toBe(
      ref.current?.querySelector("path")?.getAttribute("d"),
    );
  },
);
it("shares the vertical rail while retaining each time contract", () => {
  const date = "2026-12-15T03:12:00+09:00";
  const items = [
    { id: "a", title: "A", date, status: "completed" as const },
    { id: "b", title: "B", date: "invalid", status: "pending" as const },
  ];
  render(
    <>
      <Timeline items={items} />
      <SettlementTimeline items={items} />
    </>,
  );
  const lists = screen.getAllByRole("list");
  expect(lists).toHaveLength(2);
  for (const [index, list] of lists.entries()) {
    const [first, last] = within(list).getAllByRole("listitem");
    expect(first.querySelector('[data-connector="vertical"]')).toBeTruthy();
    expect(last.querySelector('[data-connector="vertical"]')).toBeNull();
    expect(first.querySelector("time")?.dateTime).toBe(
      index === 0 ? date : new Date(date).toISOString(),
    );
    expect(last.querySelector("time")).toBeNull();
  }
});

it("scopes dashboard defaults to the rendered elements and keeps badge overrides", () => {
  const { container } = render(
    <>
      <EntityList
        data-testid="entities"
        items={[
          {
            id: "a",
            name: "Account",
            description: "Retail",
            approvalRate: 98,
            value: 12,
            metadata: [{ label: "Count", value: 1 }],
          },
        ]}
      />
      <SettlementTimeline
        data-testid="timeline"
        items={[
          {
            id: "a",
            title: "Paid",
            status: "completed",
            amount: 12,
            date: "2026-12-15T12:00:00Z",
            meta: "Batch",
          },
        ]}
      />
      <ProfileCard
        name="User"
        membershipTier="pro"
        membershipLabel="Profile badge"
      />
      <MembershipBadge
        tier="pro"
        label="Custom badge"
        className="custom"
        dot="shadow-lg"
        style={{ boxShadow: "none" }}
      />
    </>,
  );
  const css = Array.from(
    document.querySelectorAll("style"),
    (s) => s.textContent,
  ).join("\n");
  const entities = screen.getByTestId("entities");
  for (const part of ["description", "value", "approval", "metadata"]) {
    const name = "hua-entity-list-" + part;
    const node = entities.querySelector("." + name);
    expect(node).toBeTruthy();
    expect(node).not.toHaveAttribute("style");
    const rule = css
      .split(":where(." + entities.classList[0] + " ." + name + "){")[1]
      ?.split("}")[0];
    expect(rule).toContain(
      part === "value"
        ? "font-variant-numeric:tabular-nums"
        : "font-size:0.8125rem",
    );
  }
  const timeline = screen.getByTestId("timeline");
  for (const part of ["title", "subtitle", "item-title", "meta"]) {
    const node = timeline.querySelector(".hua-settlement-" + part);
    expect(node).toBeTruthy();
    expect(node).not.toHaveAttribute("style");
  }
  const icons = container.querySelectorAll<HTMLElement>(
    ".hua-settlement-amount > span, .hua-settlement-date > span",
  );
  expect(icons).toHaveLength(2);
  for (const icon of icons) expect(icon.style.color).toBe("");
  expect(css).toContain(
    `:where(.${timeline.classList[0]} :is(.hua-settlement-amount, .hua-settlement-date) > span){color:#94a3b8}`,
  );
  const profile = screen.getByText("Profile badge");
  expect(profile.style.boxShadow).toBe("");
  expect(css).toContain(
    `:where(.${profile.classList[0]}){box-shadow:0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)}`,
  );
  const custom = screen.getByText("Custom badge");
  expect(custom).toHaveClass("custom");
  expect(custom.style.boxShadow).toBe("none");
});

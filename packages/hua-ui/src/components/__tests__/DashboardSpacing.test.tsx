import React from "react";
import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { createDotConfig } from "@hua-labs/dot";

function expectSettlementRule(
  element: Element,
  part: string,
  declaration: string,
) {
  const root = element.closest('[data-testid="settlement"]');
  const id = root?.classList[0];
  expect(element).toHaveClass("hua-settlement-" + part);
  expect(
    Array.from(
      document.querySelectorAll("style"),
      (style) => style.textContent,
    ).join("\n"),
  ).toContain(`:where(.${id} .hua-settlement-${part}){${declaration}}`);
}

it("keeps theme spacing on timeline and profile only", async () => {
  createDotConfig({ theme: { spacing: { 2: "28px", 3: "30px" } } });
  try {
    const { Timeline } = await import("../Timeline");
    const { ProfileCard } = await import("../dashboard/ProfileCard");
    const { SettlementTimeline } =
      await import("../dashboard/SettlementTimeline");
    const { MembershipBadge } = await import("../dashboard/MembershipBadge");
    const items = [{ id: "1", title: "Review", status: "completed" as const }];
    const { container } = render(
      <>
        <Timeline items={items} locale="en-US" />
        <SettlementTimeline
          data-testid="settlement"
          items={items}
          locale="en-US"
        />
        <ProfileCard
          name="User"
          membershipTier="pro"
          membershipLabel="Profile"
        />
        <MembershipBadge tier="pro" label="Standalone" />
      </>,
    );
    const [timeline, settlement] = container.querySelectorAll("li");
    expect(
      timeline.querySelector<HTMLElement>('span[aria-hidden="true"]')?.style
        .paddingLeft,
    ).toBe("28px");
    const profile = screen.getByText("Profile");
    expect(profile.style.paddingLeft).toBe("30px");
    expect(profile.querySelector("svg")?.style.width).toBe("30px");
    expectSettlementRule(
      within(settlement).getByText("Settled"),
      "status",
      "padding:0.125rem 0.5rem",
    );
    expect(screen.getByText("Standalone").style.paddingLeft).toBe("0.75rem");
  } finally {
    createDotConfig();
  }
});

it("owns card defaults without preflight and keeps caller overrides", async () => {
  const { ProfileCard } = await import("../dashboard/ProfileCard");
  const { ProgressCard } = await import("../dashboard/ProgressCard");
  const { SummaryCard } = await import("../dashboard/SummaryCard");
  const { SettlementTimeline } =
    await import("../dashboard/SettlementTimeline");
  const { container } = render(
    <>
      <ProfileCard data-testid="profile" name="User" dot="w-full" />
      <ProfileCard
        data-testid="override"
        name="User"
        dot="p-4"
        style={{ boxSizing: "content-box", paddingLeft: 3 }}
      />
      <ProgressCard title="Read" description="Pages" current={1} total={2} />
      <SummaryCard
        title="Summary"
        value="1"
        actionLabel="View"
        onClick={() => {}}
      />
      <SettlementTimeline
        data-testid="settlement"
        items={[
          { id: "a", title: "Job", description: "Waiting", status: "pending" },
        ]}
      />
      <SettlementTimeline data-testid="settlement" items={[]} />
    </>,
  );
  expect(screen.getByTestId("profile").style.boxSizing).toBe("border-box");
  const override = screen.getByTestId("override").style;
  expect(override.boxSizing).toBe("content-box");
  expect(override.paddingLeft).toBe("3px");
  expect(override.paddingRight).toBe("16px");
  for (const e of container.querySelectorAll<HTMLElement>("p,h3")) {
    if (
      e.matches(
        '[data-testid="settlement"] > div:first-child p, [data-testid="settlement"] li p',
      )
    ) {
      if (e.textContent === "Waiting") {
        expectSettlementRule(e, "description", "margin-bottom:0");
      } else {
        expectSettlementRule(
          e,
          e.previousElementSibling ? "subtitle" : "title",
          "margin:0",
        );
      }
      continue;
    }
    expect(e.style.marginTop).not.toBe("");
    expect(e.style.marginBottom).not.toBe("");
  }
  expect(screen.getByText("Read").style.marginBottom).toBe("0.25rem");
  expect(screen.getByText("Waiting").style.marginTop).toBe("4px");
  const action = screen.getByRole("button", { name: "View" }).style;
  expect(action.paddingLeft).toBe("0px");
  expect(action.paddingRight).toBe("0px");
  expect(action.paddingTop).toBe("0.75rem");
});

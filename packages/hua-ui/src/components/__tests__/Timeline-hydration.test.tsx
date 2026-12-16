import React from "react";
import { renderToString } from "react-dom/server";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { Timeline } from "../Timeline";
import { SettlementTimeline } from "../dashboard/SettlementTimeline";

it.each(["ko-KR", "en-US"])(
  "hydrates %s timeline instants before showing local wall time",
  (locale) => {
    const instant = "2026-01-01T00:20:00+09:00";
    const wall = "2026-01-01T00:20:00";
    const items = [instant, wall, "invalid", new Date(NaN)].map(
      (date, index) => ({
        id: String(index),
        title: "Step " + index,
        status: "completed" as const,
        date,
      }),
    );
    const view = (
      <>
        <Timeline items={items} locale={locale} />
        <Timeline items={items} locale={locale} orientation="horizontal" />
        <SettlementTimeline items={items} locale={locale} />
      </>
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(view);
    const original = Array.from(container.querySelectorAll("time"));
    expect(original).toHaveLength(3);
    for (const time of original)
      expect(time.textContent).toBe("2025-12-31 15:20 UTC");
    expect(original[2].closest("li")?.ariaLabel).toContain(
      "2025-12-31 15:20 UTC",
    );
    const errors: unknown[] = [];
    render(view, {
      container,
      hydrate: true,
      onRecoverableError: (error) => errors.push(error),
    });
    expect(errors).toEqual([]);
    const times = container.querySelectorAll("time");
    expect(times).toHaveLength(6);
    for (const [index, time] of times.entries()) {
      const input = index % 2 ? wall : instant;
      const date = new Date(input);
      const label = date.toLocaleString(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      });
      if (index % 2 === 0) expect(time).toBe(original[index / 2]);
      expect(time.textContent).toBe(label);
      if (index >= 4) {
        expect(time.dateTime).toBe(date.toISOString());
        expect(time.closest("li")?.ariaLabel).toContain(label);
      } else expect(time.dateTime).toBe(input);
    }
  },
);

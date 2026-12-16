import React, { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ActivityFeed } from "../dashboard/ActivityFeed";
import { NotificationCard } from "../dashboard/NotificationCard";

it("preserves dashboard time nodes across the first minute of hydration", async () => {
  const iso = "2026-01-01T23:59:00.000Z";
  const items = [iso, new Date(iso)].map((timestamp, i) => ({
    timestamp,
    id: String(i),
    title: "Message",
    message: "Details",
  }));
  const scene = (
    <>
      <ActivityFeed locale="en-US" items={items} />
      <NotificationCard locale="en-US" items={items} />
    </>
  );
  const container = document.createElement("div");
  const onRecoverableError = vi.fn();
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(Date.parse(iso) + 59000);
    container.innerHTML = renderToString(scene);
    const nodes = Array.from(container.querySelectorAll("time"));
    expect(nodes).toHaveLength(4);
    for (const node of nodes) {
      expect(node.dateTime).toBe(iso);
      expect(node.textContent).toBe("2026-01-01 23:59 UTC");
    }
    vi.setSystemTime(Date.parse(iso) + 61000);
    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, scene, { onRecoverableError });
    });
    try {
      expect(onRecoverableError).not.toHaveBeenCalled();
      for (const node of nodes) {
        expect(container.contains(node)).toBe(true);
        expect(node.textContent).toBe("1 minute ago");
      }
    } finally {
      act(() => root.unmount());
    }
  } finally {
    vi.useRealTimers();
  }
});

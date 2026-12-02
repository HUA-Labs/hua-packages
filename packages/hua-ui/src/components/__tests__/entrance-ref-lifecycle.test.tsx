import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { Card } from "../Card";
import { FeatureCard } from "../FeatureCard";
import { MotionConfigProvider } from "../../context/MotionConfigContext";

const consumers = [
  [
    "Card",
    (ref: React.Ref<HTMLDivElement>) => (
      <Card ref={ref} animated hoverable>
        Card
      </Card>
    ),
  ],
  [
    "FeatureCard",
    (ref: React.Ref<HTMLDivElement>) => (
      <FeatureCard
        ref={ref}
        animated
        title="Feature"
        description="Ref lifecycle"
      />
    ),
  ],
] as const;

describe.each(consumers)("%s entrance ref lifecycle", (_name, consumer) => {
  it("keeps a stable caller ref attached through context and hover updates", () => {
    const cleanup = vi.fn();
    const ref = vi.fn(() => cleanup);
    const view = (duration: number) => (
      <MotionConfigProvider
        value={{
          enableAnimations: true,
          components: {
            card: {
              entrance: "fadeIn",
              duration,
              delay: 0,
              hover: false,
              click: false,
            },
          },
        }}
      >
        {consumer(ref)}
      </MotionConfigProvider>
    );
    const { container, rerender, unmount } = render(view(100));
    const node = container.firstElementChild;
    rerender(view(200));
    fireEvent.mouseEnter(node!);
    fireEvent.mouseLeave(node!);
    expect(container.firstElementChild).toBe(node);
    expect(ref).toHaveBeenCalledExactlyOnceWith(node);
    expect(cleanup).not.toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(ref).toHaveBeenCalledTimes(1);
  });

  it("detaches the previous caller and attaches a replacement on the same host", () => {
    const oldCleanup = vi.fn();
    const nextCleanup = vi.fn();
    const oldRef = vi.fn(() => oldCleanup);
    const nextRef = vi.fn(() => nextCleanup);
    const { container, rerender, unmount } = render(consumer(oldRef));
    const node = container.firstElementChild;
    rerender(consumer(nextRef));
    expect(container.firstElementChild).toBe(node);
    expect(oldRef).toHaveBeenCalledExactlyOnceWith(node);
    expect(oldCleanup).toHaveBeenCalledTimes(1);
    expect(nextRef).toHaveBeenCalledExactlyOnceWith(node);
    expect(nextCleanup).not.toHaveBeenCalled();
    unmount();
    expect(nextCleanup).toHaveBeenCalledTimes(1);
  });
});

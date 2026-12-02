import React from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useInView } from "../useInView";

type ObserverRecord = {
  callback: IntersectionObserverCallback;
  options?: IntersectionObserverInit;
  disconnect: ReturnType<typeof vi.fn>;
};
let records: ObserverRecord[];
beforeEach(() => {
  records = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      disconnect = vi.fn();
      observe = vi.fn();
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        records.push({ callback, options, disconnect: this.disconnect });
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());
function emit(record: ObserverRecord, visible: boolean) {
  act(() =>
    record.callback(
      [{ isIntersecting: visible } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    ),
  );
}
function Probe({
  once = false,
  onChange,
  threshold = [0, 0.5, 1],
}: {
  once?: boolean;
  onChange?: (entry: IntersectionObserverEntry) => void;
  threshold?: number[];
}) {
  const { ref, inView } = useInView<HTMLDivElement>({
    triggerOnce: once,
    threshold,
    onChange,
  });
  return (
    <div ref={ref} data-testid="view">
      {String(inView)}
    </div>
  );
}
describe("useInView mounted observer lifetime", () => {
  it("disconnects at the first intersecting notification and ignores queued exits", () => {
    const callback = vi.fn();
    render(<Probe once onChange={callback} />);
    emit(records[0], true);
    expect(screen.getByTestId("view")).toHaveTextContent("true");
    expect(records[0].disconnect).toHaveBeenCalledTimes(1);
    emit(records[0], false);
    expect(screen.getByTestId("view")).toHaveTextContent("true");
    expect(callback).toHaveBeenCalledTimes(1);
  });
  it("uses the latest callback without replacing equal-valued thresholds", () => {
    const first = vi.fn(),
      next = vi.fn();
    const { rerender } = render(<Probe onChange={(entry) => first(entry)} />);
    emit(records[0], true);
    rerender(<Probe onChange={(entry) => next(entry)} />);
    expect(records).toHaveLength(1);
    emit(records[0], false);
    expect(first).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("view")).toHaveTextContent("false");
  });
  it("replaces changed native thresholds and ignores the old generation", () => {
    const callback = vi.fn();
    const { rerender } = render(<Probe threshold={[0]} onChange={callback} />);
    rerender(<Probe threshold={[0.5]} onChange={callback} />);
    expect(records).toHaveLength(2);
    expect(records[1].options?.threshold).toEqual([0.5]);
    emit(records[0], true);
    expect(callback).not.toHaveBeenCalled();
    emit(records[1], true);
    expect(callback).toHaveBeenCalledTimes(1);
  });
  it("ignores notifications after unmount", () => {
    const callback = vi.fn();
    const { unmount } = render(<Probe onChange={callback} />);
    const record = records[0];
    unmount();
    expect(record.disconnect).toHaveBeenCalledTimes(1);
    emit(record, true);
    expect(callback).not.toHaveBeenCalled();
  });
});

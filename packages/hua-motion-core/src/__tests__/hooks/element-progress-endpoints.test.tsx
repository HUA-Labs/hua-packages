import { act, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useElementProgress } from "../../hooks/useElementProgress";

function Probe({ clamp }: { clamp: boolean }) {
  const { ref, progress } = useElementProgress<HTMLDivElement>({ clamp });
  return <div ref={ref}>{progress}</div>;
}

it.each([true, false])("filters small moves with clamp=%s", (clamp) => {
  vi.useFakeTimers();
  const view = render(<Probe clamp={clamp} />);
  try {
    const element = view.container.firstElementChild as HTMLDivElement;
    const bounds = vi.spyOn(element, "getBoundingClientRect");
    const measure = (raw: number) => {
      bounds.mockReturnValue(
        new DOMRect(0, window.innerHeight * (1 - raw), 100, 50),
      );
      act(() => {
        window.dispatchEvent(new Event("scroll"));
        vi.advanceTimersToNextFrame();
      });
      return Number(element.textContent);
    };

    expect(measure(0.5)).toBe(0.5);
    expect(measure(0.502)).toBe(0.5);
    const nearEnd = measure(0.998);
    expect(nearEnd).toBeCloseTo(0.998, 8);
    expect(measure(1)).toBe(clamp ? 1 : nearEnd);
    expect(measure(1.25)).toBe(clamp ? 1 : 1.25);
    const nearStart = measure(0.002);
    expect(nearStart).toBeCloseTo(0.002, 8);
    expect(measure(0)).toBe(clamp ? 0 : nearStart);
    expect(measure(-0.25)).toBe(clamp ? 0 : -0.25);
  } finally {
    view.unmount();
    vi.useRealTimers();
  }
});

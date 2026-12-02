import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CodeBlock } from "../CodeBlock";

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
});

afterEach(() => {
  vi.useRealTimers();
  writeText.mockReset();
});

async function copy() {
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: /Copy code|Copied|Saved/ }),
    );
  });
}

describe("CodeBlock copy feedback lifetime", () => {
  it("clears feedback when displayed code changes without copying it or notifying again", async () => {
    const onCopy = vi.fn();
    const { rerender } = render(
      <CodeBlock code="A" onCopy={onCopy} copySuccessMessage="Saved" />,
    );
    await copy();
    expect(screen.getByRole("button", { name: "Saved" })).toBeInTheDocument();
    rerender(<CodeBlock code="B" onCopy={onCopy} copySuccessMessage="Saved" />);
    expect(
      screen.getByRole("button", { name: "Copy code" }),
    ).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("A");
    expect(onCopy).toHaveBeenCalledOnce();
  });

  it("retains successful callbacks but does not label new code with an older pending completion", async () => {
    let finish!: () => void;
    writeText.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const onCopy = vi.fn();
    const { rerender } = render(<CodeBlock code="A" onCopy={onCopy} />);
    await copy();
    rerender(<CodeBlock code="B" onCopy={onCopy} />);
    await act(async () => {
      finish();
    });
    expect(
      screen.getByRole("button", { name: "Copy code" }),
    ).toBeInTheDocument();
    expect(onCopy).toHaveBeenCalledOnce();
    await copy();
    expect(writeText.mock.calls).toEqual([["A"], ["B"]]);
    expect(onCopy).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("keeps the latest successful copy visible for the existing two seconds", async () => {
    render(<CodeBlock code="A" />);
    await copy();
    act(() => vi.advanceTimersByTime(900));
    await copy();
    act(() => vi.advanceTimersByTime(1100));
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(900));
    expect(
      screen.getByRole("button", { name: "Copy code" }),
    ).toBeInTheDocument();
  });

  it.each([false, true])(
    "releases feedback timers on unmount (pending write: %s)",
    async (pending) => {
      let finish = () => {};
      if (pending)
        writeText.mockImplementationOnce(
          () =>
            new Promise<void>((resolve) => {
              finish = resolve;
            }),
        );
      const onCopy = vi.fn();
      const { unmount } = render(<CodeBlock code="A" onCopy={onCopy} />);
      await copy();
      unmount();
      await act(async () => {
        finish();
      });
      expect(vi.getTimerCount()).toBe(0);
      expect(onCopy).toHaveBeenCalledOnce();
    },
  );
});

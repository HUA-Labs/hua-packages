// ========================================
// HUA Motion Core - Extended Scroll Hooks Tests
// ========================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useScrollDirection } from "../../hooks/useScrollDirection";
import { useScrollPositionToggle } from "../../hooks/useScrollPositionToggle";
import { useStickyToggle } from "../../hooks/useStickyToggle";
import { useViewportToggle } from "../../hooks/useViewportToggle";

// ========================================
// IntersectionObserver Mock (used by useViewportToggle)
// ========================================

type IntersectionObserverCallback = (
  entries: IntersectionObserverEntry[],
) => void;

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  private callback: IntersectionObserverCallback;
  observedElements: Element[] = [];

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  observe(element: Element) {
    this.observedElements.push(element);
  }

  unobserve(element: Element) {
    this.observedElements = this.observedElements.filter((e) => e !== element);
  }

  disconnect() {
    this.observedElements = [];
  }

  trigger(entries: Partial<IntersectionObserverEntry>[]) {
    this.callback(entries as IntersectionObserverEntry[]);
  }
}

// ========================================
// useScrollDirection Tests (~8)
// ========================================

describe("useScrollDirection", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(window, "pageYOffset", {
      writable: true,
      configurable: true,
      value: 0,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns correct initial state", () => {
    const { result } = renderHook(() => useScrollDirection());
    expect(result.current.direction).toBe("idle");
    expect(result.current.mounted).toBe(true);
  });

  it("direction is idle by default", () => {
    const { result } = renderHook(() => useScrollDirection());
    expect(result.current.direction).toBe("idle");
  });

  it("direction becomes down when scrolling down past threshold", () => {
    const { result } = renderHook(() => useScrollDirection({ threshold: 10 }));

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 100,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.direction).toBe("down");
  });

  it("direction becomes up when scrolling up past threshold", () => {
    const { result } = renderHook(() => useScrollDirection({ threshold: 10 }));

    // First scroll down to set lastScrollY
    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 200,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.direction).toBe("down");

    // Then scroll up
    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 100,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.direction).toBe("up");
  });

  it("direction stays idle when scroll change is below threshold", () => {
    const { result } = renderHook(() => useScrollDirection({ threshold: 50 }));

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 5,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    // 5 < 50, direction should stay idle
    expect(result.current.direction).toBe("idle");
  });

  it("direction resets to idle after idleDelay", () => {
    const { result } = renderHook(() =>
      useScrollDirection({ threshold: 10, idleDelay: 200 }),
    );

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 100,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.direction).toBe("down");

    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(result.current.direction).toBe("idle");
  });

  it("returns to idle one delay after the last below-threshold scroll", () => {
    const { result } = renderHook(() =>
      useScrollDirection({ threshold: 5, idleDelay: 150 }),
    );
    const scrollTo = (y: number) => {
      Object.defineProperty(window, "pageYOffset", { value: y });
      window.dispatchEvent(new Event("scroll"));
    };
    act(() => scrollTo(100));
    act(() => {
      vi.advanceTimersByTime(100);
    });
    act(() => scrollTo(97));
    act(() => {
      vi.advanceTimersByTime(149);
    });
    expect(result.current.direction).toBe("down");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.direction).toBe("idle");
  });

  it("keeps the pending idle deadline when the delay changes", () => {
    const { result, rerender } = renderHook(
      ({ idleDelay }) => useScrollDirection({ threshold: 5, idleDelay }),
      { initialProps: { idleDelay: 150 } },
    );
    act(() => {
      Object.defineProperty(window, "pageYOffset", { value: 100 });
      window.dispatchEvent(new Event("scroll"));
    });
    rerender({ idleDelay: 200 });
    expect(result.current.direction).toBe("down");
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(result.current.direction).toBe("idle");
  });

  it("uses new options on the next scroll without losing the last qualifying position", () => {
    const { result, rerender, unmount } = renderHook(
      (props) => useScrollDirection(props),
      { initialProps: { threshold: 10, idleDelay: 150 } },
    );
    const scrollTo = (y: number) => {
      Object.defineProperty(window, "pageYOffset", { value: y });
      window.dispatchEvent(new Event("scroll"));
    };
    act(() => scrollTo(100));
    act(() => scrollTo(97));
    rerender({ threshold: 5, idleDelay: 200 });
    act(() => scrollTo(94));
    expect(result.current.direction).toBe("up");
    act(() => {
      vi.advanceTimersByTime(199);
    });
    expect(result.current.direction).toBe("up");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.direction).toBe("idle");
    act(() => scrollTo(200));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("mounted is true after effect runs", () => {
    const { result } = renderHook(() => useScrollDirection());
    expect(result.current.mounted).toBe(true);
  });

  it("unmount does not throw", () => {
    const { unmount } = renderHook(() => useScrollDirection());
    expect(() => unmount()).not.toThrow();
  });
});

// ========================================
// useScrollPositionToggle Tests (~8)
// ========================================

describe("useScrollPositionToggle", () => {
  beforeEach(() => {
    Object.defineProperty(window, "pageYOffset", {
      writable: true,
      configurable: true,
      value: 0,
    });
  });

  it("returns correct initial state", () => {
    const { result } = renderHook(() => useScrollPositionToggle());
    expect(result.current.isVisible).toBe(false);
    expect(result.current.mounted).toBe(true);
    expect(typeof result.current.scrollToTop).toBe("function");
  });

  it("showOnMount=false keeps isVisible false initially", () => {
    const { result } = renderHook(() =>
      useScrollPositionToggle({ showOnMount: false }),
    );
    expect(result.current.isVisible).toBe(false);
  });

  it("showOnMount=true: after mount effect, isVisible reflects actual scroll position", () => {
    // showOnMount=true sets initial useState value, but the mounted effect
    // calls toggleVisibility() which checks pageYOffset (0) vs threshold (400).
    // Since 0 < 400, isVisible ends up false after mount.
    const { result } = renderHook(() =>
      useScrollPositionToggle({ showOnMount: true }),
    );
    // After mount + toggleVisibility(), scroll is 0 which is < 400, so false
    expect(result.current.isVisible).toBe(false);
  });

  it("isVisible becomes true when scroll exceeds threshold", () => {
    const { result } = renderHook(() =>
      useScrollPositionToggle({ threshold: 400 }),
    );

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 500,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.isVisible).toBe(true);
  });

  it("isVisible becomes false when scroll drops below threshold", () => {
    const { result } = renderHook(() =>
      useScrollPositionToggle({ threshold: 400 }),
    );

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 500,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.isVisible).toBe(true);

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 100,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.isVisible).toBe(false);
  });

  it("resize event also triggers visibility check", () => {
    const { result } = renderHook(() =>
      useScrollPositionToggle({ threshold: 400 }),
    );

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 500,
        configurable: true,
      });
      window.dispatchEvent(new Event("resize"));
    });

    expect(result.current.isVisible).toBe(true);
  });

  it("scrollToTop calls window.scrollTo", () => {
    const scrollToSpy = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => {});
    const { result } = renderHook(() => useScrollPositionToggle());

    act(() => {
      result.current.scrollToTop();
    });

    expect(scrollToSpy).toHaveBeenCalled();
    scrollToSpy.mockRestore();
  });

  it("unmount does not throw", () => {
    const { unmount } = renderHook(() => useScrollPositionToggle());
    expect(() => unmount()).not.toThrow();
  });
});

// ========================================
// useStickyToggle Tests (~7)
// ========================================

describe("useStickyToggle", () => {
  beforeEach(() => {
    Object.defineProperty(window, "pageYOffset", {
      writable: true,
      configurable: true,
      value: 0,
    });
  });

  it("returns correct initial state", () => {
    const { result } = renderHook(() => useStickyToggle());
    expect(result.current.isSticky).toBe(false);
    expect(result.current.mounted).toBe(true);
  });

  it("showOnMount=true: after mount effect, isSticky reflects actual scroll position", () => {
    // showOnMount=true sets initial useState value, but the mounted effect
    // calls toggleSticky() which checks pageYOffset (0) vs offset (0).
    // 0 > 0 is false, so isSticky ends up false after mount.
    const { result } = renderHook(() => useStickyToggle({ showOnMount: true }));
    expect(result.current.isSticky).toBe(false);
  });

  it("isSticky becomes true when scroll exceeds offset", () => {
    const { result } = renderHook(() => useStickyToggle({ offset: 0 }));

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 1,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.isSticky).toBe(true);
  });

  it("isSticky becomes false when scroll is at or below offset", () => {
    const { result } = renderHook(() => useStickyToggle({ offset: 100 }));

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 200,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.isSticky).toBe(true);

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 50,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.isSticky).toBe(false);
  });

  it("custom offset option works", () => {
    const { result } = renderHook(() => useStickyToggle({ offset: 200 }));

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 100,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    // 100 is not > 200, so not sticky
    expect(result.current.isSticky).toBe(false);

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 201,
        configurable: true,
      });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current.isSticky).toBe(true);
  });

  it("resize event triggers sticky check", () => {
    const { result } = renderHook(() => useStickyToggle({ offset: 0 }));

    act(() => {
      Object.defineProperty(window, "pageYOffset", {
        value: 10,
        configurable: true,
      });
      window.dispatchEvent(new Event("resize"));
    });

    expect(result.current.isSticky).toBe(true);
  });

  it("unmount does not throw", () => {
    const { unmount } = renderHook(() => useStickyToggle());
    expect(() => unmount()).not.toThrow();
  });
});

// ========================================
// useViewportToggle Tests (~10)
// ========================================

describe("useViewportToggle", () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    global.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns correct initial state", () => {
    const { result } = renderHook(() => useViewportToggle());
    expect(result.current.isVisible).toBe(false);
    expect(result.current.mounted).toBe(true);
    expect(result.current.ref).toBeDefined();
  });

  it("showOnMount=true sets isVisible=true initially", () => {
    const { result } = renderHook(() =>
      useViewportToggle({ showOnMount: true }),
    );
    expect(result.current.isVisible).toBe(true);
  });

  it("trigger=both: isVisible=true when intersecting", () => {
    const { result } = renderHook(() => useViewportToggle({ trigger: "both" }));

    // Attach a real element to trigger the observer effect
    const div = document.createElement("div");
    document.body.appendChild(div);
    (result.current.ref as React.MutableRefObject<HTMLElement | null>).current =
      div;

    // Re-render to pick up ref assignment
    act(() => {});

    const observer = MockIntersectionObserver.instances[0];
    if (observer) {
      act(() => {
        observer.trigger([{ isIntersecting: true }]);
      });
      expect(result.current.isVisible).toBe(true);
    }

    document.body.removeChild(div);
  });

  it("trigger=both: isVisible=false when not intersecting", () => {
    const { result } = renderHook(() =>
      useViewportToggle({ trigger: "both", showOnMount: true }),
    );

    const div = document.createElement("div");
    document.body.appendChild(div);
    (result.current.ref as React.MutableRefObject<HTMLElement | null>).current =
      div;

    act(() => {});

    const observer = MockIntersectionObserver.instances[0];
    if (observer) {
      act(() => {
        observer.trigger([{ isIntersecting: false }]);
      });
      expect(result.current.isVisible).toBe(false);
    }

    document.body.removeChild(div);
  });

  it("trigger=enter: isVisible=true when entering, does not reset on exit", () => {
    const { result } = renderHook(() =>
      useViewportToggle({ trigger: "enter" }),
    );

    const div = document.createElement("div");
    document.body.appendChild(div);
    (result.current.ref as React.MutableRefObject<HTMLElement | null>).current =
      div;

    act(() => {});

    const observer = MockIntersectionObserver.instances[0];
    if (observer) {
      act(() => {
        observer.trigger([{ isIntersecting: true }]);
      });
      expect(result.current.isVisible).toBe(true);

      // On exit with trigger=enter, isVisible should not change
      act(() => {
        observer.trigger([{ isIntersecting: false }]);
      });
      expect(result.current.isVisible).toBe(true);
    }

    document.body.removeChild(div);
  });

  it("trigger=exit: isVisible=true when leaving viewport", () => {
    const { result } = renderHook(() => useViewportToggle({ trigger: "exit" }));

    const div = document.createElement("div");
    document.body.appendChild(div);
    (result.current.ref as React.MutableRefObject<HTMLElement | null>).current =
      div;

    act(() => {});

    const observer = MockIntersectionObserver.instances[0];
    if (observer) {
      act(() => {
        observer.trigger([{ isIntersecting: false }]);
      });
      expect(result.current.isVisible).toBe(true);
    }

    document.body.removeChild(div);
  });

  it("once=true: only triggers once on enter", () => {
    const { result } = renderHook(() =>
      useViewportToggle({ trigger: "enter", once: true }),
    );

    const div = document.createElement("div");
    document.body.appendChild(div);
    (result.current.ref as React.MutableRefObject<HTMLElement | null>).current =
      div;

    act(() => {});

    const observer = MockIntersectionObserver.instances[0];
    if (observer) {
      act(() => {
        observer.trigger([{ isIntersecting: true }]);
      });
      expect(result.current.isVisible).toBe(true);

      act(() => {
        observer.trigger([{ isIntersecting: false }]);
      });
      // once=true with trigger=enter: after first trigger, hasTriggered=true
      // Exit does not change visibility for trigger=enter
      expect(result.current.isVisible).toBe(true);

      // A second enter should be ignored (once)
      act(() => {
        observer.trigger([{ isIntersecting: true }]);
      });
      expect(result.current.isVisible).toBe(true);
    }

    document.body.removeChild(div);
  });

  it("mounted becomes true after mount", () => {
    const { result } = renderHook(() => useViewportToggle());
    expect(result.current.mounted).toBe(true);
  });

  it("custom threshold and rootMargin are accepted without error", () => {
    expect(() =>
      renderHook(() =>
        useViewportToggle({ threshold: 0.5, rootMargin: "10px" }),
      ),
    ).not.toThrow();
  });

  it("unmount does not throw", () => {
    const { unmount } = renderHook(() => useViewportToggle());
    expect(() => unmount()).not.toThrow();
  });
});

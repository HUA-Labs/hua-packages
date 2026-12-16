import { useEffect, useState } from "react";

interface ScrollToggleOptions {
  threshold?: number;
  showOnMount?: boolean;
  smooth?: boolean;
}

export function useScrollToggle(options: ScrollToggleOptions = {}) {
  const { threshold = 400, showOnMount = false, smooth = true } = options;

  const [measurement, setMeasurement] = useState<{
    threshold: number;
    passed: boolean;
  }>();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const toggleVisibility = () => {
      if (typeof window === "undefined") return;
      const passed = window.pageYOffset > threshold;
      setMeasurement((previous) =>
        previous &&
        Object.is(previous.threshold, threshold) &&
        previous.passed === passed
          ? previous
          : { threshold, passed },
      );
    };

    toggleVisibility();
    window.addEventListener("scroll", toggleVisibility, { passive: true });
    window.addEventListener("resize", toggleVisibility, { passive: true });

    return () => {
      window.removeEventListener("scroll", toggleVisibility);
      window.removeEventListener("resize", toggleVisibility);
    };
  }, [threshold, mounted]);

  const scrollToTop = () => {
    if (typeof window === "undefined") return;
    if (smooth) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.scrollTo(0, 0);
    }
  };

  return {
    isVisible: measurement?.passed ?? showOnMount,
    // A newly attached listener must wait for the current threshold's sample.
    thresholdPassed:
      measurement && Object.is(measurement.threshold, threshold)
        ? measurement.passed
        : undefined,
    scrollToTop,
    mounted,
  };
}

import { useState, useEffect, useLayoutEffect, useRef } from "react";

type ScrollDirection = "up" | "down" | "idle";

export interface ScrollDirectionConfig {
  threshold?: number; // 방향 변화를 감지할 최소 스크롤 거리
  idleDelay?: number; // idle 상태로 전환되는 지연 시간 (ms)
  showOnMount?: boolean;
}

export function useScrollDirection(options: ScrollDirectionConfig = {}) {
  const { threshold = 10, idleDelay = 150, showOnMount = false } = options;

  const [direction, setDirection] = useState<ScrollDirection>(
    showOnMount ? "idle" : "idle",
  );
  const [mounted, setMounted] = useState(false);
  const optionsRef = useRef({ threshold, idleDelay });
  useLayoutEffect(() => {
    optionsRef.current = { threshold, idleDelay };
  }, [threshold, idleDelay]);

  // 하이드레이션 이슈 해결을 위한 mounted 상태 관리
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    let lastScrollY = window.pageYOffset;
    let idleTimeout: number | undefined;

    const handleScroll = () => {
      const { threshold, idleDelay } = optionsRef.current;
      const currentScrollY = window.pageYOffset;
      if (Math.abs(currentScrollY - lastScrollY) > threshold) {
        setDirection(currentScrollY > lastScrollY ? "down" : "up");
        lastScrollY = currentScrollY;
      } else if (idleTimeout === undefined) {
        return;
      }

      // 작은 이동도 스크롤 중이라면 마지막 정지 시점을 늦춘다.
      window.clearTimeout(idleTimeout);
      idleTimeout = window.setTimeout(() => {
        idleTimeout = undefined;
        setDirection("idle");
      }, idleDelay);
    };

    // 이벤트 리스너 등록
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.clearTimeout(idleTimeout);
    };
  }, [mounted]);

  return {
    direction,
    mounted,
  };
}

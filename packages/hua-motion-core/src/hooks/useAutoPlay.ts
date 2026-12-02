import { useState, useEffect, useRef, useCallback } from "react";

export interface AutoPlayConfig {
  interval?: number; // 재생 간격 (ms)
  delay?: number; // 시작 지연 시간 (ms)
  repeat?: number | "infinite"; // 반복 횟수
  autoStart?: boolean; // 자동 시작 여부
  pauseOnHover?: boolean; // 호버 시 일시정지 여부
  pauseOnBlur?: boolean; // 페이지 블러 시 일시정지 여부
  showOnMount?: boolean;
}

export function useAutoPlay(options: AutoPlayConfig = {}) {
  const {
    interval = 3000,
    delay = 0,
    repeat = "infinite",
    autoStart = true,
    pauseOnHover = false,
    pauseOnBlur = true,
    showOnMount = false,
  } = options;

  const [isPlaying, setIsPlaying] = useState(showOnMount ? autoStart : false);
  const [currentStep, setCurrentStep] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const intervalRef = useRef<number | null>(null);
  const delayRef = useRef<{ id: number; deadline: number } | null>(null);
  const pausedDelayRef = useRef<number | null>(null);
  const repeatCountRef = useRef(0);

  // 하이드레이션 이슈 해결을 위한 mounted 상태 관리
  useEffect(() => {
    setMounted(true);
  }, []);

  const clearPlaybackTimers = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (delayRef.current !== null) {
      window.clearTimeout(delayRef.current.id);
      delayRef.current = null;
    }
  }, []);

  // 자동 재생 정지
  const stop = useCallback(() => {
    clearPlaybackTimers();
    pausedDelayRef.current = null;
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentStep(0);
    repeatCountRef.current = 0;
  }, [clearPlaybackTimers]);

  // 다음 단계로 진행
  const next = useCallback(() => {
    setCurrentStep((prev) => {
      const nextStep = prev + 1;

      // 반복 횟수 체크
      if (repeat !== "infinite") {
        repeatCountRef.current += 1;
        if (repeatCountRef.current >= repeat) {
          stop();
          return prev;
        }
      }

      return nextStep;
    });
  }, [repeat, stop]);

  const schedulePlayback = useCallback(
    (wait: number) => {
      const startInterval = () => {
        delayRef.current = null;
        intervalRef.current = window.setInterval(next, interval);
      };

      if (wait > 0) {
        const deadline = performance.now() + wait;
        const id = window.setTimeout(startInterval, wait);
        delayRef.current = { id, deadline };
      } else {
        startInterval();
      }
    },
    [interval, next],
  );

  // 일시정지
  const pause = useCallback(() => {
    const pending = delayRef.current;
    if (pending === null && intervalRef.current === null) return;

    pausedDelayRef.current =
      pending === null ? 0 : Math.max(0, pending.deadline - performance.now());
    clearPlaybackTimers();
    setIsPaused(true);
  }, [clearPlaybackTimers]);

  // 재개
  const resume = useCallback(() => {
    const remaining = pausedDelayRef.current;
    if (remaining === null) return;

    pausedDelayRef.current = null;
    setIsPaused(false);
    schedulePlayback(remaining);
  }, [schedulePlayback]);

  // 자동 재생 시작
  const start = useCallback(() => {
    if (!mounted) return;

    clearPlaybackTimers();
    pausedDelayRef.current = null;
    setIsPlaying(true);
    setIsPaused(false);
    setCurrentStep(0);
    repeatCountRef.current = 0;
    schedulePlayback(delay);
  }, [mounted, delay, clearPlaybackTimers, schedulePlayback]);

  // 이전 단계로 이동
  const previous = useCallback(() => {
    setCurrentStep((prev) => Math.max(0, prev - 1));
  }, []);

  // 특정 단계로 이동
  const goTo = useCallback((step: number) => {
    setCurrentStep(Math.max(0, step));
  }, []);

  // 자동 시작
  useEffect(() => {
    if (mounted && autoStart) {
      start();
    }
  }, [mounted, autoStart, start]);

  // 호버 이벤트 처리
  useEffect(() => {
    if (!pauseOnHover) return;

    const handleMouseEnter = () => {
      if (isPlaying && !isPaused) {
        pause();
      }
    };

    const handleMouseLeave = () => {
      if (isPlaying && isPaused) {
        resume();
      }
    };

    document.addEventListener("mouseenter", handleMouseEnter);
    document.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      document.removeEventListener("mouseenter", handleMouseEnter);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [pauseOnHover, isPlaying, isPaused, pause, resume]);

  // 페이지 블러 이벤트 처리
  useEffect(() => {
    if (!pauseOnBlur) return;

    const handleBlur = () => {
      if (isPlaying && !isPaused) {
        pause();
      }
    };

    const handleFocus = () => {
      if (isPlaying && isPaused) {
        resume();
      }
    };

    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, [pauseOnBlur, isPlaying, isPaused, pause, resume]);

  // 클린업
  useEffect(() => {
    return () => {
      clearPlaybackTimers();
      pausedDelayRef.current = null;
    };
  }, [clearPlaybackTimers]);

  return {
    isPlaying,
    isPaused,
    currentStep,
    mounted,
    start,
    stop,
    pause,
    resume,
    next,
    previous,
    goTo,
  };
}

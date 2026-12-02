import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
} from "react";
import { BounceOptions, EntranceMotionReturn, MotionElement } from "../types";
import { useMotionProfile } from "../profiles/MotionProfileContext";
import { observeElement } from "../utils/sharedIntersectionObserver";

interface ResetFrame {
  id: number;
  element: MotionElement;
  transition: string;
  priority: string;
}

function restoreResetTransition({ element, transition, priority }: ResetFrame) {
  if (
    element.style.transition === "none" &&
    element.style.getPropertyPriority("transition") === ""
  ) {
    element.style.setProperty("transition", transition, priority);
  }
}

export function useBounceIn<T extends MotionElement = HTMLDivElement>(
  options: BounceOptions = {},
): EntranceMotionReturn<T> {
  const profile = useMotionProfile();
  const {
    duration = 600,
    delay = 0,
    autoStart = true,
    intensity = profile.entrance.bounce.intensity,
    threshold = profile.base.threshold,
    triggerOnce = profile.base.triggerOnce,
    easing = profile.entrance.bounce.easing,
    onComplete,
    onStart,
    onStop,
    onReset,
  } = options;

  const ref = useRef<T>(null);
  const [scale, setScale] = useState(autoStart ? 0 : 1);
  const [opacity, setOpacity] = useState(autoStart ? 0 : 1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isVisible, setIsVisible] = useState(autoStart ? false : true);
  const [progress, setProgress] = useState(autoStart ? 0 : 1);

  const timeoutRef = useRef<number | null>(null);
  const resetFrameRef = useRef<ResetFrame | null>(null);
  const mountedRef = useRef(true);
  const startRef = useRef<() => void>(() => {});

  // 모션 시작 함수
  const start = useCallback(() => {
    if (!mountedRef.current || timeoutRef.current !== null) return;

    setIsAnimating(true);
    setScale(0);
    setOpacity(0);
    setProgress(0);

    // The pending timer moves from the entrance delay to the settle phase.
    const timeout = window.setTimeout(() => {
      timeoutRef.current = window.setTimeout(() => {
        timeoutRef.current = null;
        if (!mountedRef.current) return;
        setProgress(1);
        setScale(1);
        setIsVisible(true);
        setIsAnimating(false);
        onComplete?.();
      }, duration * 0.3);

      setProgress(0.5);
      setScale(1 + intensity);
      setOpacity(1);
    }, delay);
    timeoutRef.current = timeout;
    try {
      onStart?.();
    } catch (error) {
      if (timeoutRef.current === timeout) {
        window.clearTimeout(timeout);
        timeoutRef.current = null;
        setIsAnimating(false);
      }
      throw error;
    }
  }, [delay, intensity, duration, onStart, onComplete]);

  // startRef 업데이트 (IntersectionObserver에서 안정적인 참조 사용)
  startRef.current = start;

  // 모션 중단 함수
  const stop = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setIsAnimating(false);
    onStop?.();
  }, [onStop]);

  // 모션 리셋 함수
  const reset = useCallback(() => {
    stop();
    setScale(0);
    setOpacity(0);
    setProgress(0);
    setIsVisible(false);

    const element = ref.current;
    if (element) {
      const previous = resetFrameRef.current;
      if (previous) {
        cancelAnimationFrame(previous.id);
        restoreResetTransition(previous);
      }

      const transition = element.style.transition;
      const priority = element.style.getPropertyPriority("transition");
      element.style.setProperty("transition", "none");
      element.style.opacity = "0";
      element.style.transform = "scale(0)";

      const id = requestAnimationFrame(() => {
        resetFrameRef.current = null;
        restoreResetTransition(frame);
      });
      const frame = { id, element, transition, priority };
      resetFrameRef.current = frame;
    }
    onReset?.();
  }, [stop, onReset]);

  // 모션 일시정지 함수 (no-op: CSS transition은 JS pause 미지원)
  const pause = useCallback(() => {}, []);

  // 모션 재개 함수 (no-op: CSS transition은 JS resume 미지원)
  const resume = useCallback(() => {}, []);

  // IntersectionObserver 설정 (공유 observer pool 사용)
  useEffect(() => {
    if (!ref.current || !autoStart) return;
    return observeElement(
      ref.current,
      (entry) => {
        if (entry.isIntersecting) startRef.current();
      },
      { threshold },
      triggerOnce,
    );
  }, [autoStart, threshold, triggerOnce]);

  const stopRef = useRef(stop);
  useLayoutEffect(() => {
    stopRef.current = stop;
    mountedRef.current = true;
  }, [stop]);

  useEffect(() => {
    return () => {
      // Suspense can hide the layout while keeping this passive lifetime.
      mountedRef.current = false;
      const resetFrame = resetFrameRef.current;
      if (resetFrame) {
        cancelAnimationFrame(resetFrame.id);
        resetFrameRef.current = null;
        restoreResetTransition(resetFrame);
      }
      stopRef.current();
    };
  }, []);

  // 스타일 계산 - 메모이제이션으로 불필요한 리렌더링 방지
  const style = useMemo(
    () =>
      ({
        transform: `scale(${scale})`,
        opacity,
        transition: `all ${duration}ms ${easing}`,
        "--motion-delay": `${delay}ms`,
        "--motion-duration": `${duration}ms`,
        "--motion-easing": easing,
        "--motion-progress": `${progress}`,
      }) as const,
    [scale, opacity, duration, easing, delay, progress],
  );

  return {
    ref,
    isVisible,
    isAnimating,
    style,
    progress,
    start,
    reset,
    stop,
    pause,
    resume,
  };
}

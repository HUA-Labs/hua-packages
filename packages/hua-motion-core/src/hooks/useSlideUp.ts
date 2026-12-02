import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
} from "react";
import { SlideOptions, EntranceMotionReturn, MotionElement } from "../types";
import { useMotionProfile } from "../profiles/MotionProfileContext";
import { observeElement } from "../utils/sharedIntersectionObserver";

export function useSlideUp<T extends MotionElement = HTMLDivElement>(
  options: SlideOptions = {},
): EntranceMotionReturn<T> {
  const profile = useMotionProfile();
  const {
    delay = 0,
    duration = profile.base.duration,
    threshold = profile.base.threshold,
    triggerOnce = profile.base.triggerOnce,
    easing = profile.entrance.slide.easing,
    autoStart = true,
    direction = "up",
    distance = profile.entrance.slide.distance,
    onComplete,
    onStart,
    onStop,
    onReset,
  } = options;

  const ref = useRef<T>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [nodeReady, setNodeReady] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const startRef = useRef<() => void>(() => {});

  // ref가 DOM에 연결되었는지 polling으로 감지
  useEffect(() => {
    if (nodeReady) return;
    if (ref.current) {
      setNodeReady(true);
      return;
    }
    const id = setInterval(() => {
      if (ref.current) {
        setNodeReady(true);
        clearInterval(id);
      }
    }, 50);
    return () => clearInterval(id);
  }, [nodeReady]);

  // 방향에 따른 초기 위치 계산
  const getInitialTransform = useCallback(() => {
    switch (direction) {
      case "up":
        return `translateY(${distance}px)`;
      case "down":
        return `translateY(-${distance}px)`;
      case "left":
        return `translateX(${distance}px)`;
      case "right":
        return `translateX(-${distance}px)`;
      default:
        return `translateY(${distance}px)`;
    }
  }, [direction, distance]);

  // 모션 시작 함수
  const start = useCallback(() => {
    if (!mountedRef.current || timeoutRef.current !== null) return;

    setIsAnimating(true);
    setProgress(0);
    const complete = () => {
      if (!mountedRef.current) return;
      setIsVisible(true);
      setProgress(1);
      setIsAnimating(false);
      onComplete?.();
    };

    if (delay > 0) {
      // Claim the delay before onStart, which can call start or stop itself.
      const timeout = window.setTimeout(() => {
        timeoutRef.current = null;
        complete();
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
      return;
    }

    onStart?.();
    complete();
  }, [delay, onStart, onComplete]);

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
    setIsVisible(false);
    setProgress(0);
    onReset?.();
  }, [stop, onReset]);

  // 모션 일시정지 함수 (no-op: CSS transition은 JS pause 미지원)
  const pause = useCallback(() => {}, []);

  // 모션 재개 함수 (no-op: CSS transition은 JS resume 미지원)
  const resume = useCallback(() => {}, []);

  // Intersection Observer 설정 (공유 observer pool 사용)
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
  }, [autoStart, threshold, triggerOnce, nodeReady]);

  const stopRef = useRef(stop);
  useLayoutEffect(() => {
    stopRef.current = stop;
    mountedRef.current = true;
  }, [stop]);

  useEffect(() => {
    return () => {
      // Suspense can hide the layout while keeping this passive lifetime.
      mountedRef.current = false;
      stopRef.current();
    };
  }, []);

  // 초기 transform 값 메모이제이션
  const initialTransform = useMemo(
    () => getInitialTransform(),
    [getInitialTransform],
  );

  // 최종 transform 값 (방향에 따라 translateX(0) 또는 translateY(0))
  const finalTransform = useMemo(() => {
    return direction === "left" || direction === "right"
      ? "translateX(0)"
      : "translateY(0)";
  }, [direction]);

  // 스타일 계산 (React 19 호환) - 메모이제이션으로 불필요한 리렌더링 방지
  const style = useMemo(
    () =>
      ({
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? finalTransform : initialTransform,
        transition: `opacity ${duration}ms ${easing}, transform ${duration}ms ${easing}`,
        "--motion-delay": `${delay}ms`,
        "--motion-duration": `${duration}ms`,
        "--motion-easing": easing,
        "--motion-progress": `${progress}`,
        "--motion-direction": direction,
        "--motion-distance": `${distance}px`,
      }) as const,
    [
      isVisible,
      initialTransform,
      finalTransform,
      duration,
      easing,
      delay,
      progress,
      direction,
      distance,
    ],
  );

  return {
    ref,
    isVisible,
    isAnimating,
    style,
    progress,
    start,
    stop,
    reset,
    pause,
    resume,
  };
}

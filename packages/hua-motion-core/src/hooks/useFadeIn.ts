import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
} from "react";
import { FadeInOptions, EntranceMotionReturn, MotionElement } from "../types";
import { useMotionProfile } from "../profiles/MotionProfileContext";
import { observeElement } from "../utils/sharedIntersectionObserver";

export function useFadeIn<T extends MotionElement = HTMLDivElement>(
  options: FadeInOptions = {},
): EntranceMotionReturn<T> {
  const profile = useMotionProfile();
  const {
    delay = 0,
    duration = profile.base.duration,
    threshold = profile.base.threshold,
    triggerOnce = profile.base.triggerOnce,
    easing = profile.base.easing,
    autoStart = true,
    initialOpacity = profile.entrance.fade.initialOpacity,
    targetOpacity = 1,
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
  const motionRef = useRef<number | null>(null);
  const pendingStart = useRef<{ timeout?: number } | null>(null);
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

  // 모션 시작 함수
  const start = useCallback(() => {
    if (!mountedRef.current || pendingStart.current) return;

    // Claim the run before onStart, including starts with no timer.
    const run: { timeout?: number } = {};
    pendingStart.current = run;
    setIsAnimating(true);
    setProgress(0);
    const complete = () => {
      if (!mountedRef.current || pendingStart.current !== run) return;
      pendingStart.current = null;
      setIsVisible(true);
      setProgress(1);
      setIsAnimating(false);
      onComplete?.();
    };

    if (delay > 0) {
      run.timeout = window.setTimeout(complete, delay);
    }
    try {
      onStart?.();
    } catch (error) {
      if (pendingStart.current === run) {
        pendingStart.current = null;
        window.clearTimeout(run.timeout);
        setIsAnimating(false);
      }
      throw error;
    }
    if (run.timeout === undefined) complete();
  }, [delay, onStart, onComplete]);

  // startRef 업데이트 (IntersectionObserver에서 안정적인 참조 사용)
  startRef.current = start;

  // 모션 중단 함수
  const stop = useCallback(() => {
    const run = pendingStart.current;
    pendingStart.current = null;
    if (run?.timeout !== undefined) window.clearTimeout(run.timeout);
    if (motionRef.current) {
      cancelAnimationFrame(motionRef.current);
      motionRef.current = null;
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

  // 스타일 계산 (React 19 호환) - 메모이제이션으로 불필요한 리렌더링 방지
  const style = useMemo(
    () =>
      ({
        opacity: isVisible ? targetOpacity : initialOpacity,
        transition: `opacity ${duration}ms ${easing}`,
        "--motion-delay": `${delay}ms`,
        "--motion-duration": `${duration}ms`,
        "--motion-easing": easing,
        "--motion-progress": `${progress}`,
      }) as const,
    [
      isVisible,
      targetOpacity,
      initialOpacity,
      duration,
      easing,
      delay,
      progress,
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

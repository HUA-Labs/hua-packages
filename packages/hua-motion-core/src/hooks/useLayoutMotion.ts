import { useRef, useState, useCallback, useEffect } from "react";

export interface LayoutMotionConfig {
  from: {
    width?: number | string;
    height?: number | string;
    flexDirection?: "row" | "column" | "row-reverse" | "column-reverse";
    justifyContent?:
      | "flex-start"
      | "flex-end"
      | "center"
      | "space-between"
      | "space-around"
      | "space-evenly";
    alignItems?: "flex-start" | "flex-end" | "center" | "stretch" | "baseline";
    gap?: number | string;
    gridTemplateColumns?: string;
    gridTemplateRows?: string;
    gridGap?: number | string;
  };
  to: {
    width?: number | string;
    height?: number | string;
    flexDirection?: "row" | "column" | "row-reverse" | "column-reverse";
    justifyContent?:
      | "flex-start"
      | "flex-end"
      | "center"
      | "space-between"
      | "space-around"
      | "space-evenly";
    alignItems?: "flex-start" | "flex-end" | "center" | "stretch" | "baseline";
    gap?: number | string;
    gridTemplateColumns?: string;
    gridTemplateRows?: string;
    gridGap?: number | string;
  };
  duration?: number;
  easing?: string;
  autoStart?: boolean;
  onComplete?: () => void;
}

export interface LayoutState {
  isAnimating: boolean;
  progress: number;
  currentStyle: React.CSSProperties;
}

export function useLayoutMotion(config: LayoutMotionConfig) {
  const {
    from,
    to,
    duration = 500,
    easing = "ease-in-out",
    autoStart = false,
    onComplete,
  } = config;

  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<LayoutState>({
    isAnimating: false,
    progress: 0,
    currentStyle: {},
  });

  const motionFrameRef = useRef<number | null>(null);
  const activeStep = useRef<FrameRequestCallback | null>(null);
  const startTimeRef = useRef<number>(0);

  // CSS 값 파싱
  const parseValue = useCallback(
    (value: number | string | undefined): number => {
      if (typeof value === "number") return value;
      if (typeof value === "string") {
        const match = value.match(/^(\d+(?:\.\d+)?)(px|%|em|rem|vh|vw)?$/);
        return match ? parseFloat(match[1]) : 0;
      }
      return 0;
    },
    [],
  );

  // 값 보간
  const interpolate = useCallback(
    (from: number, to: number, progress: number): number => {
      return from + (to - from) * progress;
    },
    [],
  );

  // 이징 적용
  const applyEasing = useCallback(
    (t: number): number => {
      switch (easing) {
        case "ease-in":
          return t * t;
        case "ease-out":
          return 1 - (1 - t) * (1 - t);
        case "ease-in-out":
          return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        default:
          return t;
      }
    },
    [easing],
  );

  // 스타일 계산
  const calculateStyle = useCallback(
    (progress: number): React.CSSProperties => {
      const easedProgress = applyEasing(progress);
      const style: React.CSSProperties = {};

      // 크기 모션
      if (from.width !== undefined && to.width !== undefined) {
        const fromWidth = parseValue(from.width);
        const toWidth = parseValue(to.width);
        style.width = `${interpolate(fromWidth, toWidth, easedProgress)}px`;
      }

      if (from.height !== undefined && to.height !== undefined) {
        const fromHeight = parseValue(from.height);
        const toHeight = parseValue(to.height);
        style.height = `${interpolate(fromHeight, toHeight, easedProgress)}px`;
      }

      // Flexbox 모션
      if (from.flexDirection !== to.flexDirection) {
        style.flexDirection =
          progress < 0.5 ? from.flexDirection : to.flexDirection;
      }

      if (from.justifyContent !== to.justifyContent) {
        style.justifyContent =
          progress < 0.5 ? from.justifyContent : to.justifyContent;
      }

      if (from.alignItems !== to.alignItems) {
        style.alignItems = progress < 0.5 ? from.alignItems : to.alignItems;
      }

      if (from.gap !== undefined && to.gap !== undefined) {
        const fromGap = parseValue(from.gap);
        const toGap = parseValue(to.gap);
        style.gap = `${interpolate(fromGap, toGap, easedProgress)}px`;
      }

      // Grid 모션
      if (from.gridTemplateColumns !== to.gridTemplateColumns) {
        style.gridTemplateColumns =
          progress < 0.5 ? from.gridTemplateColumns : to.gridTemplateColumns;
      }

      if (from.gridTemplateRows !== to.gridTemplateRows) {
        style.gridTemplateRows =
          progress < 0.5 ? from.gridTemplateRows : to.gridTemplateRows;
      }

      if (from.gridGap !== undefined && to.gridGap !== undefined) {
        const fromGridGap = parseValue(from.gridGap);
        const toGridGap = parseValue(to.gridGap);
        style.gridGap = `${interpolate(fromGridGap, toGridGap, easedProgress)}px`;
      }

      return style;
    },
    [from, to, applyEasing, parseValue, interpolate],
  );

  // 모션 업데이트
  const updateMotion = useCallback(() => {
    const elapsed = Date.now() - startTimeRef.current;
    const progress = duration <= 0 ? 1 : Math.min(elapsed / duration, 1);

    setState((prev) => ({
      ...prev,
      progress,
      currentStyle: calculateStyle(progress),
    }));

    if (progress < 1) {
      motionFrameRef.current = requestAnimationFrame(updateMotion);
    } else {
      setState((prev) => ({ ...prev, isAnimating: false }));
      motionFrameRef.current = null;
      activeStep.current = null;
      onComplete?.();
    }
  }, [duration, calculateStyle, onComplete]);

  // 모션 시작
  const start = useCallback(() => {
    if (motionFrameRef.current !== null) cancelAnimationFrame(motionFrameRef.current);
    setState((prev) => ({ ...prev, isAnimating: true, progress: 0 }));
    activeStep.current = updateMotion;
    startTimeRef.current = Date.now();
    motionFrameRef.current = requestAnimationFrame(updateMotion);
  }, [updateMotion]);

  // 모션 정지
  const stop = useCallback(() => {
    activeStep.current = null;
    setState((prev) => ({ ...prev, isAnimating: false }));
    if (motionFrameRef.current !== null) {
      cancelAnimationFrame(motionFrameRef.current);
      motionFrameRef.current = null;
    }
  }, []);

  // 모션 리셋
  const reset = useCallback(() => {
    activeStep.current = null;
    setState({
      isAnimating: false,
      progress: 0,
      currentStyle: calculateStyle(0),
    });
    if (motionFrameRef.current !== null) {
      cancelAnimationFrame(motionFrameRef.current);
      motionFrameRef.current = null;
    }
  }, [calculateStyle]);

  const startRef = useRef(start);
  useEffect(() => { startRef.current = start; }, [start]);

  // 자동 시작
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStart && !autoStarted.current) startRef.current();
    autoStarted.current = autoStart;
  }, [autoStart]);

  useEffect(() => {
    if (activeStep.current && motionFrameRef.current === null) {
      motionFrameRef.current = requestAnimationFrame(activeStep.current);
    }
    return () => {
      if (motionFrameRef.current !== null) {
        cancelAnimationFrame(motionFrameRef.current);
        motionFrameRef.current = null;
      }
    };
  }, []);

  return {
    ref,
    state,
    start,
    stop,
    reset,
  };
}

// 레이아웃 전환 헬퍼
export function createLayoutTransition(
  from: LayoutMotionConfig["from"],
  to: LayoutMotionConfig["to"],
  options: Partial<LayoutMotionConfig> = {},
) {
  return {
    from,
    to,
    duration: options.duration || 500,
    easing: options.easing || "ease-in-out",
    autoStart: options.autoStart || false,
    onComplete: options.onComplete,
  };
}

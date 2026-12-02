import { useState, useEffect, useRef, useCallback } from "react";

export interface GameLoopConfig {
  fps?: number; // 목표 FPS (기본값: 60)
  autoStart?: boolean; // 자동 시작 여부
  maxFPS?: number; // 최대 FPS 제한
  minFPS?: number; // 최소 FPS 경고
  showOnMount?: boolean;
}

export interface GameState {
  isRunning: boolean;
  fps: number;
  deltaTime: number;
  elapsedTime: number;
  frameCount: number;
  mounted: boolean;
}

interface GameLoopReturn {
  isRunning: boolean;
  fps: number; // 현재 FPS
  deltaTime: number; // 프레임 간 시간 차이 (ms)
  elapsedTime: number; // 총 경과 시간 (ms)
  frameCount: number; // 총 프레임 수
  mounted: boolean;
  start: () => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  onUpdate: (
    callback: (deltaTime: number, elapsedTime: number) => void,
  ) => void;
  onRender: (
    callback: (deltaTime: number, elapsedTime: number) => void,
  ) => void;
}

/** @internal */
export function useGameLoop(options: GameLoopConfig = {}): GameLoopReturn {
  const {
    fps = 60,
    autoStart = false,
    maxFPS = 120,
    minFPS = 30,
    showOnMount = false,
  } = options;

  const [mode, setMode] = useState<"running" | "paused" | "stopped">(
    showOnMount && autoStart ? "running" : "stopped",
  );
  const isRunning = mode !== "stopped";
  const [currentFPS, setCurrentFPS] = useState(0);
  const [deltaTime, setDeltaTime] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [frameCount, setFrameCount] = useState(0);
  const [mounted, setMounted] = useState(false);

  const elapsedRef = useRef(0);
  const lastTimeRef = useRef<number | null>(null);
  const frameTimeRef = useRef(1000 / fps); // 목표 프레임 시간
  const fpsUpdateTimeRef = useRef(0);
  const fpsFrameCountRef = useRef(0);

  const updateCallbacksRef = useRef<
    ((deltaTime: number, elapsedTime: number) => void)[]
  >([]);
  const renderCallbacksRef = useRef<
    ((deltaTime: number, elapsedTime: number) => void)[]
  >([]);

  // 하이드레이션 이슈 해결을 위한 mounted 상태 관리
  useEffect(() => {
    setMounted(true);
  }, []);

  // 게임 루프 메인 함수
  useEffect(() => {
    if (mode !== "running") return;
    let active = true;
    lastTimeRef.current = null;
    let frame: number;
    const gameLoop = (currentTime: number) => {
      // 첫 프레임 처리
      if (lastTimeRef.current === null) {
        lastTimeRef.current = currentTime;
        frame = requestAnimationFrame(gameLoop);
        return;
      }

      // 델타 타임 계산
      const delta = currentTime - lastTimeRef.current;
      const targetDelta = frameTimeRef.current;

      // FPS 제한 적용
      if (delta >= targetDelta) {
        // 업데이트 로직 실행
        updateCallbacksRef.current.forEach((callback) => {
          if (!active) return;
          try {
            callback(delta, elapsedRef.current);
          } catch (error) {
            if (process.env.NODE_ENV === "development") {
              console.error("Game loop update error:", error);
            }
          }
        });

        // 렌더링 로직 실행
        renderCallbacksRef.current.forEach((callback) => {
          if (!active) return;
          try {
            callback(delta, elapsedRef.current);
          } catch (error) {
            if (process.env.NODE_ENV === "development") {
              console.error("Game loop render error:", error);
            }
          }
        });

        if (!active) return;

        // 상태 업데이트
        setDeltaTime(delta);
        elapsedRef.current += delta;
        setElapsedTime(elapsedRef.current);
        setFrameCount((prev) => prev + 1);
        lastTimeRef.current = currentTime;

        // FPS 계산 (1초마다 업데이트)
        fpsFrameCountRef.current++;
        if (currentTime - fpsUpdateTimeRef.current >= 1000) {
          const newFPS = Math.round(
            (fpsFrameCountRef.current * 1000) /
              (currentTime - fpsUpdateTimeRef.current),
          );
          setCurrentFPS(newFPS);
          fpsFrameCountRef.current = 0;
          fpsUpdateTimeRef.current = currentTime;

          // FPS 경고 (개발 모드에서만)
          if (
            process.env.NODE_ENV === "development" &&
            typeof window !== "undefined" &&
            window.location.hostname === "localhost"
          ) {
            if (newFPS < minFPS) {
              console.warn(`Low FPS detected: ${newFPS} (min: ${minFPS})`);
            }
          }
        }
      }

      // 다음 프레임 요청
      frame = requestAnimationFrame(gameLoop);
    };
    frame = requestAnimationFrame(gameLoop);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [mode, minFPS]);

  // 게임 루프 시작
  const start = useCallback(() => {
    if (!mounted) return;

    setMode("running");
    elapsedRef.current = 0;
    setElapsedTime(0);
    setFrameCount(0);
    setDeltaTime(0);
    setCurrentFPS(0);

    lastTimeRef.current = null;
    fpsUpdateTimeRef.current = 0;
    fpsFrameCountRef.current = 0;
  }, [mounted]);

  // 게임 루프 정지
  const stop = useCallback(() => {
    setMode("stopped");
  }, []);

  // 게임 루프 일시정지
  const pause = useCallback(() => {
    setMode((current) => current === "running" ? "paused" : current);
  }, []);

  // 게임 루프 재개
  const resume = useCallback(() => {
    setMode((current) => current === "paused" ? "running" : current);
  }, []);

  // 게임 루프 리셋
  const reset = useCallback(() => {
    elapsedRef.current = 0;
    setElapsedTime(0);
    setFrameCount(0);
    setDeltaTime(0);
    setCurrentFPS(0);

    lastTimeRef.current = null;
    fpsUpdateTimeRef.current = 0;
    fpsFrameCountRef.current = 0;
  }, []);

  // 업데이트 콜백 등록
  const onUpdate = useCallback(
    (callback: (deltaTime: number, elapsedTime: number) => void) => {
      updateCallbacksRef.current.push(callback);

      // 클린업 함수 반환
      return () => {
        const index = updateCallbacksRef.current.indexOf(callback);
        if (index > -1) {
          updateCallbacksRef.current.splice(index, 1);
        }
      };
    },
    [],
  );

  // 렌더링 콜백 등록
  const onRender = useCallback(
    (callback: (deltaTime: number, elapsedTime: number) => void) => {
      renderCallbacksRef.current.push(callback);

      // 클린업 함수 반환
      return () => {
        const index = renderCallbacksRef.current.indexOf(callback);
        if (index > -1) {
          renderCallbacksRef.current.splice(index, 1);
        }
      };
    },
    [],
  );

  // FPS 변경 시 프레임 시간 업데이트
  useEffect(() => {
    frameTimeRef.current = 1000 / Math.min(fps, maxFPS);
  }, [fps, maxFPS]);

  // 자동 시작
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!mounted) return;
    if (autoStart && !autoStarted.current && mode === "stopped") start();
    autoStarted.current = autoStart;
  }, [mounted, autoStart, mode, start]);

  return {
    isRunning,
    fps: currentFPS,
    deltaTime,
    elapsedTime,
    frameCount,
    mounted,
    start,
    stop,
    pause,
    resume,
    reset,
    onUpdate,
    onRender,
  };
}

import { useState, useEffect, useRef, useCallback } from "react";

export interface MotionStep {
  id: string;
  /** Step duration in seconds. */
  duration: number;
  /** Absolute start offset in seconds. */
  delay?: number;
  ease?:
    | "linear"
    | "ease-in"
    | "ease-out"
    | "ease-in-out"
    | "bounce"
    | "elastic";
  onStart?: () => void;
  onUpdate?: (progress: number) => void;
  onComplete?: () => void;
  onError?: (error: Error) => void;
}

export interface OrchestrationConfig {
  // 기본 설정
  autoStart?: boolean; // 자동 시작 여부
  loop?: boolean; // 반복 여부
  /** Additional passes when loop is enabled. -1 repeats indefinitely. */
  loopCount?: number;
  loopDelay?: number; // 반복 간 지연 시간 (ms)

  // 타임라인 설정
  timeline?: MotionStep[]; // 모션 시퀀스
  duration?: number; // 전체 지속 시간 (초)

  // 제어 설정
  speed?: number; // 재생 속도 (1 = 정상, 2 = 2배 빠름)
  reverse?: boolean; // 역방향 재생

  // 콜백 함수들
  onStart?: () => void;
  onComplete?: () => void;
  onLoop?: (count: number) => void;
  onError?: (error: Error) => void;
  onProgress?: (progress: number) => void;
  onStepStart?: (stepId: string) => void;
  onStepComplete?: (stepId: string) => void;
}

interface OrchestrationState {
  isPlaying: boolean;
  isPaused: boolean;
  currentTime: number;
  progress: number;
  currentStep: string | null;
  loopCount: number;
  error: string | null;
}

interface OrchestrationReturn {
  // 상태
  isPlaying: boolean;
  isPaused: boolean;
  currentTime: number;
  progress: number;
  currentStep: string | null;
  loopCount: number;
  error: string | null;

  // 제어
  play: () => void;
  pause: () => void;
  stop: () => void;
  reset: () => void;
  seek: (time: number) => void;
  setSpeed: (speed: number) => void;
  reverse: () => void;

  // 타임라인 관리
  addStep: (step: MotionStep) => void;
  removeStep: (stepId: string) => void;
  updateStep: (stepId: string, updates: Partial<MotionStep>) => void;
  reorderSteps: (stepIds: string[]) => void;

  // 유틸리티
  getStepProgress: (stepId: string) => number;
  getStepTime: (stepId: string) => number;
  getTotalDuration: () => number;
}

interface LoopWait {
  remainingMs: number;
  deadline: number;
  timer: ReturnType<typeof setTimeout> | null;
}

export function useOrchestration(
  options: OrchestrationConfig = {},
): OrchestrationReturn {
  const {
    autoStart = false,
    loop = false,
    loopCount = -1,
    loopDelay = 1000,
    timeline = [],
    duration: totalDuration,
    speed = 1,
    reverse = false,
    onStart,
    onComplete,
    onLoop,
    onError: _onError,
    onProgress,
    onStepStart,
    onStepComplete,
  } = options;

  const [state, setState] = useState<OrchestrationState>({
    isPlaying: false,
    isPaused: false,
    currentTime: 0,
    progress: 0,
    currentStep: null,
    loopCount: 0,
    error: null,
  });

  const [steps, setSteps] = useState<MotionStep[]>(timeline);
  const [currentSpeed, setCurrentSpeed] = useState(speed);
  const [isReversed, setIsReversed] = useState(reverse);

  const motionRef = useRef<number | null>(null);
  const loopWaitRef = useRef<LoopWait | null>(null);
  const loopCountRef = useRef(0);
  const startTimeRef = useRef<number>(0);
  const currentTimeRef = useRef(0);
  // Own transport changes synchronously, before React publishes the next render.
  const playbackRef = useRef<"idle" | "playing" | "paused" | "completed">(
    "idle",
  );
  const stepStartTimesRef = useRef<Map<string, number>>(new Map());
  const stepDurationsRef = useRef<Map<string, number>>(new Map());
  // A callback can pause between the two notifications for a step event.
  const stepStartCallbacksRef = useRef(new Map<string, "first" | "done">());
  const stepCompleteCallbacksRef = useRef(new Map<string, "first" | "done">());

  // 이징 함수
  const getEasing = useCallback(
    (t: number, ease: string = "linear"): number => {
      switch (ease) {
        case "linear":
          return t;
        case "ease-in":
          return t * t;
        case "ease-out":
          return 1 - (1 - t) * (1 - t);
        case "ease-in-out":
          return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        case "bounce":
          if (t < 1 / 2.75) {
            return 7.5625 * t * t;
          } else if (t < 2 / 2.75) {
            return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
          } else if (t < 2.5 / 2.75) {
            return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
          } else {
            return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
          }
        case "elastic":
          if (t === 0) return 0;
          if (t === 1) return 1;
          return (
            Math.pow(2, -10 * t) *
              Math.sin(((t - 0.075) * (2 * Math.PI)) / 0.3) +
            1
          );
        default:
          return t;
      }
    },
    [],
  );

  // 전체 지속 시간 계산
  const getTotalDuration = useCallback((): number => {
    if (totalDuration) return totalDuration;

    let maxEndTime = 0;
    steps.forEach((step) => {
      const stepEndTime = (step.delay || 0) + step.duration;
      maxEndTime = Math.max(maxEndTime, stepEndTime);
    });
    return maxEndTime;
  }, [steps, totalDuration]);

  // 스텝 시작 시간 계산
  const calculateStepTimes = useCallback(() => {
    const stepTimes = new Map<string, number>();
    const stepDurations = new Map<string, number>();

    steps.forEach((step) => {
      stepTimes.set(step.id, step.delay || 0);
      stepDurations.set(step.id, step.duration);
    });

    stepStartTimesRef.current = stepTimes;
    stepDurationsRef.current = stepDurations;
  }, [steps]);

  // 현재 스텝 찾기
  const getCurrentStep = useCallback(
    (time: number): string | null => {
      for (const step of steps) {
        const startTime = stepStartTimesRef.current.get(step.id) || 0;
        const endTime =
          startTime + (stepDurationsRef.current.get(step.id) || 0);

        if (time >= startTime && time <= endTime) {
          return step.id;
        }
      }
      return null;
    },
    [steps],
  );

  // 스텝 진행률 계산
  const getStepProgress = useCallback(
    (stepId: string): number => {
      const startTime = stepStartTimesRef.current.get(stepId) || 0;
      const duration = stepDurationsRef.current.get(stepId) || 0;
      const currentTime = state.currentTime;

      if (currentTime < startTime) return 0;
      if (currentTime > startTime + duration) return 1;

      const stepProgress = (currentTime - startTime) / duration;
      return Math.max(0, Math.min(1, stepProgress));
    },
    [state.currentTime],
  );

  // 스텝 시간 계산
  const getStepTime = useCallback(
    (stepId: string): number => {
      const startTime = stepStartTimesRef.current.get(stepId) || 0;
      const duration = stepDurationsRef.current.get(stepId) || 0;
      const currentTime = state.currentTime;

      if (currentTime < startTime) return 0;
      if (currentTime > startTime + duration) return duration;

      return currentTime - startTime;
    },
    [state.currentTime],
  );

  const getStepProgressAtTime = useCallback(
    (stepId: string, time: number): number => {
      const startTime = stepStartTimesRef.current.get(stepId) || 0;
      const duration = stepDurationsRef.current.get(stepId) || 0;

      if (time < startTime) return 0;
      if (duration <= 0) return 1;
      if (time > startTime + duration) return 1;

      const stepProgress = (time - startTime) / duration;
      return Math.max(0, Math.min(1, stepProgress));
    },
    [],
  );

  const processStepCallbacks = useCallback(
    (time: number, frame?: number) => {
      // Explicit seeks process steps without owning an animation frame.
      const frameInvalidated = () =>
        frame !== undefined && motionRef.current !== frame;

      for (const step of steps) {
        if (frameInvalidated()) return;

        const startTime = stepStartTimesRef.current.get(step.id) || 0;
        const duration = stepDurationsRef.current.get(step.id) || 0;
        const endTime = startTime + duration;
        const hasStarted = time >= startTime;
        const isActive = hasStarted && time <= endTime;
        const hasCompleted = time >= endTime;

        if (hasStarted) {
          const delivery = stepStartCallbacksRef.current;
          if (!delivery.has(step.id)) {
            delivery.set(step.id, "first");
            onStepStart?.(step.id);
            if (frameInvalidated()) return;
          }
          if (delivery.get(step.id) === "first") {
            delivery.set(step.id, "done");
            step.onStart?.();
            if (frameInvalidated()) return;
          }
        }

        if (isActive) {
          const stepProgress = getStepProgressAtTime(step.id, time);
          const easedProgress = getEasing(stepProgress, step.ease);
          step.onUpdate?.(easedProgress);
          if (frameInvalidated()) return;
        }

        if (hasCompleted) {
          const delivery = stepCompleteCallbacksRef.current;
          if (!delivery.has(step.id)) {
            delivery.set(step.id, "first");
            step.onComplete?.();
            if (frameInvalidated()) return;
          }
          if (delivery.get(step.id) === "first") {
            delivery.set(step.id, "done");
            onStepComplete?.(step.id);
          }
        }
      }
    },
    [getEasing, getStepProgressAtTime, onStepComplete, onStepStart, steps],
  );

  const resetStepCallbacks = useCallback(() => {
    stepStartCallbacksRef.current.clear();
    stepCompleteCallbacksRef.current.clear();
  }, []);

  const scheduleFrame = useCallback(
    (update: (elapsed: number, frame: number) => void) => {
      const frame = requestAnimationFrame(() => {
        if (motionRef.current === frame) {
          update(
            ((performance.now() - startTimeRef.current) * currentSpeed) / 1000,
            frame,
          );
        }
      });
      motionRef.current = frame;
    },
    [currentSpeed],
  );

  const startCycle = useCallback(
    (
      update: (elapsed: number, frame: number) => void,
      elapsed: number,
      announce: boolean,
    ) => {
      const repeatCount = loopCountRef.current;
      startTimeRef.current =
        performance.now() - (elapsed * 1000) / currentSpeed;
      setState((prev) => ({
        ...prev,
        isPlaying: true,
        isPaused: false,
        loopCount: repeatCount,
        error: null,
      }));

      if (announce) onStart?.();
      if (playbackRef.current === "playing" && motionRef.current === null) {
        scheduleFrame(update);
      }
    },
    [currentSpeed, onStart, scheduleFrame],
  );

  const cancelFrame = useCallback(() => {
    const frame = motionRef.current;
    motionRef.current = null;
    if (frame !== null) cancelAnimationFrame(frame);
  }, []);

  const cancelLoopTimer = useCallback(() => {
    const wait = loopWaitRef.current;
    if (wait && wait.timer !== null) {
      clearTimeout(wait.timer);
      wait.timer = null;
    }
  }, []);

  const rewindPass = useCallback(() => {
    currentTimeRef.current = 0;
    resetStepCallbacks();
    setState((prev) => ({
      ...prev,
      currentTime: 0,
      progress: 0,
      currentStep: null,
    }));
  }, [resetStepCallbacks]);

  const scheduleRepeat = useCallback(
    (wait: LoopWait, update: (elapsed: number, frame: number) => void) => {
      wait.deadline = performance.now() + wait.remainingMs;
      const timer = setTimeout(() => {
        if (loopWaitRef.current !== wait || wait.timer !== timer) return;
        loopWaitRef.current = null;
        rewindPass();
        startCycle(update, 0, true);
      }, wait.remainingMs);
      wait.timer = timer;
    },
    [rewindPass, startCycle],
  );

  // 모션 업데이트
  const updateMotion = useCallback(
    (currentTime: number, frame: number) => {
      const total = getTotalDuration();
      const adjustedTime = isReversed ? total - currentTime : currentTime;
      const progress = Math.min(adjustedTime / total, 1);

      const currentStep = getCurrentStep(adjustedTime);
      currentTimeRef.current = adjustedTime;

      setState((prev) => ({
        ...prev,
        currentTime: adjustedTime,
        progress,
        currentStep,
      }));

      onProgress?.(progress);
      if (motionRef.current !== frame) return;

      processStepCallbacks(adjustedTime, frame);
      if (motionRef.current !== frame) return;

      // 모션 완료 체크
      if (progress >= 1) {
        if (loop && (loopCount === -1 || loopCountRef.current < loopCount)) {
          const nextLoop = ++loopCountRef.current;
          const wait: LoopWait = {
            remainingMs: loopDelay,
            deadline: 0,
            timer: null,
          };
          motionRef.current = null;
          loopWaitRef.current = wait;
          setState((prev) => ({ ...prev, loopCount: nextLoop }));
          scheduleRepeat(wait, updateMotion);
          onLoop?.(nextLoop);
        } else {
          // 완료
          motionRef.current = null;
          playbackRef.current = "completed";
          currentTimeRef.current = isReversed ? 0 : total;
          setState((prev) => ({
            ...prev,
            isPlaying: false,
            currentTime: isReversed ? 0 : total,
            progress: 1,
          }));
          onComplete?.();
        }
      } else {
        // 계속 재생
        scheduleFrame(updateMotion);
      }
    },
    [
      getTotalDuration,
      isReversed,
      getCurrentStep,
      onProgress,
      processStepCallbacks,
      loop,
      loopCount,
      loopDelay,
      scheduleRepeat,
      onLoop,
      onComplete,
      scheduleFrame,
    ],
  );

  // 재생
  const play = useCallback(() => {
    const playback = playbackRef.current;
    if (playback === "playing") return;

    const resuming = playback === "paused";
    if (playback === "completed") rewindPass();
    playbackRef.current = "playing";
    const wait = loopWaitRef.current;
    if (wait) {
      setState((prev) => ({ ...prev, isPaused: false }));
      scheduleRepeat(wait, updateMotion);
      return;
    }

    if (!resuming) loopCountRef.current = 0;
    const position = currentTimeRef.current;
    const elapsed =
      resuming && isReversed ? getTotalDuration() - position : position;
    startCycle(updateMotion, elapsed, !resuming);
  }, [
    getTotalDuration,
    isReversed,
    rewindPass,
    scheduleRepeat,
    startCycle,
    updateMotion,
  ]);

  // 일시정지
  const pause = useCallback(() => {
    if (playbackRef.current !== "playing") return;
    playbackRef.current = "paused";

    const wait = loopWaitRef.current;
    if (wait) {
      wait.remainingMs = Math.max(0, wait.deadline - performance.now());
      cancelLoopTimer();
    }
    cancelFrame();
    setState((prev) => ({ ...prev, isPaused: true }));
  }, [cancelFrame, cancelLoopTimer]);

  // 정지
  const stop = useCallback(() => {
    playbackRef.current = "idle";
    currentTimeRef.current = 0;
    cancelFrame();
    cancelLoopTimer();
    loopWaitRef.current = null;
    resetStepCallbacks();

    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isPaused: false,
      currentTime: 0,
      progress: 0,
      currentStep: null,
    }));
  }, [cancelFrame, cancelLoopTimer, resetStepCallbacks]);

  // 리셋
  const reset = useCallback(() => {
    stop();
    loopCountRef.current = 0;
    setState((prev) => ({ ...prev, loopCount: 0 }));
  }, [stop]);

  // 시크
  const seek = useCallback(
    (time: number) => {
      const total = getTotalDuration();
      const clampedTime = Math.max(0, Math.min(time, total));
      currentTimeRef.current = clampedTime;
      if (playbackRef.current === "completed") playbackRef.current = "idle";

      setState((prev) => ({
        ...prev,
        currentTime: clampedTime,
        progress: clampedTime / total,
        currentStep: getCurrentStep(clampedTime),
      }));

      processStepCallbacks(clampedTime);
    },
    [getTotalDuration, getCurrentStep, processStepCallbacks],
  );

  // 속도 설정
  const setSpeed = useCallback((speed: number) => {
    setCurrentSpeed(Math.max(0.1, speed));
  }, []);

  // 역방향 토글
  const reverseDirection = useCallback(() => {
    setIsReversed((prev) => !prev);
  }, []);

  // 스텝 추가
  const addStep = useCallback((step: MotionStep) => {
    setSteps((prev) => [...prev, step]);
  }, []);

  // 스텝 제거
  const removeStep = useCallback((stepId: string) => {
    setSteps((prev) => prev.filter((step) => step.id !== stepId));
  }, []);

  // 스텝 업데이트
  const updateStep = useCallback(
    (stepId: string, updates: Partial<MotionStep>) => {
      setSteps((prev) =>
        prev.map((step) =>
          step.id === stepId ? { ...step, ...updates } : step,
        ),
      );
    },
    [],
  );

  // 스텝 순서 변경
  const reorderSteps = useCallback((stepIds: string[]) => {
    setSteps((prev) => {
      const stepMap = new Map(prev.map((step) => [step.id, step]));
      return stepIds
        .map((id) => stepMap.get(id))
        .filter(Boolean) as MotionStep[];
    });
  }, []);

  // 스텝 시간 재계산
  useEffect(() => {
    calculateStepTimes();
    resetStepCallbacks();
  }, [calculateStepTimes, resetStepCallbacks]);

  // Auto-start follows the enabled option and available steps, not callback changes.
  useEffect(() => {
    if (autoStart && steps.length > 0 && playbackRef.current !== "paused") {
      play();
    }
  }, [autoStart, steps.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // 클린업
  useEffect(() => {
    return () => {
      cancelFrame();
      cancelLoopTimer();
      loopWaitRef.current = null;
      playbackRef.current = "idle";
    };
  }, [cancelFrame, cancelLoopTimer]);

  return {
    // 상태
    isPlaying: state.isPlaying,
    isPaused: state.isPaused,
    currentTime: state.currentTime,
    progress: state.progress,
    currentStep: state.currentStep,
    loopCount: state.loopCount,
    error: state.error,

    // 제어
    play,
    pause,
    stop,
    reset,
    seek,
    setSpeed,
    reverse: reverseDirection,

    // 타임라인 관리
    addStep,
    removeStep,
    updateStep,
    reorderSteps,

    // 유틸리티
    getStepProgress,
    getStepTime,
    getTotalDuration,
  };
}

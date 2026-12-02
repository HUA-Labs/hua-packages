import { useState, useEffect, useRef, useCallback } from "react";

export interface KeyboardToggleConfig {
  initialState?: boolean; // 초기 상태
  keys?: string[]; // 토글할 키들 (기본값: [' '])
  keyCode?: number; // 특정 키코드
  keyCombo?: string[]; // 키 조합 (예: ['Control', 'K'])
  toggleOnKeyDown?: boolean; // 키다운 시 토글 여부
  toggleOnKeyUp?: boolean; // 키업 시 토글 여부
  toggleOnKeyPress?: boolean; // 키프레스 시 토글 여부
  autoReset?: boolean; // 자동 리셋 여부
  resetDelay?: number; // 자동 리셋 지연 시간 (ms)
  preventDefault?: boolean; // 기본 이벤트 방지 여부
  stopPropagation?: boolean; // 이벤트 전파 중단 여부
  requireFocus?: boolean; // 포커스된 요소에서만 동작 여부
  showOnMount?: boolean;
}

interface KeyboardToggleReturn {
  isActive: boolean;
  mounted: boolean;
  toggle: () => void;
  activate: () => void;
  deactivate: () => void;
  reset: () => void;
  keyboardHandlers: {
    onKeyDown?: (event: React.KeyboardEvent) => void;
    onKeyUp?: (event: React.KeyboardEvent) => void;
    onKeyPress?: (event: React.KeyboardEvent) => void;
  };
  ref: React.RefObject<HTMLElement | null>;
}

// Track physical keys, but detect completion and release of the logical chord.
function updateKeyCombo(
  event: React.KeyboardEvent | KeyboardEvent,
  combo: string[],
  pressed: Map<string, string>,
): boolean {
  const isComplete = () => {
    const held = new Set(pressed.values());
    return combo.every((key) => held.has(key));
  };
  const wasComplete = isComplete();
  if (event.type === "keypress")
    return wasComplete && combo.includes(event.key);

  // A modifier change can change event.key between press and release.
  const physicalKey =
    event.code && event.code !== "Unidentified"
      ? event.code
      : JSON.stringify([event.keyCode || event.key, event.location]);
  if (event.type === "keydown") {
    const heldKey = pressed.get(physicalKey);
    if (heldKey !== undefined) {
      return event.repeat && wasComplete && combo.includes(heldKey);
    }
    pressed.set(physicalKey, event.key);
  } else {
    pressed.delete(physicalKey);
  }
  return wasComplete !== isComplete();
}

export function useKeyboardToggle(
  options: KeyboardToggleConfig = {},
): KeyboardToggleReturn {
  const {
    initialState = false,
    keys = [" "],
    keyCode,
    keyCombo,
    toggleOnKeyDown = true,
    toggleOnKeyUp = false,
    toggleOnKeyPress = false,
    autoReset = false,
    resetDelay = 3000,
    preventDefault = false,
    stopPropagation = false,
    requireFocus = false,
    showOnMount = false,
  } = options;

  const [isActive, setIsActive] = useState(showOnMount ? initialState : false);
  const [mounted, setMounted] = useState(false);
  const resetTimeoutRef = useRef<number | null>(null);
  const elementRef = useRef<HTMLElement>(null);
  const pressedKeysRef = useRef(new Map<string, string>());

  // A React handler may see the same event before it bubbles to document.
  const locallyHandled = useRef(new WeakSet<Event>());
  const tracksCombo = Boolean(keyCombo?.length);

  // 하이드레이션 이슈 해결을 위한 mounted 상태 관리
  useEffect(() => {
    setMounted(true);
  }, []);

  // 자동 리셋 타이머 관리
  const startResetTimer = useCallback(() => {
    if (!autoReset || resetDelay <= 0) return;

    // 기존 타이머 클리어
    if (resetTimeoutRef.current !== null) {
      clearTimeout(resetTimeoutRef.current);
    }

    // 새 타이머 설정
    resetTimeoutRef.current = window.setTimeout(() => {
      setIsActive(false);
      resetTimeoutRef.current = null;
    }, resetDelay);
  }, [autoReset, resetDelay]);

  // 토글 함수
  const toggle = useCallback(() => {
    if (!mounted) return;

    setIsActive((prev) => {
      const newState = !prev;

      // 자동 리셋 타이머 시작
      if (newState && autoReset) {
        startResetTimer();
      } else if (!newState && resetTimeoutRef.current !== null) {
        // 비활성화 시 타이머 클리어
        clearTimeout(resetTimeoutRef.current);
        resetTimeoutRef.current = null;
      }

      return newState;
    });
  }, [mounted, autoReset, startResetTimer]);

  // 활성화 함수
  const activate = useCallback(() => {
    if (!mounted || isActive) return;

    setIsActive(true);
    if (autoReset) {
      startResetTimer();
    }
  }, [mounted, isActive, autoReset, startResetTimer]);

  // 비활성화 함수
  const deactivate = useCallback(() => {
    if (!mounted || !isActive) return;

    setIsActive(false);
    if (resetTimeoutRef.current !== null) {
      clearTimeout(resetTimeoutRef.current);
      resetTimeoutRef.current = null;
    }
  }, [mounted, isActive]);

  // 리셋 함수
  const reset = useCallback(() => {
    setIsActive(initialState);
    if (resetTimeoutRef.current !== null) {
      clearTimeout(resetTimeoutRef.current);
      resetTimeoutRef.current = null;
    }
  }, [initialState]);

  // 포커스 체크 함수
  const isFocused = useCallback(() => {
    if (!requireFocus) return true;
    return document.activeElement === elementRef.current;
  }, [requireFocus]);

  const handleKeyEvent = useCallback(
    (event: React.KeyboardEvent | KeyboardEvent) => {
      if ("nativeEvent" in event) {
        locallyHandled.current.add(event.nativeEvent);
      } else if (locallyHandled.current.delete(event)) {
        return;
      }

      if (!isFocused()) return;
      const down = event.type === "keydown";
      const up = event.type === "keyup";
      const chordMatched =
        keyCombo?.length &&
        updateKeyCombo(event, keyCombo, pressedKeysRef.current);
      const enabled = down
        ? toggleOnKeyDown
        : up
          ? toggleOnKeyUp
          : toggleOnKeyPress;
      const matches =
        enabled &&
        (chordMatched ||
          keys.includes(event.key) ||
          (keyCode !== undefined && event.keyCode === keyCode));
      if (!matches) return;

      if (preventDefault) event.preventDefault();
      if (stopPropagation) event.stopPropagation();
      toggle();
    },
    [
      isFocused,
      keyCombo,
      keys,
      keyCode,
      toggleOnKeyDown,
      toggleOnKeyUp,
      toggleOnKeyPress,
      preventDefault,
      stopPropagation,
      toggle,
    ],
  );

  useEffect(() => {
    if (requireFocus || !mounted) return;
    document.addEventListener("keydown", handleKeyEvent);
    document.addEventListener("keyup", handleKeyEvent);
    if (toggleOnKeyPress) document.addEventListener("keypress", handleKeyEvent);
    return () => {
      if (toggleOnKeyPress)
        document.removeEventListener("keypress", handleKeyEvent);
      document.removeEventListener("keydown", handleKeyEvent);
      document.removeEventListener("keyup", handleKeyEvent);
    };
  }, [requireFocus, mounted, handleKeyEvent, toggleOnKeyPress]);

  // Releases may go to another element or window when focus moves mid-chord.
  useEffect(() => {
    const pressed = pressedKeysRef.current;
    const clear = () => pressed.clear();
    const onFocusOut = (event: FocusEvent) => {
      if (event.target === elementRef.current) clear();
    };
    if (!tracksCombo) return;
    window.addEventListener("blur", clear);
    if (requireFocus) document.addEventListener("focusout", onFocusOut, true);
    return () => {
      clear();
      window.removeEventListener("blur", clear);
      if (requireFocus)
        document.removeEventListener("focusout", onFocusOut, true);
    };
  }, [tracksCombo, requireFocus]);

  // 클린업
  useEffect(() => {
    return () => {
      if (resetTimeoutRef.current !== null) {
        clearTimeout(resetTimeoutRef.current);
      }
    };
  }, []);

  // 키보드 핸들러 객체 생성
  const keyboardHandlers = {
    ...((toggleOnKeyDown || tracksCombo) && { onKeyDown: handleKeyEvent }),
    ...((toggleOnKeyUp || tracksCombo) && { onKeyUp: handleKeyEvent }),
    ...(toggleOnKeyPress && { onKeyPress: handleKeyEvent }),
  };

  return {
    isActive,
    mounted,
    toggle,
    activate,
    deactivate,
    reset,
    keyboardHandlers,
    ref: elementRef,
  };
}

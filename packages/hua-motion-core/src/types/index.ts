// ========================================
// HUA Motion Core - 타입 정의 (원본과 동일)
// ========================================

// 공통 타입들 import
import { BaseMotionOptions, BaseMotionReturn } from "./common";
export * from "./common";

// ========================================
// 1단계: useSimplePageMotion (프리셋 기반)
// ========================================

export type PageType = "home" | "dashboard" | "product" | "blog";

// ========================================
// 2단계: usePageMotions (페이지 레벨)
// ========================================

import type {
  MotionType,
  EntranceType,
  PageMotionElement,
} from "./page-motion";
export type {
  MotionType,
  EntranceType,
  PageMotionElement,
  MotionState,
} from "./page-motion";

export interface PageMotionsConfig {
  [elementId: string]: PageMotionElement;
}

export interface PageMotionRef<T extends HTMLElement = HTMLElement> {
  ref: React.RefObject<T | null>;
  style: React.CSSProperties;
  isVisible: boolean;
  isHovered: boolean;
  isClicked: boolean;
}

// ========================================
// 3단계: useSmartMotion (개별 요소)
// ========================================

export interface SmartMotionOptions<
  T extends HTMLElement = HTMLElement,
> extends BaseMotionOptions {
  type?: MotionType;
  entrance?: EntranceType;
  hover?: boolean;
  click?: boolean;
}

export interface SmartMotionReturn<
  T extends HTMLElement = HTMLElement,
> extends BaseMotionReturn<T> {
  isHovered: boolean;
  isClicked: boolean;
}

// ========================================
// 공통 프리셋 시스템
// ========================================

export interface MotionPreset {
  entrance: EntranceType;
  delay: number;
  duration: number;
  hover: boolean;
  click: boolean;
}

export interface PresetConfig {
  [key: string]: MotionPreset;
}

// ========================================
// 고급 모션 타입
// ========================================

export interface SpringConfig {
  mass?: number;
  stiffness?: number;
  damping?: number;
  restDelta?: number;
  restSpeed?: number;
}

export interface GestureConfig {
  hover?: boolean;
  drag?: boolean;
  pinch?: boolean;
  swipe?: boolean;
  tilt?: boolean;
}

/**
 * Deprecated sequence-orchestration options preserved for 2.x compatibility.
 *
 * This was exported by the published 2.4.1 payload. It is not the same type as
 * `UseOrchestrationConfig`; new code should use `useOrchestration` instead.
 *
 * @deprecated use `UseOrchestrationConfig` / `useOrchestration` for new code.
 * This compatibility type should only be removed in a future major release.
 */
export interface SequenceOrchestrationConfig {
  sequence?: "sequential" | "parallel" | "stagger";
  staggerDelay?: number;
  staggerDuration?: number;
}

/**
 * Deprecated root alias preserved for 2.x compatibility.
 *
 * Published 2.4.1 exposed `OrchestrationConfig` from the package root for the
 * legacy sequence-orchestration shape. New timeline code should use
 * `UseOrchestrationConfig` from `useOrchestration` instead.
 *
 * @deprecated use `UseOrchestrationConfig` / `useOrchestration` for new code.
 * This compatibility alias should only be removed in a future major release.
 */
export type OrchestrationConfig = SequenceOrchestrationConfig;

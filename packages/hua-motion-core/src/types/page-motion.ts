export type MotionType =
  | "hero"
  | "title"
  | "button"
  | "card"
  | "text"
  | "image";
export type EntranceType =
  | "fadeIn"
  | "slideUp"
  | "slideLeft"
  | "slideRight"
  | "scaleIn"
  | "bounceIn";

export interface PageMotionElement {
  type: MotionType;
  entrance?: EntranceType;
  hover?: boolean;
  click?: boolean;
  delay?: number;
  duration?: number;
  threshold?: number;
}

export interface MotionState {
  // 상태 관리 분리 (먼팀장님 제안)
  internalVisibility: boolean; // 내부 로직 (초기화, 리셋 등)
  triggeredVisibility: boolean; // 외부 트리거 (Intersection Observer)
  finalVisibility: boolean; // 최종 계산된 상태

  // 모션 값
  opacity: number;
  translateY: number;
  translateX: number;
  scale: number;
  rotation: number;

  // 인터랙션 상태
  isHovered: boolean;
  isClicked: boolean;
  isAnimating: boolean;
}

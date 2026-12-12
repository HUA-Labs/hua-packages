import { useRef, useState, useEffect, useMemo, type CSSProperties, type RefObject } from 'react'
import type { ScrollRevealMotionType } from '../types'
import { useMotionProfile } from '../profiles/MotionProfileContext'
import { observeElement } from '../utils/sharedIntersectionObserver'
import { useReducedMotionPreference } from './useReducedMotion'

export interface UseStaggerOptions {
  /** 자식 아이템 개수 */
  count: number
  /** 아이템 간 딜레이 (ms) @default 100 */
  staggerDelay?: number
  /** 전체 시작 딜레이 (ms) @default 0 */
  baseDelay?: number
  /** 애니메이션 지속시간 (ms) @default 700 */
  duration?: number
  /** 모션 타입 @default 'fadeIn' */
  motionType?: ScrollRevealMotionType
  /** IntersectionObserver 임계값 @default 0.1 */
  threshold?: number
  /** 이징 함수 @default 'ease-out' */
  easing?: string
}

export interface UseStaggerReturn {
  /** 부모 컨테이너 ref — IntersectionObserver 연결 */
  containerRef: RefObject<HTMLDivElement | null>
  /** 자식 아이템별 style 배열 */
  styles: CSSProperties[]
  /** 전체 visible 여부 */
  isVisible: boolean
}

function getInitialTransform(motionType: ScrollRevealMotionType, slideDistance: number, scaleFrom: number): string {
  switch (motionType) {
    case 'slideUp':
      return `translateY(${slideDistance}px)`
    case 'slideLeft':
      return `translateX(-${slideDistance}px)`
    case 'slideRight':
      return `translateX(${slideDistance}px)`
    case 'scaleIn':
      return `scale(${scaleFrom})`
    case 'bounceIn':
      return 'scale(0.75)'
    case 'fadeIn':
    default:
      return 'none'
  }
}

/**
 * useStagger — 리스트 아이템에 순차 딜레이를 적용하는 훅
 *
 * 단일 IntersectionObserver로 컨테이너를 관찰하고,
 * 자식 아이템별로 CSS transition-delay를 자동 계산합니다.
 *
 * @example
 * const stagger = useStagger({ count: items.length, staggerDelay: 100 });
 * <div ref={stagger.containerRef}>
 *   {items.map((item, i) => (
 *     <div style={stagger.styles[i]} key={i}>{item}</div>
 *   ))}
 * </div>
 */
export function useStagger(options: UseStaggerOptions): UseStaggerReturn {
  const reducedMotion = useReducedMotionPreference()
  const containerRef = useRef<HTMLDivElement>(null)
  const result = useStaggerWithPreference(options, reducedMotion, containerRef)
  return { ...result, containerRef }
}

/** @internal Reuses the stagger observer with the host's preference snapshot. */
export function useStaggerWithPreference(
  options: UseStaggerOptions,
  reducedMotion: boolean | undefined,
  containerRef: RefObject<HTMLDivElement | null> | null,
  host?: HTMLDivElement | null,
): Pick<UseStaggerReturn, 'styles' | 'isVisible'> {
  const profile = useMotionProfile()
  const {
    count,
    staggerDelay = profile.stagger.perItem,
    baseDelay = profile.stagger.baseDelay,
    duration = profile.base.duration,
    motionType = 'fadeIn',
    threshold = profile.base.threshold,
    easing = profile.base.easing,
  } = options

  const [hasRevealed, setHasRevealed] = useState(false)
  const isVisible = reducedMotion === true || hasRevealed

  useEffect(() => {
    if (hasRevealed || reducedMotion === undefined) return
    if (reducedMotion) {
      // Keep the content readable if motion is enabled again later.
      setHasRevealed(true)
      return
    }
    const element = host ?? containerRef?.current
    if (!element) return
    return observeElement(
      element,
      (entry) => { if (entry.isIntersecting) setHasRevealed(true) },
      { threshold },
      true // once — 첫 intersection 후 자동 정리
    )
  }, [containerRef, hasRevealed, host, reducedMotion, threshold])

  const slideDistance = profile.entrance.slide.distance
  const scaleFrom = profile.entrance.scale.from
  const initialTransform = useMemo(() => getInitialTransform(motionType, slideDistance, scaleFrom), [motionType, slideDistance, scaleFrom])

  const styles = useMemo<CSSProperties[]>(() => {
    return Array.from({ length: count }, (_, i) => {
      if (reducedMotion) {
        return { opacity: 1, transform: 'none', transition: 'none' }
      }

      const itemDelay = baseDelay + i * staggerDelay

      if (!isVisible) {
        return {
          opacity: 0,
          transform: initialTransform,
          transition: `opacity ${duration}ms ${easing} ${itemDelay}ms, transform ${duration}ms ${easing} ${itemDelay}ms`,
        }
      }

      return {
        opacity: 1,
        transform: 'none',
        transition: `opacity ${duration}ms ${easing} ${itemDelay}ms, transform ${duration}ms ${easing} ${itemDelay}ms`,
      }
    })
  }, [count, isVisible, reducedMotion, staggerDelay, baseDelay, duration, easing, initialTransform])

  return {
    styles,
    isVisible,
  }
}

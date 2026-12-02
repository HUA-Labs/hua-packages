import {
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  useState,
  useMemo,
} from 'react'
import { PulseOptions, BaseMotionReturn, MotionElement } from '../types'
import { getEasing } from '../utils/easing'

type PulsePending =
  | { kind: 'frame' | 'delay'; id: number }
  | { kind: 'restore'; id: number; restore: () => void }

export function usePulse<T extends MotionElement = HTMLDivElement>(
  options: PulseOptions = {}
): BaseMotionReturn<T> {
  const {
    duration = 3000,
    intensity = 1,
    repeatCount = Infinity,
    repeatDelay = 0,
    autoStart = false
  } = options

  const ref = useRef<T>(null)
  const [isAnimating, setIsAnimating] = useState(false)
  const [isVisible, setIsVisible] = useState(true)
  const [progress, setProgress] = useState(0)
  const pendingRef = useRef<PulsePending | null>(null)

  const cancelPending = useCallback(() => {
    const pending = pendingRef.current
    if (!pending) return

    pendingRef.current = null
    if (pending.kind === 'delay') {
      window.clearTimeout(pending.id)
      return
    }

    cancelAnimationFrame(pending.id)
    if (pending.kind === 'restore') pending.restore()
  }, [])

  // 이징 함수 메모이제이션 (애니메이션 루프 내 반복 호출 방지)
  const easingFn = useMemo(() => getEasing('easeInOut'), [])

  // 모션 시작
  const start = useCallback(() => {
    if (!ref.current) return

    cancelPending()
    const element = ref.current
    let currentRepeat = 0

    setIsAnimating(true)

    const scheduleFrame = (callback: FrameRequestCallback) => {
      pendingRef.current = {
        kind: 'frame',
        id: requestAnimationFrame(callback),
      }
    }

    const animate = (startTime: number) => {
      const updateMotion = (currentTime: number) => {
        const elapsed = currentTime - startTime
        const rawProgress = Math.min(elapsed / duration, 1)
        const easedProgress = easingFn(rawProgress)

        // Yoyo 효과 (repeatDelay > 0이면 대기 후 역방향)
        const finalProgress = currentRepeat % 2 === 1 ? 1 - easedProgress : easedProgress

        // 펄스 효과 (투명도 변화)
        const opacity = 0.3 + (0.7 * finalProgress * intensity)
        element.style.opacity = opacity.toString()
        setProgress(rawProgress)

        if (rawProgress < 1) {
          scheduleFrame(updateMotion)
        } else {
          currentRepeat++
          if (repeatCount === Infinity || currentRepeat < repeatCount * 2) {
            // repeatDelay 적용
            if (repeatDelay > 0) {
              const id = window.setTimeout(() => {
                scheduleFrame(() => animate(performance.now()))
              }, repeatDelay)
              pendingRef.current = { kind: 'delay', id }
            } else {
              scheduleFrame(() => animate(performance.now()))
            }
          } else {
            pendingRef.current = null
            setIsAnimating(false)
          }
        }
      }

      scheduleFrame(updateMotion)
    }

    animate(performance.now())
  }, [duration, intensity, repeatCount, repeatDelay, easingFn, cancelPending])

  // 모션 정지
  const stop = useCallback(() => {
    cancelPending()
    setIsAnimating(false)
  }, [cancelPending])

  // 모션 리셋
  const reset = useCallback(() => {
    cancelPending()

    setIsAnimating(false)
    setProgress(0)

    if (ref.current) {
      const { style } = ref.current
      const transition = style.getPropertyValue('transition')
      const priority = style.getPropertyPriority('transition')
      style.setProperty('transition', 'none')
      style.opacity = '1'

      const restore = () => {
        // A caller or React may have assigned the next transition already.
        if (
          style.transition === 'none' &&
          !style.getPropertyPriority('transition')
        ) {
          style.setProperty('transition', transition, priority)
        }
      }
      const id = requestAnimationFrame(() => {
        pendingRef.current = null
        restore()
      })
      pendingRef.current = { kind: 'restore', id, restore }
    }
  }, [cancelPending])

  // 자동 시작
  useEffect(() => {
    if (autoStart) {
      start()
    }
  }, [autoStart, start])

  useLayoutEffect(() => {
    return () => {
      // Layout can disappear while Suspense keeps the pulse run mounted.
      if (pendingRef.current?.kind === 'restore') cancelPending()
    }
  }, [cancelPending])

  useEffect(() => cancelPending, [cancelPending])

  // 스타일 계산
  const style = useMemo(() => ({
    opacity: isAnimating ? 0.3 + (0.7 * progress * intensity) : 1,
    transition: isAnimating ? 'none' : 'opacity 0.3s ease-in-out'
  }), [isAnimating, progress, intensity])

  return {
    ref,
    isVisible,
    isAnimating,
    style,
    progress,
    start,
    stop,
    reset
  }
}

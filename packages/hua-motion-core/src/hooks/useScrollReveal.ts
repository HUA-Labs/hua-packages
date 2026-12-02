import {
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  useState,
  useMemo,
  type RefObject,
} from 'react'
import { ScrollRevealOptions, BaseMotionReturn, MotionElement } from '../types'
import { useMotionProfile } from '../profiles/MotionProfileContext'
import { observeElement } from '../utils/sharedIntersectionObserver'

export function useScrollReveal<T extends MotionElement = HTMLDivElement>(
  options: ScrollRevealOptions = {}
): BaseMotionReturn<T> {
  const profile = useMotionProfile()
  const {
    threshold = profile.base.threshold,
    rootMargin = '0px',
    triggerOnce = profile.base.triggerOnce,
    delay = 0,
    duration = profile.base.duration,
    easing = profile.base.easing,
    motionType = 'fadeIn',
    onComplete,
    onStart,
    onStop,
    onReset
  } = options

  const [host, setHost] = useState<{ node: T } | null>(null)
  const [ref] = useState<RefObject<T | null>>(() => {
    let node: T | null = null
    return {
      get current() {
        return node
      },
      set current(next) {
        if (node === next) return
        node = next
        // Ref assignment can come from a child commit without a parent render.
        setHost(next ? { node: next } : null)
      },
    }
  })
  const [isVisible, setIsVisible] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)
  const hasTriggered = useRef(false)
  const [observationVersion, setObservationVersion] = useState(0)
  const [progress, setProgress] = useState(0)
  const optionsRef = useRef({ triggerOnce, delay, onStart, onComplete })

  useLayoutEffect(() => {
    optionsRef.current = { triggerOnce, delay, onStart, onComplete }
  }, [triggerOnce, delay, onStart, onComplete])

  useEffect(() => {
    if (!host || ref.current !== host.node) return

    const pending = new Set<ReturnType<typeof setTimeout>>()
    const unsubscribe = observeElement(
      host.node,
      (entry) => {
        if (ref.current !== host.node || !entry.isIntersecting) return

        const { triggerOnce, delay, onStart, onComplete } = optionsRef.current
        if (triggerOnce && (hasTriggered.current || pending.size > 0)) return

        setIsAnimating(true)
        const timeout = setTimeout(() => {
          pending.delete(timeout)
          if (ref.current !== host.node) return

          hasTriggered.current = true
          setIsVisible(true)
          setProgress(1)
          setIsAnimating(false)
          onComplete?.()
        }, delay)
        pending.add(timeout)
        onStart?.()
      },
      { threshold, rootMargin },
    )

    return () => {
      unsubscribe()
      if (pending.size > 0) {
        pending.forEach((timeout) => clearTimeout(timeout))
        setIsAnimating(false)
      }
    }
  }, [host, ref, threshold, rootMargin, observationVersion])

  // 프로필에서 거리/스케일 값 가져오기
  const slideDistance = profile.entrance.slide.distance
  const scaleFrom = profile.entrance.scale.from

  // 모션 스타일 생성 - duration/easing을 옵션에서 사용
  const style = useMemo(() => {
    const baseTransition = `all ${duration}ms ${easing}`

    if (!isVisible) {
      switch (motionType) {
        case 'fadeIn':
          return {
            opacity: 0,
            transition: baseTransition
          }
        case 'slideUp':
          return {
            opacity: 0,
            transform: `translateY(${slideDistance}px)`,
            transition: baseTransition
          }
        case 'slideLeft':
          return {
            opacity: 0,
            transform: `translateX(-${slideDistance}px)`,
            transition: baseTransition
          }
        case 'slideRight':
          return {
            opacity: 0,
            transform: `translateX(${slideDistance}px)`,
            transition: baseTransition
          }
        case 'scaleIn':
          return {
            opacity: 0,
            transform: `scale(${scaleFrom})`,
            transition: baseTransition
          }
        case 'bounceIn':
          return {
            opacity: 0,
            transform: 'scale(0.75)',
            transition: baseTransition
          }
        default:
          return {
            opacity: 0,
            transition: baseTransition
          }
      }
    }

    // 보이는 상태일 때
    return {
      opacity: 1,
      transform: 'none',
      transition: baseTransition
    }
  }, [isVisible, motionType, duration, easing, slideDistance, scaleFrom])

  const start = useCallback(() => {
    setIsAnimating(true)
    onStart?.()
    setTimeout(() => {
      setIsVisible(true)
      setProgress(1)
      setIsAnimating(false)
      onComplete?.()
    }, delay)
  }, [delay, onStart, onComplete])

  const reset = useCallback(() => {
    setIsVisible(false)
    setIsAnimating(false)
    setProgress(0)
    if (hasTriggered.current) {
      hasTriggered.current = false
      // Ask for a fresh initial intersection even if the host hasn't moved.
      setObservationVersion((version) => version + 1)
    }
    onReset?.()
  }, [onReset])

  const stop = useCallback(() => {
    setIsAnimating(false)
    onStop?.()
  }, [onStop])

  return {
    ref,
    isVisible,
    isAnimating,
    progress,
    style,
    start,
    reset,
    stop
  }
}

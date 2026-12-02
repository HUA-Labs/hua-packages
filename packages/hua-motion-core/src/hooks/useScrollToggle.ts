import { useRef, useState, useEffect, useCallback } from 'react'
import { BaseMotionOptions, BaseMotionReturn, MotionElement } from '../types'
import { subscribeScroll } from '../utils/sharedScroll'

export interface ScrollToggleOptions extends BaseMotionOptions {
  showScale?: number
  showOpacity?: number
  showRotate?: number
  showTranslateY?: number
  showTranslateX?: number
  hideScale?: number
  hideOpacity?: number
  hideRotate?: number
  hideTranslateY?: number
  hideTranslateX?: number
  scrollThreshold?: number
  scrollDirection?: 'up' | 'down' | 'both'
}

export function useScrollToggle<T extends MotionElement = HTMLDivElement>(
  options: ScrollToggleOptions = {}
): BaseMotionReturn<T> {
  const {
    duration = 300,
    easing = 'ease-out',
    showScale = 1,
    showOpacity = 1,
    showRotate = 0,
    showTranslateY = 0,
    showTranslateX = 0,
    hideScale = 0.8,
    hideOpacity = 0,
    hideRotate = 0,
    hideTranslateY = 20,
    hideTranslateX = 0,
    scrollThreshold = 0.1,
    scrollDirection = 'both',
    onComplete, onStart, onStop, onReset
  } = options

  const ref = useRef<T>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)
  const [progress, setProgress] = useState(0)

  // refs for values read inside the stable handleScroll — avoids re-registration on every scroll
  const isVisibleRef = useRef(false)
  const lastScrollYRef = useRef(0)

  // Activity disconnects effects while retaining state, so keep the deadline
  // separately from the timer registered for the current connection.
  const pendingCompletion = useRef<{ deadline: number; finish: () => void } | null>(null)
  const completionTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelCompletion = useCallback(() => {
    if (completionTimer.current !== null) {
      clearTimeout(completionTimer.current)
      completionTimer.current = null
    }
  }, [])

  const scheduleCompletion = useCallback(() => {
    cancelCompletion()
    const pending = pendingCompletion.current
    if (pending) {
      const remaining = Math.max(0, Math.ceil(pending.deadline - performance.now()))
      completionTimer.current = setTimeout(pending.finish, remaining)
    }
  }, [cancelCompletion])

  useEffect(() => {
    scheduleCompletion()
    return cancelCompletion
  }, [scheduleCompletion, cancelCompletion])

  const transitionTo = useCallback((visible: boolean) => {
    if (isVisibleRef.current === visible) return
    isVisibleRef.current = visible
    setIsVisible(visible)
    setIsAnimating(true)
    setProgress(visible ? 0 : 1)

    pendingCompletion.current = {
      deadline: performance.now() + duration,
      finish: () => {
        pendingCompletion.current = null
        completionTimer.current = null
        setIsAnimating(false)
        setProgress(visible ? 1 : 0)
        if (visible) onComplete?.()
      },
    }
    scheduleCompletion()
    if (visible) onStart?.()
  }, [scheduleCompletion, duration, onStart, onComplete])

  // stable callback — depends only on option values (not on isVisible / lastScrollY state)
  const handleScroll = useCallback(() => {
    if (!ref.current) return

    const currentScrollY = window.scrollY
    const rect = ref.current.getBoundingClientRect()
    const threshold = window.innerHeight * scrollThreshold

    const isScrollingDown = currentScrollY > lastScrollYRef.current
    const isScrollingUp = currentScrollY < lastScrollYRef.current

    if (scrollDirection !== 'both' && !isScrollingUp && !isScrollingDown && rect.top <= threshold) return

    let shouldToggle = false

    if (scrollDirection === 'both') {
      shouldToggle = rect.top <= threshold
    } else if (scrollDirection === 'down' && isScrollingDown) {
      shouldToggle = rect.top <= threshold
    } else if (scrollDirection === 'up' && isScrollingUp) {
      shouldToggle = rect.top <= threshold
    }

    transitionTo(shouldToggle)
    lastScrollYRef.current = currentScrollY
  }, [scrollDirection, scrollThreshold, transitionTo])

  const scrollHandler = useRef(handleScroll)
  useEffect(() => {
    scrollHandler.current = handleScroll
  }, [handleScroll])

  useEffect(() => {
    const measure = () => scrollHandler.current()
    measure()
    return subscribeScroll(measure)
  }, [scrollDirection, scrollThreshold])

  // 모션 시작 함수 (프로그래매틱 제어용)
  const start = useCallback(() => transitionTo(true), [transitionTo])

  // 모션 중단 함수
  const stop = useCallback(() => {
    setIsAnimating(false)
    onStop?.()
  }, [onStop])

  // 모션 리셋 함수
  const reset = useCallback(() => {
    pendingCompletion.current = null
    cancelCompletion()
    isVisibleRef.current = false
    setIsVisible(false)
    setIsAnimating(false)
    setProgress(0)
    onReset?.()
  }, [cancelCompletion, onReset])

  // 모션 일시정지 함수
  const pause = useCallback(() => {
    setIsAnimating(false)
  }, [])

  // 모션 재개 함수
  const resume = useCallback(() => {
    if (isVisibleRef.current) {
      setIsAnimating(true)
    }
  }, [])

  // 스타일 계산
  const style: React.CSSProperties = {
    transform: `
      scale(${isVisible ? showScale : hideScale})
      rotate(${isVisible ? showRotate : hideRotate}deg)
      translate(${isVisible ? showTranslateX : hideTranslateX}px, ${isVisible ? showTranslateY : hideTranslateY}px)
    `,
    opacity: isVisible ? showOpacity : hideOpacity,
    transition: `all ${duration}ms ${easing}`,
    willChange: 'transform, opacity'
  }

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
    resume
  }
}

import { useRef, useEffect, useState, useCallback, useMemo, type CSSProperties } from 'react'
import { SpringOptions, BaseMotionReturn, MotionElement } from '../types'
import { useMotionProfile } from '../profiles/MotionProfileContext'
import { calculateSpring } from '../utils/springPhysics'

interface SpringMotionOptions extends SpringOptions {
  /** 시작 값 */
  from: number
  /** 목표 값 */
  to: number
  /** 활성화 여부 */
  enabled?: boolean
}

export function useSpringMotion<T extends MotionElement = HTMLDivElement>(
  options: SpringMotionOptions
): BaseMotionReturn<T> & {
  value: number
  velocity: number
} {
  const profile = useMotionProfile()
  const {
    from,
    to,
    mass = profile.spring.mass,
    stiffness = profile.spring.stiffness,
    damping = profile.spring.damping,
    restDelta = profile.spring.restDelta,
    restSpeed = profile.spring.restSpeed,
    onComplete,
    enabled = true,
    autoStart = true
  } = options

  const ref = useRef<T>(null)
  const [springState, setSpringState] = useState({
    value: from,
    velocity: 0,
    isAnimating: false
  })
  const [isVisible, setIsVisible] = useState(true)
  const [progress, setProgress] = useState(0)

  const running = useRef(false)
  const simulation = useRef({ value: from, velocity: 0 })
  const motionRef = useRef<number | null>(null)
  const lastTimeRef = useRef<number>(0)

  // 스프링 설정 메모이제이션
  const springConfig = useMemo(() => ({ stiffness, damping, mass }), [stiffness, damping, mass])

  const frameStep = useRef<(time: number) => void>(() => {})
  const tick = useCallback((time: number) => frameStep.current(time), [])

  // 모션 루프
  const animate = useCallback((currentTime: number) => {
    const deltaTime = Math.min(currentTime - lastTimeRef.current, 16) / 1000 // 60fps 제한
    lastTimeRef.current = currentTime

    const { value, velocity } = calculateSpring(
      simulation.current.value,
      simulation.current.velocity,
      to,
      deltaTime,
      springConfig
    )

    // 진행률 계산
    const range = Math.abs(to - from)
    const currentProgress = range > 0 ? Math.min(Math.abs(value - from) / range, 1) : 1
    setProgress(currentProgress)

    // 정지 조건 확인
    const isAtRest = Math.abs(value - to) < restDelta && Math.abs(velocity) < restSpeed

    if (isAtRest) {
      running.current = false
      simulation.current = { value: to, velocity: 0 }
      motionRef.current = null
      setSpringState({
        value: to,
        velocity: 0,
        isAnimating: false
      })
      setProgress(1)
      onComplete?.()
      return
    }

    simulation.current = { value, velocity }
    setSpringState({
      value,
      velocity,
      isAnimating: true
    })

    motionRef.current = requestAnimationFrame(tick)
  }, [to, from, restDelta, restSpeed, onComplete, springConfig, tick])
  useEffect(() => { frameStep.current = animate }, [animate])

  // 모션 시작
  const start = useCallback(() => {
    if (!enabled || running.current) return
    running.current = true

    setSpringState(prev => ({
      ...prev,
      isAnimating: true
    }))
    lastTimeRef.current = performance.now()
    motionRef.current = requestAnimationFrame(tick)
  }, [enabled, tick])

  // 모션 정지
  const stop = useCallback(() => {
    running.current = false
    if (motionRef.current !== null) {
      cancelAnimationFrame(motionRef.current)
      motionRef.current = null
    }
    setSpringState(prev => ({
      ...prev,
      isAnimating: false
    }))
  }, [])

  // 모션 리셋
  const reset = useCallback(() => {
    stop()
    simulation.current = { value: from, velocity: 0 }
    setSpringState({
      value: from,
      velocity: 0,
      isAnimating: false
    })
    setProgress(0)
    motionRef.current = null
  }, [from, stop])

  const autoTarget = useRef<{ from: number; to: number } | null>(null)
  useEffect(() => {
    if (!enabled || !autoStart) {
      autoTarget.current = null
      if (!enabled) stop()
    } else if (autoTarget.current?.from !== from || autoTarget.current?.to !== to) {
      autoTarget.current = { from, to }
      start()
    }
  }, [enabled, autoStart, from, to, start, stop])

  // 컴포넌트 언마운트 시 정리
  useEffect(() => {
    if (running.current && motionRef.current === null) {
      lastTimeRef.current = performance.now()
      motionRef.current = requestAnimationFrame(tick)
    }
    return () => {
      if (motionRef.current !== null) {
        cancelAnimationFrame(motionRef.current)
        motionRef.current = null
      }
    }
  }, [tick])

  // 스타일 계산
  const style = useMemo(() => ({
    '--motion-progress': `${progress}`,
    '--motion-value': `${springState.value}`
  } as CSSProperties), [progress, springState.value])

  return {
    ref,
    isVisible,
    isAnimating: springState.isAnimating,
    style,
    progress,
    value: springState.value,
    velocity: springState.velocity,
    start,
    stop,
    reset
  }
}

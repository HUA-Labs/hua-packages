import { useState, useEffect, useRef, useCallback } from 'react'

type MotionState = 'idle' | 'playing' | 'paused' | 'completed' | 'error'
type MotionDirection = 'forward' | 'reverse' | 'alternate'

interface MotionStateOptions {
  initialState?: MotionState
  autoStart?: boolean
  loop?: boolean
  direction?: MotionDirection
  duration?: number
  delay?: number
  showOnMount?: boolean
}

interface MotionStateReturn {
  state: MotionState
  direction: MotionDirection
  progress: number // 0-100
  elapsed: number // 경과 시간 (ms)
  remaining: number // 남은 시간 (ms)
  mounted: boolean
  play: () => void
  pause: () => void
  stop: () => void
  reset: () => void
  reverse: () => void
  seek: (progress: number) => void
  setState: (newState: MotionState) => void
}

export function useMotionState(options: MotionStateOptions = {}): MotionStateReturn {
  const {
    initialState = 'idle',
    autoStart = false,
    loop = false,
    direction = 'forward',
    duration = 1000,
    delay = 0,
    showOnMount = false
  } = options

  const [state, renderState] = useState<MotionState>(showOnMount ? initialState : 'idle')
  const [currentDirection, renderDirection] = useState<MotionDirection>(direction)
  const [progress, renderProgress] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [mounted, setMounted] = useState(false)
  // Commands can be batched before React commits the next state.
  const stateRef = useRef(state)
  const directionRef = useRef(direction)
  const progressRef = useRef(0)
  const startTimeRef = useRef<number | null>(null)
  const pauseTimeRef = useRef<number | null>(null)

  const setProgress = useCallback((value: number) => {
    progressRef.current = value
    renderProgress(value)
  }, [])

  const setState = useCallback((next: MotionState) => {
    stateRef.current = next
    renderState(next)
  }, [])

  useEffect(() => {
    setMounted(true)
  }, [])

  // Only a committed playing state owns a frame. Replacing options replaces
  // the callback without resetting the clock or leaving a second chain alive.
  useEffect(() => {
    if (!mounted || state !== 'playing') return

    let disposed = false
    const animate = (timestamp: number) => {
      if (disposed || stateRef.current !== 'playing') return
      startTimeRef.current ??= timestamp
      const time = Math.max(0, timestamp - startTimeRef.current - delay)
      const reverse = currentDirection === 'reverse'
      if (time >= duration) {
        if (!loop) {
          setElapsed(time)
          setProgress(reverse ? 0 : 100)
          setState('completed')
          return
        }
        startTimeRef.current = timestamp
        setElapsed(0)
        setProgress(reverse ? 100 : 0)
      } else {
        setElapsed(time)
        const percent = (time / duration) * 100
        setProgress(reverse ? 100 - percent : percent)
      }

      if (!disposed && stateRef.current === 'playing') {
        frame = requestAnimationFrame(animate)
      }
    }

    let frame = requestAnimationFrame(animate)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
    }
  }, [mounted, state, duration, delay, loop, currentDirection, setState, setProgress])

  const stop = useCallback(() => {
    setState('idle')
    setProgress(0)
    setElapsed(0)
    startTimeRef.current = null
    pauseTimeRef.current = null
  }, [setState, setProgress])

  const reset = useCallback(() => {
    stop()
    directionRef.current = direction
    renderDirection(direction)
  }, [direction, stop])

  const play = useCallback(() => {
    if (stateRef.current === 'playing') return
    if (stateRef.current === 'completed') reset()

    if (pauseTimeRef.current !== null && startTimeRef.current !== null) {
      startTimeRef.current += performance.now() - pauseTimeRef.current
    } else {
      startTimeRef.current = null
    }
    pauseTimeRef.current = null
    setState('playing')
  }, [reset, setState])

  const pause = useCallback(() => {
    if (stateRef.current !== 'playing') return
    pauseTimeRef.current = performance.now()
    setState('paused')
  }, [setState])

  const seek = useCallback((targetProgress: number) => {
    const clampedProgress = Math.max(0, Math.min(100, targetProgress))
    const targetElapsed = directionRef.current === 'reverse'
      ? ((100 - clampedProgress) / 100) * duration
      : (clampedProgress / 100) * duration
    setProgress(clampedProgress)
    setElapsed(targetElapsed)

    if (stateRef.current === 'playing' || stateRef.current === 'paused') {
      if (stateRef.current === 'paused') pauseTimeRef.current ??= performance.now()
      const now = pauseTimeRef.current ?? performance.now()
      startTimeRef.current = now - targetElapsed - delay
    }
  }, [duration, delay, setProgress])

  const reverse = useCallback(() => {
    directionRef.current = directionRef.current === 'forward' ? 'reverse' : 'forward'
    renderDirection(directionRef.current)
    // Rebase the clock without moving the displayed position, even when a
    // pause and seek were issued in the same event.
    if (stateRef.current === 'playing' || stateRef.current === 'paused') {
      seek(progressRef.current)
    }
  }, [seek])

  const setMotionState = useCallback((next: MotionState) => {
    if (next === 'playing') return play()
    if (next === 'paused' && stateRef.current === 'playing') return pause()
    if (next !== 'paused') pauseTimeRef.current = null
    setState(next)
  }, [play, pause, setState])

  // Start on mount or opt-in, not on an explicit stop/reset.
  useEffect(() => {
    if (mounted && autoStart && stateRef.current === 'idle') {
      startTimeRef.current = null
      setState('playing')
    }
  }, [autoStart, mounted, setState])

  return {
    state,
    direction: currentDirection,
    progress,
    elapsed,
    remaining: Math.max(0, duration - elapsed),
    mounted,
    play,
    pause,
    stop,
    reset,
    reverse,
    seek,
    setState: setMotionState
  }
}

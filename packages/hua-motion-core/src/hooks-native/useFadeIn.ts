import { useRef, useEffect, useState, useCallback } from 'react'
import { Animated } from 'react-native'
import { useMotionProfile } from '../profiles/MotionProfileContext'
import { getEasing, easeOut } from '../utils/easing'
import type { NativeMotionReturn, NativeMotionOptions } from './types'

export interface NativeFadeInOptions extends NativeMotionOptions {
  initialOpacity?: number
  targetOpacity?: number
}

export function useFadeIn(options: NativeFadeInOptions = {}): NativeMotionReturn {
  const profile = useMotionProfile()
  const {
    duration = profile.base.duration,
    delay = 0,
    easing = getEasing(profile.base.easing) || easeOut,
    autoStart = true,
    useNativeDriver = true,
    initialOpacity = profile.entrance.fade.initialOpacity,
    targetOpacity = 1,
    onComplete,
    onStart,
  } = options

  const opacity = useRef(new Animated.Value(initialOpacity)).current
  const [isAnimating, setIsAnimating] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const [progress, setProgress] = useState(0)
  const runRef = useRef<{ animation?: Animated.CompositeAnimation } | null>(null)

  const start = useCallback(() => {
    if (runRef.current) return
    const run: { animation?: Animated.CompositeAnimation } = {}
    runRef.current = run
    setIsAnimating(true)
    try {
      onStart?.()
    } catch (error) {
      if (runRef.current === run) {
        runRef.current = null
        setIsAnimating(false)
      }
      throw error
    }
    if (runRef.current !== run) return

    const animation = Animated.timing(opacity, {
      toValue: targetOpacity,
      duration,
      delay,
      easing,
      useNativeDriver,
    })
    run.animation = animation
    animation.start(({ finished }) => {
      if (runRef.current !== run) return
      runRef.current = null
      setIsAnimating(false)
      if (finished) {
        setIsVisible(true)
        setProgress(1)
        onComplete?.()
      }
    })
  }, [opacity, duration, delay, easing, useNativeDriver, targetOpacity, onStart, onComplete])

  const cancel = useCallback(() => {
    const run = runRef.current
    runRef.current = null
    run?.animation?.stop()
  }, [])

  const stop = useCallback(() => {
    cancel()
    setIsAnimating(false)
  }, [cancel])

  const reset = useCallback(() => {
    stop()
    opacity.setValue(initialOpacity)
    setIsVisible(false)
    setProgress(0)
  }, [stop, opacity, initialOpacity])

  useEffect(() => {
    if (autoStart) start()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => cancel, [cancel])

  return {
    style: { opacity },
    isVisible,
    isAnimating,
    progress,
    start,
    stop,
    reset,
  }
}

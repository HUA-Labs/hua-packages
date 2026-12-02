import { useRef, useEffect, useState, useCallback, useMemo } from 'react'
import { Animated } from 'react-native'
import { useMotionProfile } from '../profiles/MotionProfileContext'
import { getEasing, easeOut } from '../utils/easing'
import type { NativeMotionOptions } from './types'
import { useReducedMotionState } from './useReducedMotion'

export interface NativeStaggerOptions extends NativeMotionOptions {
  /** Number of items */
  count: number
  /** Delay between each item (ms) @default 100 */
  staggerDelay?: number
  /** Motion type @default 'fadeIn' */
  motionType?: 'fadeIn' | 'slideUp' | 'scaleIn'
  /** Slide distance (px, for slideUp) @default 20 */
  distance?: number
}

export interface NativeStaggerItem {
  style: {
    opacity: Animated.Value
    transform?: Array<{ translateY: Animated.Value } | { scale: Animated.Value }>
  }
}

export interface NativeStaggerReturn {
  items: NativeStaggerItem[]
  isVisible: boolean
  start: () => void
  stop: () => void
  reset: () => void
}

interface StaggerRun {
  animation?: Animated.CompositeAnimation
  onComplete: NativeMotionOptions['onComplete']
}

function createValues(count: number, distance: number, visible: boolean) {
  return Array.from({ length: count }, () => ({
    opacity: new Animated.Value(visible ? 1 : 0),
    translateY: new Animated.Value(visible ? 0 : distance),
    scale: new Animated.Value(visible ? 1 : 0.8),
  }))
}

export function useStagger(options: NativeStaggerOptions): NativeStaggerReturn {
  const profile = useMotionProfile()
  const {
    count,
    staggerDelay = profile.stagger.perItem,
    duration = profile.base.duration,
    easing = getEasing(profile.base.easing) || easeOut,
    autoStart = true,
    useNativeDriver = true,
    motionType = 'fadeIn',
    distance = profile.entrance.slide.distance,
    onComplete,
    onStart,
  } = options

  const { prefersReducedMotion, isReady } = useReducedMotionState()
  const [isVisible, setIsVisible] = useState(false)
  const pendingStart = useRef(false)
  const runRef = useRef<StaggerRun | null>(null)

  const [animatedValues, setAnimatedValues] = useState(() =>
    createValues(count, distance, prefersReducedMotion)
  )
  if (animatedValues.length < count) {
    setAnimatedValues([
      ...animatedValues,
      ...createValues(count - animatedValues.length, distance, prefersReducedMotion),
    ])
  }

  const stop = useCallback(() => {
    pendingStart.current = false
    const run = runRef.current
    runRef.current = null
    run?.animation?.stop()
  }, [])

  const reveal = useCallback(() => {
    animatedValues.forEach((v) => {
      v.opacity.setValue(1)
      v.translateY.setValue(0)
      v.scale.setValue(1)
    })
    setIsVisible(true)
  }, [animatedValues])

  const start = useCallback(() => {
    if (!isReady) {
      pendingStart.current = true
      return
    }
    stop()
    const run: StaggerRun = { onComplete }
    runRef.current = run

    if (prefersReducedMotion) {
      onStart?.()
      if (runRef.current !== run) return
      runRef.current = null
      reveal()
      run.onComplete?.()
      return
    }
    setIsVisible(false)

    const animations = animatedValues.slice(0, count).map((v) => {
      const itemAnims: Animated.CompositeAnimation[] = [
        Animated.timing(v.opacity, {
          toValue: 1,
          duration,
          easing,
          useNativeDriver,
        }),
      ]

      if (motionType === 'slideUp') {
        itemAnims.push(
          Animated.timing(v.translateY, {
            toValue: 0,
            duration,
            easing,
            useNativeDriver,
          })
        )
      } else if (motionType === 'scaleIn') {
        itemAnims.push(
          Animated.timing(v.scale, {
            toValue: 1,
            duration,
            easing,
            useNativeDriver,
          })
        )
      }

      return Animated.parallel(itemAnims)
    })

    const animation = Animated.stagger(staggerDelay, animations)
    run.animation = animation
    onStart?.()
    if (runRef.current !== run) return
    animation.start(({ finished }) => {
      if (runRef.current !== run) return
      runRef.current = null
      if (finished) {
        setIsVisible(true)
        run.onComplete?.()
      }
    })
  }, [
    animatedValues, count, staggerDelay, duration, easing, useNativeDriver,
    motionType, isReady, prefersReducedMotion, stop, reveal, onStart, onComplete,
  ])

  const reset = useCallback(() => {
    stop()
    if (prefersReducedMotion) {
      reveal()
      return
    }
    animatedValues.forEach((v) => {
      v.opacity.setValue(0)
      v.translateY.setValue(distance)
      v.scale.setValue(0.8)
    })
    setIsVisible(false)
  }, [stop, prefersReducedMotion, reveal, animatedValues, distance])

  useEffect(() => {
    if (autoStart) pendingStart.current = true
    return stop
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isReady && pendingStart.current) start()
  }, [isReady, start])

  useEffect(() => {
    if (!prefersReducedMotion) return
    const run = runRef.current
    stop()
    reveal()
    run?.onComplete?.()
  }, [prefersReducedMotion, reveal, stop])

  const items = useMemo<NativeStaggerItem[]>(() => {
    return animatedValues.slice(0, count).map((v) => {
      if (motionType === 'slideUp') {
        return { style: { opacity: v.opacity, transform: [{ translateY: v.translateY }] } }
      }
      if (motionType === 'scaleIn') {
        return { style: { opacity: v.opacity, transform: [{ scale: v.scale }] } }
      }
      return { style: { opacity: v.opacity } }
    })
  }, [animatedValues, count, motionType])

  return { items, isVisible, start, stop, reset }
}

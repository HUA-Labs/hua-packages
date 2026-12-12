import { useRef, useState, useEffect, useCallback, useMemo } from 'react'
import { GradientOptions, BaseMotionReturn, MotionElement } from '../types'

const defaultColors = ['#60a5fa', '#34d399', '#fbbf24', '#f87171']

// SSR 안전한 키프레임 생성
let keyframesInjected = false
function ensureGradientKeyframes() {
  if (typeof document === 'undefined' || keyframesInjected) return
  const name = 'gradientShift'
  if (!document.head.querySelector(`style[data-gradient="${name}"]`)) {
    const style = document.createElement('style')
    style.setAttribute('data-gradient', name)
    style.textContent = `
      @keyframes ${name} {
        0%, 100% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
      }
    `
    document.head.appendChild(style)
  }
  keyframesInjected = true
}

export function useGradient<T extends MotionElement = HTMLDivElement>(
  options: GradientOptions = {}
): BaseMotionReturn<T> {
  const {
    colors = defaultColors,
    duration = 6000,
    direction = 'diagonal',
    size = 300,
    easing = 'ease-in-out',
    autoStart = false
  } = options

  const ref = useRef<T>(null)
  const [playback, setPlayback] = useState<'idle' | 'running' | 'paused'>(
    autoStart ? 'running' : 'idle'
  )

  // SSR 가드: 키프레임은 useEffect 내에서만 생성
  useEffect(() => {
    ensureGradientKeyframes()
  }, [])

  const style = useMemo(() => {
    const gradientDirection = direction === 'horizontal' ? '90deg' :
                             direction === 'vertical' ? '180deg' : '135deg'

    const background = `linear-gradient(${gradientDirection}, ${colors.join(', ')})`
    const backgroundSize = `${size}% ${size}%`

    return {
      background,
      backgroundSize,
      backgroundPosition: '0% 50%',
      animation: playback === 'idle' ? 'none' : `gradientShift ${duration}ms ${easing} infinite`,
      animationPlayState: playback === 'paused' ? 'paused' : 'running'
    } as React.CSSProperties
  }, [colors, direction, size, duration, easing, playback])

  const start = useCallback(() => setPlayback('running'), [])
  const pause = useCallback(() => {
    setPlayback(current => current === 'running' ? 'paused' : current)
  }, [])
  const stop = useCallback(() => setPlayback('idle'), [])

  useEffect(() => {
    setPlayback(autoStart ? 'running' : 'idle')
  }, [autoStart])

  return {
    ref,
    isVisible: true,
    isAnimating: playback === 'running',
    style,
    // Sample the current CSS iteration on demand, without a React render loop.
    get progress() {
      if (playback === 'idle') return 0
      const animation = ref.current?.getAnimations?.().find(
        item => 'animationName' in item && item.animationName === 'gradientShift'
      )
      return animation?.effect?.getComputedTiming().progress ?? 0
    },
    start,
    pause,
    resume: start,
    reset: stop,
    stop
  }
}

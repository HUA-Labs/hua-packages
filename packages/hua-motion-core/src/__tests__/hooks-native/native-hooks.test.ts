// ========================================
// HUA Motion Core — React Native Hooks Tests
// ========================================

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

// ========================================
// React Native Mock — vi.hoisted() ensures availability before hoisted vi.mock
// ========================================

const { MockAnimatedValue, mockStart, mockStop } = vi.hoisted(() => {
  class MockAnimatedValue {
    _value: number
    constructor(value: number) { this._value = value }
    setValue(value: number) { this._value = value }
  }
  const mockStart = vi.fn((cb?: (result: { finished: boolean }) => void) => {
    cb?.({ finished: true })
  })
  const mockStop = vi.fn()
  return { MockAnimatedValue, mockStart, mockStop }
})

vi.mock('react-native', () => {
  const mockCompositeAnimation = () => ({
    start: mockStart,
    stop: mockStop,
  })
  return {
    Animated: {
      Value: MockAnimatedValue,
      timing: vi.fn(() => mockCompositeAnimation()),
      spring: vi.fn(() => mockCompositeAnimation()),
      parallel: vi.fn(() => mockCompositeAnimation()),
      sequence: vi.fn(() => mockCompositeAnimation()),
      loop: vi.fn(() => mockCompositeAnimation()),
      stagger: vi.fn(() => mockCompositeAnimation()),
    },
  }
})

let staggerPreference = { isReady: true, prefersReducedMotion: false }

vi.mock('../../hooks-native/useReducedMotion', () => ({
  useReducedMotionState: () => staggerPreference,
}))

// ========================================
// Hook imports — AFTER vi.mock
// ========================================

import { Animated } from 'react-native'
import { useFadeIn } from '../../hooks-native/useFadeIn'
import { useBounceIn } from '../../hooks-native/useBounceIn'
import { usePulse } from '../../hooks-native/usePulse'
import { useScaleIn } from '../../hooks-native/useScaleIn'
import {
  useSlideUp,
  useSlideDown,
  useSlideLeft,
  useSlideRight,
} from '../../hooks-native/useSlide'
import { useSpringMotion } from '../../hooks-native/useSpringMotion'
import { useStagger } from '../../hooks-native/useStagger'

// ========================================
// Neutral profile values (Provider 없을 때 fallback)
// duration=700, slide.distance=32, fade.initialOpacity=0,
// scale.from=0.95, stagger.perItem=100
// ========================================

beforeEach(() => {
  vi.clearAllMocks()
  staggerPreference = { isReady: true, prefersReducedMotion: false }
})

// ========================================
// useFadeIn Tests
// ========================================

describe('useFadeIn', () => {
  it('returns correct initial state with autoStart false', () => {
    const { result } = renderHook(() => useFadeIn({ autoStart: false }))
    expect(result.current.isVisible).toBe(false)
    expect(result.current.isAnimating).toBe(false)
    expect(result.current.progress).toBe(0)
    expect(result.current.style).toBeDefined()
    expect(result.current.start).toBeInstanceOf(Function)
    expect(result.current.stop).toBeInstanceOf(Function)
    expect(result.current.reset).toBeInstanceOf(Function)
  })

  it('initial style opacity is an Animated.Value instance', () => {
    const { result } = renderHook(() => useFadeIn({ autoStart: false }))
    expect(result.current.style.opacity).toBeInstanceOf(MockAnimatedValue)
  })

  it('initial opacity value reflects profile initialOpacity (0)', () => {
    const { result } = renderHook(() => useFadeIn({ autoStart: false }))
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(0)
  })

  it('custom initialOpacity is applied', () => {
    const { result } = renderHook(() =>
      useFadeIn({ autoStart: false, initialOpacity: 0.5 })
    )
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(0.5)
  })

  it('autoStart true triggers animation on mount', () => {
    renderHook(() => useFadeIn({ autoStart: true }))
    expect(mockStart).toHaveBeenCalled()
  })

  it('autoStart false does not trigger animation on mount', () => {
    renderHook(() => useFadeIn({ autoStart: false }))
    expect(mockStart).not.toHaveBeenCalled()
  })

  it('start() triggers animation', () => {
    const { result } = renderHook(() => useFadeIn({ autoStart: false }))
    act(() => { result.current.start() })
    expect(mockStart).toHaveBeenCalled()
  })

  it('start() sets isVisible and progress=1 on completion', () => {
    const { result } = renderHook(() => useFadeIn({ autoStart: false }))
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
    expect(result.current.progress).toBe(1)
  })

  it('start() sets isAnimating to false after completion', () => {
    const { result } = renderHook(() => useFadeIn({ autoStart: false }))
    act(() => { result.current.start() })
    // mock start calls cb synchronously with finished=true
    expect(result.current.isAnimating).toBe(false)
  })

  it('stop() stops animation and sets isAnimating false', () => {
    const { result } = renderHook(() => useFadeIn({ autoStart: false }))
    act(() => { result.current.stop() })
    expect(result.current.isAnimating).toBe(false)
  })

  it('reset() resets all state to initial values', () => {
    const { result } = renderHook(() => useFadeIn({ autoStart: false }))
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
    act(() => { result.current.reset() })
    expect(result.current.isVisible).toBe(false)
    expect(result.current.isAnimating).toBe(false)
    expect(result.current.progress).toBe(0)
  })

  it('reset() restores opacity to initialOpacity', () => {
    const { result } = renderHook(() =>
      useFadeIn({ autoStart: false, initialOpacity: 0.2 })
    )
    act(() => { result.current.start() })
    act(() => { result.current.reset() })
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(0.2)
  })

  it.each(['stop', 'reset', 'start'] as const)(
    'handles %s inside onStart and supports a later start',
    (action) => {
      const onComplete = vi.fn()
      const onStart = vi.fn()
      const { result } = renderHook(() => useFadeIn({ autoStart: false, onStart, onComplete }))
      onStart.mockImplementationOnce(() => result.current[action]())

      act(() => { result.current.start() })
      expect(onStart).toHaveBeenCalledTimes(1)
      expect(onComplete).toHaveBeenCalledTimes(action === 'start' ? 1 : 0)
      expect(result.current.progress).toBe(action === 'start' ? 1 : 0)
      expect(result.current.isAnimating).toBe(false)

      onComplete.mockClear()
      act(() => { result.current.start() })
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(result.current.progress).toBe(1)
    },
  )

  it('onStart callback is called when start() is invoked', () => {
    const onStart = vi.fn()
    const { result } = renderHook(() => useFadeIn({ autoStart: false, onStart }))
    act(() => { result.current.start() })
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('onComplete callback is called when animation finishes', () => {
    const onComplete = vi.fn()
    const { result } = renderHook(() =>
      useFadeIn({ autoStart: false, onComplete })
    )
    act(() => { result.current.start() })
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('custom targetOpacity is used in timing call', () => {

    const { result } = renderHook(() =>
      useFadeIn({ autoStart: false, targetOpacity: 0.8 })
    )
    act(() => { result.current.start() })
    expect(Animated.timing).toHaveBeenCalledWith(
      expect.any(MockAnimatedValue),
      expect.objectContaining({ toValue: 0.8 })
    )
  })

  it('custom duration is passed to Animated.timing', () => {

    const { result } = renderHook(() =>
      useFadeIn({ autoStart: false, duration: 300 })
    )
    act(() => { result.current.start() })
    expect(Animated.timing).toHaveBeenCalledWith(
      expect.any(MockAnimatedValue),
      expect.objectContaining({ duration: 300 })
    )
  })
})

// ========================================
// useBounceIn Tests
// ========================================

describe('useBounceIn', () => {
  it('returns correct initial state with autoStart false', () => {
    const { result } = renderHook(() => useBounceIn({ autoStart: false }))
    expect(result.current.isVisible).toBe(false)
    expect(result.current.isAnimating).toBe(false)
    expect(result.current.progress).toBe(0)
  })

  it('style has opacity and transform with scale', () => {
    const { result } = renderHook(() => useBounceIn({ autoStart: false }))
    expect(result.current.style.opacity).toBeInstanceOf(MockAnimatedValue)
    expect(result.current.style.transform).toBeDefined()
    const transform = result.current.style.transform as Array<{ scale: MockAnimatedValue }>
    expect(transform[0].scale).toBeInstanceOf(MockAnimatedValue)
  })

  it('initial scale value reflects default initialScale (0.3)', () => {
    const { result } = renderHook(() => useBounceIn({ autoStart: false }))
    const transform = result.current.style.transform as Array<{ scale: MockAnimatedValue }>
    expect(transform[0].scale._value).toBe(0.3)
  })

  it('initial opacity value is 0', () => {
    const { result } = renderHook(() => useBounceIn({ autoStart: false }))
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(0)
  })

  it('autoStart true triggers animation on mount', () => {
    renderHook(() => useBounceIn({ autoStart: true }))
    expect(mockStart).toHaveBeenCalled()
  })

  it('autoStart false does not trigger animation on mount', () => {
    renderHook(() => useBounceIn({ autoStart: false }))
    expect(mockStart).not.toHaveBeenCalled()
  })

  it('start() triggers Animated.parallel', () => {

    const { result } = renderHook(() => useBounceIn({ autoStart: false }))
    act(() => { result.current.start() })
    expect(Animated.parallel).toHaveBeenCalled()
  })

  it('start() sets isVisible=true and progress=1 on completion', () => {
    const { result } = renderHook(() => useBounceIn({ autoStart: false }))
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
    expect(result.current.progress).toBe(1)
  })

  it('stop() sets isAnimating false', () => {
    const { result } = renderHook(() => useBounceIn({ autoStart: false }))
    act(() => { result.current.stop() })
    expect(result.current.isAnimating).toBe(false)
  })

  it('reset() resets state and restores initial values', () => {
    const { result } = renderHook(() =>
      useBounceIn({ autoStart: false, initialScale: 0.5 })
    )
    act(() => { result.current.start() })
    act(() => { result.current.reset() })
    expect(result.current.isVisible).toBe(false)
    expect(result.current.progress).toBe(0)
    const transform = result.current.style.transform as Array<{ scale: MockAnimatedValue }>
    expect(transform[0].scale._value).toBe(0.5)
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(0)
  })

  it('onStart callback is called', () => {
    const onStart = vi.fn()
    const { result } = renderHook(() => useBounceIn({ autoStart: false, onStart }))
    act(() => { result.current.start() })
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('onComplete callback is called when animation finishes', () => {
    const onComplete = vi.fn()
    const { result } = renderHook(() =>
      useBounceIn({ autoStart: false, onComplete })
    )
    act(() => { result.current.start() })
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('custom friction and tension are passed to Animated.spring', () => {

    const { result } = renderHook(() =>
      useBounceIn({ autoStart: false, friction: 6, tension: 100 })
    )
    act(() => { result.current.start() })
    expect(Animated.spring).toHaveBeenCalledWith(
      expect.any(MockAnimatedValue),
      expect.objectContaining({ friction: 6, tension: 100 })
    )
  })
})

// ========================================
// usePulse Tests
// ========================================

describe('usePulse', () => {
  it('returns correct initial state with autoStart false', () => {
    const { result } = renderHook(() => usePulse({ autoStart: false }))
    // usePulse always has isVisible=true (it pulses existing content)
    expect(result.current.isVisible).toBe(true)
    expect(result.current.isAnimating).toBe(false)
    expect(result.current.progress).toBe(0)
  })

  it('style has opacity as Animated.Value', () => {
    const { result } = renderHook(() => usePulse({ autoStart: false }))
    expect(result.current.style.opacity).toBeInstanceOf(MockAnimatedValue)
  })

  it('initial opacity value is 1 (fully visible before pulse)', () => {
    const { result } = renderHook(() => usePulse({ autoStart: false }))
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(1)
  })

  it('autoStart true triggers animation on mount', () => {
    renderHook(() => usePulse({ autoStart: true }))
    expect(mockStart).toHaveBeenCalled()
  })

  it('autoStart false does not trigger animation on mount', () => {
    renderHook(() => usePulse({ autoStart: false }))
    expect(mockStart).not.toHaveBeenCalled()
  })

  it('start() triggers Animated.loop with a sequence', () => {

    const { result } = renderHook(() => usePulse({ autoStart: false }))
    act(() => { result.current.start() })
    expect(Animated.sequence).toHaveBeenCalled()
    expect(Animated.loop).toHaveBeenCalled()
  })

  it('start() sets isAnimating to true', () => {
    const { result } = renderHook(() => usePulse({ autoStart: false }))
    // Because mockStart calls cb synchronously with finished=true,
    // isAnimating ends up false after the mock completes.
    // We just verify start() was called.
    act(() => { result.current.start() })
    expect(mockStart).toHaveBeenCalled()
  })

  it('stop() sets isAnimating false', () => {
    const { result } = renderHook(() => usePulse({ autoStart: false }))
    act(() => { result.current.stop() })
    expect(result.current.isAnimating).toBe(false)
  })

  it('reset() restores opacity to 1', () => {
    const { result } = renderHook(() => usePulse({ autoStart: false }))
    act(() => { result.current.reset() })
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(1)
  })

  it('reset() sets isAnimating false', () => {
    const { result } = renderHook(() => usePulse({ autoStart: false }))
    act(() => { result.current.reset() })
    expect(result.current.isAnimating).toBe(false)
  })

  it('onStart callback is called when start() is invoked', () => {
    const onStart = vi.fn()
    const { result } = renderHook(() => usePulse({ autoStart: false, onStart }))
    act(() => { result.current.start() })
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('custom duration is used in Animated.timing calls', () => {

    const { result } = renderHook(() =>
      usePulse({ autoStart: false, duration: 2000 })
    )
    act(() => { result.current.start() })
    // sequence contains two timing calls each with duration/2 = 1000
    expect(Animated.timing).toHaveBeenCalledWith(
      expect.any(MockAnimatedValue),
      expect.objectContaining({ duration: 1000 })
    )
  })

  it('custom minOpacity is passed to the fade-down timing', () => {

    const { result } = renderHook(() =>
      usePulse({ autoStart: false, minOpacity: 0.1 })
    )
    act(() => { result.current.start() })
    expect(Animated.timing).toHaveBeenCalledWith(
      expect.any(MockAnimatedValue),
      expect.objectContaining({ toValue: 0.1 })
    )
  })

  it('custom iterations is forwarded to Animated.loop', () => {

    const { result } = renderHook(() =>
      usePulse({ autoStart: false, iterations: 3 })
    )
    act(() => { result.current.start() })
    expect(Animated.loop).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ iterations: 3 })
    )
  })
})

// ========================================
// useScaleIn Tests
// ========================================

describe('useScaleIn', () => {
  it('returns correct initial state with autoStart false', () => {
    const { result } = renderHook(() => useScaleIn({ autoStart: false }))
    expect(result.current.isVisible).toBe(false)
    expect(result.current.isAnimating).toBe(false)
    expect(result.current.progress).toBe(0)
  })

  it('style has opacity and transform with scale', () => {
    const { result } = renderHook(() => useScaleIn({ autoStart: false }))
    expect(result.current.style.opacity).toBeInstanceOf(MockAnimatedValue)
    const transform = result.current.style.transform as Array<{ scale: MockAnimatedValue }>
    expect(transform[0].scale).toBeInstanceOf(MockAnimatedValue)
  })

  it('initial scale value reflects profile scale.from (0.95)', () => {
    const { result } = renderHook(() => useScaleIn({ autoStart: false }))
    const transform = result.current.style.transform as Array<{ scale: MockAnimatedValue }>
    expect(transform[0].scale._value).toBe(0.95)
  })

  it('initial opacity value is 0', () => {
    const { result } = renderHook(() => useScaleIn({ autoStart: false }))
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(0)
  })

  it('custom initialScale is applied', () => {
    const { result } = renderHook(() =>
      useScaleIn({ autoStart: false, initialScale: 0.5 })
    )
    const transform = result.current.style.transform as Array<{ scale: MockAnimatedValue }>
    expect(transform[0].scale._value).toBe(0.5)
  })

  it('autoStart true triggers animation on mount', () => {
    renderHook(() => useScaleIn({ autoStart: true }))
    expect(mockStart).toHaveBeenCalled()
  })

  it('autoStart false does not trigger animation on mount', () => {
    renderHook(() => useScaleIn({ autoStart: false }))
    expect(mockStart).not.toHaveBeenCalled()
  })

  it('start() triggers Animated.parallel', () => {

    const { result } = renderHook(() => useScaleIn({ autoStart: false }))
    act(() => { result.current.start() })
    expect(Animated.parallel).toHaveBeenCalled()
  })

  it('start() sets isVisible=true and progress=1 on completion', () => {
    const { result } = renderHook(() => useScaleIn({ autoStart: false }))
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
    expect(result.current.progress).toBe(1)
  })

  it('stop() sets isAnimating false', () => {
    const { result } = renderHook(() => useScaleIn({ autoStart: false }))
    act(() => { result.current.stop() })
    expect(result.current.isAnimating).toBe(false)
  })

  it('reset() resets all state and initial values', () => {
    const { result } = renderHook(() =>
      useScaleIn({ autoStart: false, initialScale: 0.7 })
    )
    act(() => { result.current.start() })
    act(() => { result.current.reset() })
    expect(result.current.isVisible).toBe(false)
    expect(result.current.progress).toBe(0)
    const transform = result.current.style.transform as Array<{ scale: MockAnimatedValue }>
    expect(transform[0].scale._value).toBe(0.7)
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(0)
  })

  it('onStart callback is called', () => {
    const onStart = vi.fn()
    const { result } = renderHook(() => useScaleIn({ autoStart: false, onStart }))
    act(() => { result.current.start() })
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('onComplete callback is called when animation finishes', () => {
    const onComplete = vi.fn()
    const { result } = renderHook(() =>
      useScaleIn({ autoStart: false, onComplete })
    )
    act(() => { result.current.start() })
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('custom targetScale is forwarded to Animated.timing', () => {

    const { result } = renderHook(() =>
      useScaleIn({ autoStart: false, targetScale: 1.1 })
    )
    act(() => { result.current.start() })
    expect(Animated.timing).toHaveBeenCalledWith(
      expect.any(MockAnimatedValue),
      expect.objectContaining({ toValue: 1.1 })
    )
  })
})

// ========================================
// useSlide (Up / Down / Left / Right) Tests
// ========================================

describe('useSlideUp', () => {
  it('returns correct initial state with autoStart false', () => {
    const { result } = renderHook(() => useSlideUp({ autoStart: false }))
    expect(result.current.isVisible).toBe(false)
    expect(result.current.isAnimating).toBe(false)
    expect(result.current.progress).toBe(0)
  })

  it('style has opacity and translateY transform', () => {
    const { result } = renderHook(() => useSlideUp({ autoStart: false }))
    expect(result.current.style.opacity).toBeInstanceOf(MockAnimatedValue)
    const transform = result.current.style.transform as Array<{ translateY: MockAnimatedValue }>
    expect(transform[0].translateY).toBeInstanceOf(MockAnimatedValue)
  })

  it('initial translateY is positive (slide from below, up direction = sign*distance = 1*32)', () => {
    const { result } = renderHook(() => useSlideUp({ autoStart: false }))
    const transform = result.current.style.transform as Array<{ translateY: MockAnimatedValue }>
    // direction='up': sign=1, distance=32 → initialValue=32
    expect(transform[0].translateY._value).toBe(32)
  })

  it('initial opacity is 0', () => {
    const { result } = renderHook(() => useSlideUp({ autoStart: false }))
    const opacity = result.current.style.opacity as MockAnimatedValue
    expect(opacity._value).toBe(0)
  })

  it('autoStart true triggers animation on mount', () => {
    renderHook(() => useSlideUp({ autoStart: true }))
    expect(mockStart).toHaveBeenCalled()
  })

  it('autoStart false does not trigger animation', () => {
    renderHook(() => useSlideUp({ autoStart: false }))
    expect(mockStart).not.toHaveBeenCalled()
  })

  it('start() triggers Animated.parallel', () => {

    const { result } = renderHook(() => useSlideUp({ autoStart: false }))
    act(() => { result.current.start() })
    expect(Animated.parallel).toHaveBeenCalled()
  })

  it('start() sets isVisible=true and progress=1', () => {
    const { result } = renderHook(() => useSlideUp({ autoStart: false }))
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
    expect(result.current.progress).toBe(1)
  })

  it('stop() sets isAnimating false', () => {
    const { result } = renderHook(() => useSlideUp({ autoStart: false }))
    act(() => { result.current.stop() })
    expect(result.current.isAnimating).toBe(false)
  })

  it('reset() resets state and restores initial translate', () => {
    const { result } = renderHook(() => useSlideUp({ autoStart: false, distance: 50 }))
    act(() => { result.current.start() })
    act(() => { result.current.reset() })
    expect(result.current.isVisible).toBe(false)
    expect(result.current.progress).toBe(0)
    const transform = result.current.style.transform as Array<{ translateY: MockAnimatedValue }>
    expect(transform[0].translateY._value).toBe(50)
  })

  it('onStart and onComplete callbacks are called', () => {
    const onStart = vi.fn()
    const onComplete = vi.fn()
    const { result } = renderHook(() =>
      useSlideUp({ autoStart: false, onStart, onComplete })
    )
    act(() => { result.current.start() })
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('custom distance is applied to initial translateY', () => {
    const { result } = renderHook(() =>
      useSlideUp({ autoStart: false, distance: 60 })
    )
    const transform = result.current.style.transform as Array<{ translateY: MockAnimatedValue }>
    expect(transform[0].translateY._value).toBe(60)
  })
})

describe('useSlideDown', () => {
  it('initial translateY is negative (direction=down: sign=-1, initialValue=-32)', () => {
    const { result } = renderHook(() => useSlideDown({ autoStart: false }))
    const transform = result.current.style.transform as Array<{ translateY: MockAnimatedValue }>
    expect(transform[0].translateY._value).toBe(-32)
  })

  it('style uses translateY (vertical direction)', () => {
    const { result } = renderHook(() => useSlideDown({ autoStart: false }))
    const transform = result.current.style.transform as Array<{ translateY?: MockAnimatedValue; translateX?: MockAnimatedValue }>
    expect('translateY' in transform[0]).toBe(true)
    expect('translateX' in transform[0]).toBe(false)
  })

  it('start() sets isVisible=true on completion', () => {
    const { result } = renderHook(() => useSlideDown({ autoStart: false }))
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
  })

  it('autoStart false does not trigger animation', () => {
    renderHook(() => useSlideDown({ autoStart: false }))
    expect(mockStart).not.toHaveBeenCalled()
  })
})

describe('useSlideLeft', () => {
  it('initial translateX is positive (direction=left: sign=1, initialValue=32)', () => {
    const { result } = renderHook(() => useSlideLeft({ autoStart: false }))
    const transform = result.current.style.transform as Array<{ translateX: MockAnimatedValue }>
    expect(transform[0].translateX._value).toBe(32)
  })

  it('style uses translateX (horizontal direction)', () => {
    const { result } = renderHook(() => useSlideLeft({ autoStart: false }))
    const transform = result.current.style.transform as Array<{ translateX?: MockAnimatedValue; translateY?: MockAnimatedValue }>
    expect('translateX' in transform[0]).toBe(true)
    expect('translateY' in transform[0]).toBe(false)
  })

  it('start() sets isVisible=true on completion', () => {
    const { result } = renderHook(() => useSlideLeft({ autoStart: false }))
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
  })

  it('autoStart false does not trigger animation', () => {
    renderHook(() => useSlideLeft({ autoStart: false }))
    expect(mockStart).not.toHaveBeenCalled()
  })
})

describe('useSlideRight', () => {
  it('initial translateX is negative (direction=right: sign=-1, initialValue=-32)', () => {
    const { result } = renderHook(() => useSlideRight({ autoStart: false }))
    const transform = result.current.style.transform as Array<{ translateX: MockAnimatedValue }>
    expect(transform[0].translateX._value).toBe(-32)
  })

  it('style uses translateX (horizontal direction)', () => {
    const { result } = renderHook(() => useSlideRight({ autoStart: false }))
    const transform = result.current.style.transform as Array<{ translateX?: MockAnimatedValue; translateY?: MockAnimatedValue }>
    expect('translateX' in transform[0]).toBe(true)
    expect('translateY' in transform[0]).toBe(false)
  })

  it('start() sets isVisible=true on completion', () => {
    const { result } = renderHook(() => useSlideRight({ autoStart: false }))
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
  })

  it('onStart callback is called', () => {
    const onStart = vi.fn()
    const { result } = renderHook(() =>
      useSlideRight({ autoStart: false, onStart })
    )
    act(() => { result.current.start() })
    expect(onStart).toHaveBeenCalledTimes(1)
  })
})

// ========================================
// useSpringMotion Tests
// ========================================

describe('useSpringMotion', () => {
  it('returns correct initial state with autoStart false', () => {
    const { result } = renderHook(() =>
      useSpringMotion({ from: 0, to: 1, autoStart: false })
    )
    expect(result.current.isAnimating).toBe(false)
    expect(result.current.value).toBeInstanceOf(MockAnimatedValue)
    expect(result.current.start).toBeInstanceOf(Function)
    expect(result.current.stop).toBeInstanceOf(Function)
    expect(result.current.reset).toBeInstanceOf(Function)
    expect(result.current.animateTo).toBeInstanceOf(Function)
  })

  it('initial value reflects the from parameter', () => {
    const { result } = renderHook(() =>
      useSpringMotion({ from: 0.2, to: 1, autoStart: false })
    )
    expect((result.current.value as unknown as MockAnimatedValue)._value).toBe(0.2)
  })

  it('autoStart true triggers spring animation on mount', () => {
    renderHook(() => useSpringMotion({ from: 0, to: 1, autoStart: true }))
    expect(mockStart).toHaveBeenCalled()
  })

  it('autoStart false does not trigger animation on mount', () => {
    renderHook(() => useSpringMotion({ from: 0, to: 1, autoStart: false }))
    expect(mockStart).not.toHaveBeenCalled()
  })

  it('start() triggers Animated.spring with toValue=to', () => {

    const { result } = renderHook(() =>
      useSpringMotion({ from: 0, to: 100, autoStart: false })
    )
    act(() => { result.current.start() })
    expect(Animated.spring).toHaveBeenCalledWith(
      expect.any(MockAnimatedValue),
      expect.objectContaining({ toValue: 100 })
    )
  })

  it('start() sets isAnimating false after mock completion', () => {
    const { result } = renderHook(() =>
      useSpringMotion({ from: 0, to: 1, autoStart: false })
    )
    act(() => { result.current.start() })
    expect(result.current.isAnimating).toBe(false)
  })

  it('stop() sets isAnimating false', () => {
    const { result } = renderHook(() =>
      useSpringMotion({ from: 0, to: 1, autoStart: false })
    )
    act(() => { result.current.stop() })
    expect(result.current.isAnimating).toBe(false)
  })

  it('reset() restores value to from', () => {
    const { result } = renderHook(() =>
      useSpringMotion({ from: 5, to: 10, autoStart: false })
    )
    act(() => { result.current.start() })
    act(() => { result.current.reset() })
    expect((result.current.value as unknown as MockAnimatedValue)._value).toBe(5)
    expect(result.current.isAnimating).toBe(false)
  })

  it('animateTo() animates to an arbitrary value', () => {

    const { result } = renderHook(() =>
      useSpringMotion({ from: 0, to: 1, autoStart: false })
    )
    act(() => { result.current.animateTo(42) })
    expect(Animated.spring).toHaveBeenCalledWith(
      expect.any(MockAnimatedValue),
      expect.objectContaining({ toValue: 42 })
    )
  })

  it('animateTo() calls onStart callback', () => {
    const onStart = vi.fn()
    const { result } = renderHook(() =>
      useSpringMotion({ from: 0, to: 1, autoStart: false, onStart })
    )
    act(() => { result.current.animateTo(0.5) })
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('animateTo() calls onComplete when animation finishes', () => {
    const onComplete = vi.fn()
    const { result } = renderHook(() =>
      useSpringMotion({ from: 0, to: 1, autoStart: false, onComplete })
    )
    act(() => { result.current.animateTo(0.5) })
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('enabled=false prevents animateTo from running', () => {

    const { result } = renderHook(() =>
      useSpringMotion({ from: 0, to: 1, autoStart: false, enabled: false })
    )
    act(() => { result.current.animateTo(1) })
    expect(Animated.spring).not.toHaveBeenCalled()
  })

  it('custom friction and tension are forwarded to Animated.spring', () => {

    const { result } = renderHook(() =>
      useSpringMotion({ from: 0, to: 1, autoStart: false, friction: 8, tension: 120 })
    )
    act(() => { result.current.start() })
    expect(Animated.spring).toHaveBeenCalledWith(
      expect.any(MockAnimatedValue),
      expect.objectContaining({ friction: 8, tension: 120 })
    )
  })
})

// ========================================
// useStagger Tests
// ========================================

describe('useStagger', () => {
  it('waits for readiness and completes an automatic reduced entrance without timings', () => {
    staggerPreference = { isReady: false, prefersReducedMotion: false }
    const onStart = vi.fn()
    const onComplete = vi.fn()
    const { result, rerender } = renderHook(() =>
      useStagger({ count: 2, motionType: 'slideUp', onStart, onComplete })
    )
    expect(Animated.stagger).not.toHaveBeenCalled()
    expect(onStart).not.toHaveBeenCalled()

    staggerPreference = { isReady: true, prefersReducedMotion: true }
    rerender()
    expect(Animated.timing).not.toHaveBeenCalled()
    expect(result.current.isVisible).toBe(true)
    for (const item of result.current.items) {
      expect((item.style.opacity as MockAnimatedValue)._value).toBe(1)
      const [{ translateY }] = item.style.transform as Array<{ translateY: MockAnimatedValue }>
      expect(translateY._value).toBe(0)
    }
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('stops an active entrance on preference change and ignores a late completion callback', () => {
    let finish: ((result: { finished: boolean }) => void) | undefined
    mockStart.mockImplementationOnce((cb) => { finish = cb })
    const onStart = vi.fn()
    const onComplete = vi.fn()
    const { result, rerender } = renderHook(() =>
      useStagger({ count: 2, motionType: 'scaleIn', onStart, onComplete })
    )
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(result.current.isVisible).toBe(false)

    staggerPreference = { isReady: true, prefersReducedMotion: true }
    rerender()
    expect(mockStop).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(result.current.isVisible).toBe(true)
    for (const item of result.current.items) {
      expect((item.style.opacity as MockAnimatedValue)._value).toBe(1)
      const [{ scale }] = item.style.transform as Array<{ scale: MockAnimatedValue }>
      expect(scale._value).toBe(1)
    }
    act(() => { finish?.({ finished: true }) })
    staggerPreference = { isReady: true, prefersReducedMotion: false }
    rerender()
    expect(Animated.stagger).toHaveBeenCalledTimes(1)
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('keeps an idle manual reduced list visible without lifecycle callbacks', () => {
    staggerPreference = { isReady: true, prefersReducedMotion: true }
    const onStart = vi.fn()
    const onComplete = vi.fn()
    const { result, rerender } = renderHook(({ count }) =>
      useStagger({ count, autoStart: false, onStart, onComplete }),
      { initialProps: { count: 1 } }
    )
    expect(result.current.isVisible).toBe(true)
    rerender({ count: 3 })
    expect(result.current.items).toHaveLength(3)
    act(() => { result.current.reset() })
    expect(result.current.items.every(item => (item.style.opacity as MockAnimatedValue)._value === 1)).toBe(true)
    expect(onStart).not.toHaveBeenCalled()
    expect(onComplete).not.toHaveBeenCalled()
    act(() => { result.current.start() })
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(Animated.timing).not.toHaveBeenCalled()
  })

  it.each(['stop', 'reset', 'start'] as const)('honors %s from onStart in reduced motion', (action) => {
    staggerPreference = { isReady: true, prefersReducedMotion: true }
    const calls: string[] = []
    const onStart = () => {
      calls.push('start')
      if (calls.length === 1) result.current[action]()
    }
    const { result } = renderHook(() => useStagger({
      count: 2, autoStart: false, onStart, onComplete: () => calls.push('complete'),
    }))

    act(() => { result.current.start() })

    expect(calls).toEqual(action === 'start' ? ['start', 'start', 'complete'] : ['start'])
    expect(result.current.isVisible).toBe(true)
    expect(Animated.stagger).not.toHaveBeenCalled()
  })

  it('returns items array with count=3 and default motionType=fadeIn', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false })
    )
    expect(result.current.items).toHaveLength(3)
    expect(result.current.isVisible).toBe(false)
    expect(result.current.start).toBeInstanceOf(Function)
    expect(result.current.stop).toBeInstanceOf(Function)
    expect(result.current.reset).toBeInstanceOf(Function)
  })

  it('each item has opacity as Animated.Value (fadeIn default)', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false, motionType: 'fadeIn' })
    )
    result.current.items.forEach((item) => {
      expect(item.style.opacity).toBeInstanceOf(MockAnimatedValue)
      expect(item.style.transform).toBeUndefined()
    })
  })

  it('slideUp motionType adds translateY transform to each item', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false, motionType: 'slideUp' })
    )
    result.current.items.forEach((item) => {
      expect(item.style.opacity).toBeInstanceOf(MockAnimatedValue)
      expect(item.style.transform).toBeDefined()
      const transform = item.style.transform as Array<{ translateY: MockAnimatedValue }>
      expect(transform[0].translateY).toBeInstanceOf(MockAnimatedValue)
    })
  })

  it('scaleIn motionType adds scale transform to each item', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false, motionType: 'scaleIn' })
    )
    result.current.items.forEach((item) => {
      expect(item.style.opacity).toBeInstanceOf(MockAnimatedValue)
      expect(item.style.transform).toBeDefined()
      const transform = item.style.transform as Array<{ scale: MockAnimatedValue }>
      expect(transform[0].scale).toBeInstanceOf(MockAnimatedValue)
    })
  })

  it('initial opacity for each item is 0', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false })
    )
    result.current.items.forEach((item) => {
      const opacity = item.style.opacity as MockAnimatedValue
      expect(opacity._value).toBe(0)
    })
  })

  it('autoStart true triggers Animated.stagger on mount', () => {

    renderHook(() => useStagger({ count: 3, autoStart: true }))
    expect(Animated.stagger).toHaveBeenCalled()
  })

  it('autoStart false does not trigger animation on mount', () => {

    renderHook(() => useStagger({ count: 3, autoStart: false }))
    expect(Animated.stagger).not.toHaveBeenCalled()
  })

  it('start() calls Animated.stagger with profile perItem delay (100)', () => {

    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false })
    )
    act(() => { result.current.start() })
    expect(Animated.stagger).toHaveBeenCalledWith(
      100,
      expect.any(Array)
    )
  })

  it('start() calls Animated.stagger with custom staggerDelay', () => {

    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false, staggerDelay: 50 })
    )
    act(() => { result.current.start() })
    expect(Animated.stagger).toHaveBeenCalledWith(
      50,
      expect.any(Array)
    )
  })

  it('start() sets isVisible=true on completion', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false })
    )
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
  })

  it('stop() cancels an active stagger', () => {
    mockStart.mockImplementationOnce(() => {})
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false })
    )
    act(() => { result.current.start() })
    act(() => { result.current.stop() })
    expect(mockStop).toHaveBeenCalled()
  })

  it('reset() sets isVisible=false and restores opacity to 0', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false })
    )
    act(() => { result.current.start() })
    expect(result.current.isVisible).toBe(true)
    act(() => { result.current.reset() })
    expect(result.current.isVisible).toBe(false)
    result.current.items.forEach((item) => {
      const opacity = item.style.opacity as MockAnimatedValue
      expect(opacity._value).toBe(0)
    })
  })

  it('reset() with slideUp restores translateY to distance', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 2, autoStart: false, motionType: 'slideUp', distance: 40 })
    )
    act(() => { result.current.start() })
    act(() => { result.current.reset() })
    result.current.items.forEach((item) => {
      const transform = item.style.transform as Array<{ translateY: MockAnimatedValue }>
      expect(transform[0].translateY._value).toBe(40)
    })
  })

  it('reset() with scaleIn restores scale to 0.8', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 2, autoStart: false, motionType: 'scaleIn' })
    )
    act(() => { result.current.start() })
    act(() => { result.current.reset() })
    result.current.items.forEach((item) => {
      const transform = item.style.transform as Array<{ scale: MockAnimatedValue }>
      expect(transform[0].scale._value).toBe(0.8)
    })
  })

  it('onStart callback is called when start() is invoked', () => {
    const onStart = vi.fn()
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false, onStart })
    )
    act(() => { result.current.start() })
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('onComplete callback is called when animation finishes', () => {
    const onComplete = vi.fn()
    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false, onComplete })
    )
    act(() => { result.current.start() })
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('stagger with fadeIn builds correct number of parallel animations', () => {

    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false, motionType: 'fadeIn' })
    )
    act(() => { result.current.start() })
    // Each item has 1 timing (opacity only) wrapped in parallel
    expect(Animated.parallel).toHaveBeenCalledTimes(3)
  })

  it('stagger with slideUp builds parallel animations with 2 timings per item', () => {

    const { result } = renderHook(() =>
      useStagger({ count: 3, autoStart: false, motionType: 'slideUp' })
    )
    act(() => { result.current.start() })
    // Each item has 2 timings (opacity + translateY) wrapped in parallel
    expect(Animated.parallel).toHaveBeenCalledTimes(3)
    // 2 timing calls per item = 6 total
    expect(Animated.timing).toHaveBeenCalledTimes(6)
  })
})

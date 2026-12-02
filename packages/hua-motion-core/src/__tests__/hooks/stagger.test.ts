import { createElement } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { act, render, renderHook } from '@testing-library/react'
import { useStagger } from '../../hooks/useStagger'
import { createMockMediaQueryList, MockIntersectionObserver } from '../setup'

// Uses global IntersectionObserver mock from setup.ts

describe('useStagger', () => {
  it.each([true, false])('reveals without motion and preserves visibility (initially reduced: %s)', (initiallyReduced) => {
    const query = createMockMediaQueryList('(prefers-reduced-motion: reduce)')
    Object.defineProperty(query, 'matches', { value: initiallyReduced })
    const matchMedia = vi.spyOn(window, 'matchMedia').mockReturnValue(query)
    const observe = vi.spyOn(MockIntersectionObserver.prototype, 'observe')
    const unobserve = vi.spyOn(MockIntersectionObserver.prototype, 'unobserve')
    const changePreference = (matches: boolean) =>
      act(() => {
        query.dispatchEvent(Object.assign(new Event('change'), { matches }))
      })
    function Fixture() {
      const { containerRef, styles, isVisible } = useStagger({ count: 1, motionType: 'slideUp' })
      return createElement('div', { ref: containerRef }, createElement('div', {
        'data-testid': 'item', 'data-visible': isVisible, style: styles[0],
      }))
    }

    const fixture = render(createElement(Fixture))
    const item = fixture.getByTestId('item')
    try {
      expect(observe).toHaveBeenCalledTimes(initiallyReduced ? 0 : 1)
      if (!initiallyReduced) {
        expect(item.style.opacity).toBe('0')
        changePreference(true)
        expect(unobserve).toHaveBeenCalledTimes(1)
      }
      expect(item.dataset.visible).toBe('true')
      expect(item.style.opacity).toBe('1')
      expect(item.style.transform).toBe('none')
      expect(item.style.transition).toBe('none')

      changePreference(false)
      expect(item.style.opacity).toBe('1')
      expect(item.style.transition).toContain('opacity')
      expect(observe).toHaveBeenCalledTimes(initiallyReduced ? 0 : 1)
    } finally {
      fixture.unmount()
      matchMedia.mockRestore()
      observe.mockRestore()
      unobserve.mockRestore()
    }
  })

  it('should return styles array with length equal to count', () => {
    const { result } = renderHook(() => useStagger({ count: 5 }))
    expect(result.current.styles).toHaveLength(5)
  })

  it('should return containerRef', () => {
    const { result } = renderHook(() => useStagger({ count: 3 }))
    expect(result.current.containerRef).toBeDefined()
    expect(result.current.containerRef.current).toBeNull()
  })

  it('should start with isVisible false', () => {
    const { result } = renderHook(() => useStagger({ count: 3 }))
    expect(result.current.isVisible).toBe(false)
  })

  it('should have opacity 0 in initial styles', () => {
    const { result } = renderHook(() => useStagger({ count: 3 }))
    result.current.styles.forEach((style) => {
      expect(style.opacity).toBe(0)
    })
  })

  it('should have increasing transition-delay in styles', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 4, staggerDelay: 100, baseDelay: 0 })
    )

    result.current.styles.forEach((style, i) => {
      const transition = style.transition as string
      const expectedDelay = i * 100
      expect(transition).toContain(`${expectedDelay}ms`)
    })
  })

  it('should respect baseDelay', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 3, staggerDelay: 100, baseDelay: 200 })
    )

    const transition0 = result.current.styles[0].transition as string
    expect(transition0).toContain('200ms') // baseDelay + 0 * staggerDelay

    const transition1 = result.current.styles[1].transition as string
    expect(transition1).toContain('300ms') // baseDelay + 1 * staggerDelay

    const transition2 = result.current.styles[2].transition as string
    expect(transition2).toContain('400ms') // baseDelay + 2 * staggerDelay
  })

  it('should apply slideUp initial transform', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 2, motionType: 'slideUp' })
    )
    result.current.styles.forEach((style) => {
      expect(style.transform).toBe('translateY(32px)')
    })
  })

  it('should apply scaleIn initial transform', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 2, motionType: 'scaleIn' })
    )
    result.current.styles.forEach((style) => {
      expect(style.transform).toBe('scale(0.95)')
    })
  })

  it('should apply fadeIn with transform none', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 2, motionType: 'fadeIn' })
    )
    result.current.styles.forEach((style) => {
      expect(style.transform).toBe('none')
    })
  })

  it('should regenerate styles when count changes', () => {
    const { result, rerender } = renderHook(
      ({ count }) => useStagger({ count }),
      { initialProps: { count: 3 } }
    )
    expect(result.current.styles).toHaveLength(3)

    rerender({ count: 5 })
    expect(result.current.styles).toHaveLength(5)
  })

  it('should apply custom duration and easing', () => {
    const { result } = renderHook(() =>
      useStagger({ count: 2, duration: 500, easing: 'ease-in-out' })
    )
    result.current.styles.forEach((style) => {
      const transition = style.transition as string
      expect(transition).toContain('500ms')
      expect(transition).toContain('ease-in-out')
    })
  })
})

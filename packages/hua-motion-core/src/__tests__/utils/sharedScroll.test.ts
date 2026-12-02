import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { subscribeScroll } from '../../utils/sharedScroll'
import { rafCallbacks } from '../setup'

// ─── Module-state reset helper ───────────────────────────────────────────────
//
// sharedScroll.ts holds module-level `subscribers` / `listening` / `rafId`.
// There is no public reset API, so we drain the module state by subscribing a
// dummy callback and then unsubscribing it.  If no subscribers remain after the
// dummy unsub, the module removes window listeners and sets listening=false.
// Any leftover real unsubscribers from a test must be called first.
//
// Strategy per test: collect every returned unsub and call them in afterEach.

let cleanups: Array<() => void> = []

beforeEach(() => {
  cleanups = []
  // Ensure a clean slate: add + immediately remove a dummy subscriber so
  // the module resets listening=false if something leaked from a prior test.
  const noop = () => {}
  const unsub = subscribeScroll(noop)
  unsub()
})

afterEach(() => {
  // Call any leftover unsubscribers so the module returns to idle state.
  cleanups.forEach((fn) => fn())
  cleanups = []
})

// ─── subscribe ────────────────────────────────────────────────────────────────

describe('subscribe', () => {
  it('adds scroll and resize listeners on first subscribe', () => {
    const addSpy = vi.spyOn(window, 'addEventListener')
    const cb = vi.fn()

    const unsub = subscribeScroll(cb)
    cleanups.push(unsub)

    expect(addSpy).toHaveBeenCalledWith('scroll', expect.any(Function), { passive: true })
    expect(addSpy).toHaveBeenCalledWith('resize', expect.any(Function), { passive: true })
  })

  it('does not add duplicate listeners when a second subscriber is added', () => {
    const cb1 = vi.fn()
    const cb2 = vi.fn()

    const unsub1 = subscribeScroll(cb1)
    cleanups.push(unsub1)

    const addSpy = vi.spyOn(window, 'addEventListener')

    const unsub2 = subscribeScroll(cb2)
    cleanups.push(unsub2)

    // No new calls to addEventListener after the first subscriber already
    // registered the shared listener.
    expect(addSpy).not.toHaveBeenCalledWith('scroll', expect.any(Function), expect.anything())
    expect(addSpy).not.toHaveBeenCalledWith('resize', expect.any(Function), expect.anything())
  })
})

// ─── scroll event → callback ──────────────────────────────────────────────────

describe('scroll event', () => {
  it('calls callback after scroll event (via rAF microtask)', async () => {
    const cb = vi.fn()
    const unsub = subscribeScroll(cb)
    cleanups.push(unsub)

    window.dispatchEvent(new Event('scroll'))

    await new Promise((r) => setTimeout(r, 0))

    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('calls callback after resize event (via rAF microtask)', async () => {
    const cb = vi.fn()
    const unsub = subscribeScroll(cb)
    cleanups.push(unsub)

    window.dispatchEvent(new Event('resize'))

    await new Promise((r) => setTimeout(r, 0))

    expect(cb).toHaveBeenCalledTimes(1)
  })
})

// ─── multiple subscribers ─────────────────────────────────────────────────────

describe('multiple subscribers', () => {
  it('all subscribers are notified on a single scroll event', async () => {
    const cb1 = vi.fn()
    const cb2 = vi.fn()
    const cb3 = vi.fn()

    cleanups.push(subscribeScroll(cb1))
    cleanups.push(subscribeScroll(cb2))
    cleanups.push(subscribeScroll(cb3))

    window.dispatchEvent(new Event('scroll'))

    await new Promise((r) => setTimeout(r, 0))

    expect(cb1).toHaveBeenCalledTimes(1)
    expect(cb2).toHaveBeenCalledTimes(1)
    expect(cb3).toHaveBeenCalledTimes(1)
  })

  it('shares a single window listener across N subscribers', () => {
    const addSpy = vi.spyOn(window, 'addEventListener')

    cleanups.push(subscribeScroll(vi.fn()))
    cleanups.push(subscribeScroll(vi.fn()))
    cleanups.push(subscribeScroll(vi.fn()))

    const scrollCalls = addSpy.mock.calls.filter(([event]) => event === 'scroll')
    expect(scrollCalls).toHaveLength(1)
  })
})

// ─── unsubscribe ──────────────────────────────────────────────────────────────

describe('unsubscribe', () => {
  it('unsubscribed callback is not called on subsequent scroll events', async () => {
    const cb = vi.fn()
    const unsub = subscribeScroll(cb)

    // Unsubscribe before any scroll.
    unsub()

    window.dispatchEvent(new Event('scroll'))

    await new Promise((r) => setTimeout(r, 0))

    expect(cb).not.toHaveBeenCalled()
  })

  it('removes callback while other subscribers continue to receive events', async () => {
    const cb1 = vi.fn()
    const cb2 = vi.fn()

    const unsub1 = subscribeScroll(cb1)
    const unsub2 = subscribeScroll(cb2)
    cleanups.push(unsub2)

    unsub1()

    window.dispatchEvent(new Event('scroll'))
    await new Promise((r) => setTimeout(r, 0))

    expect(cb1).not.toHaveBeenCalled()
    expect(cb2).toHaveBeenCalledTimes(1)
  })

  it('last unsubscribe removes scroll and resize window listeners', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener')
    const cb = vi.fn()
    const unsub = subscribeScroll(cb)

    unsub()

    expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('resize', expect.any(Function))
  })

  it('non-last unsubscribe does not remove window listeners', () => {
    const cb1 = vi.fn()
    const cb2 = vi.fn()

    const unsub1 = subscribeScroll(cb1)
    const unsub2 = subscribeScroll(cb2)
    cleanups.push(unsub2)

    const removeSpy = vi.spyOn(window, 'removeEventListener')

    unsub1()

    expect(removeSpy).not.toHaveBeenCalledWith('scroll', expect.any(Function))
    expect(removeSpy).not.toHaveBeenCalledWith('resize', expect.any(Function))
  })
})

// ─── rAF batching ─────────────────────────────────────────────────────────────

describe('rAF batching', () => {
  it('multiple scroll events in the same frame produce a single tick', async () => {
    const cb = vi.fn()
    const unsub = subscribeScroll(cb)
    cleanups.push(unsub)

    // Dispatch several scroll events synchronously.
    // Each calls cancelAnimationFrame + requestAnimationFrame, so only the
    // last rAF survives to fire on the next microtask flush.
    window.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('scroll'))

    await new Promise((r) => setTimeout(r, 0))

    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('each separate async frame delivers its own tick', async () => {
    const cb = vi.fn()
    const unsub = subscribeScroll(cb)
    cleanups.push(unsub)

    window.dispatchEvent(new Event('scroll'))
    await new Promise((r) => setTimeout(r, 0))

    window.dispatchEvent(new Event('scroll'))
    await new Promise((r) => setTimeout(r, 0))

    expect(cb).toHaveBeenCalledTimes(2)
  })
})

// ─── cleanup cancels rAF ──────────────────────────────────────────────────────

describe('cleanup cancels rAF', () => {
  it('unsubscribing last subscriber before rAF fires cancels the pending frame', async () => {
    const cb = vi.fn()
    const unsub = subscribeScroll(cb)

    // Trigger a scroll — rAF is scheduled but not yet executed.
    window.dispatchEvent(new Event('scroll'))

    // Verify a rAF is pending before we unsubscribe.
    expect(rafCallbacks.size).toBeGreaterThan(0)

    // Unsubscribe before the microtask queue drains.
    unsub()

    // Now flush microtasks — the rAF callback was cancelled so cb must not fire.
    await new Promise((r) => setTimeout(r, 0))

    expect(cb).not.toHaveBeenCalled()
  })
})

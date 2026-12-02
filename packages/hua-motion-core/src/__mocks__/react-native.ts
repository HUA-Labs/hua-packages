/**
 * Lightweight react-native mock for vitest/JSDOM.
 * Prevents Vite from parsing the real react-native Flow source.
 * Individual tests override via vi.mock('react-native', factory).
 */

class MockAnimatedValue {
  _value: number;
  constructor(value: number) {
    this._value = value;
  }
  setValue(value: number) {
    this._value = value;
  }
}

const noop = () => ({
  start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }),
  stop: () => {},
});

export const Animated = {
  Value: MockAnimatedValue,
  timing: noop,
  spring: noop,
  parallel: noop,
  sequence: noop,
  loop: noop,
  stagger: noop,
};

export const AccessibilityInfo = {
  isReduceMotionEnabled: async () => false,
  addEventListener: () => ({
    remove: () => {},
  }),
};

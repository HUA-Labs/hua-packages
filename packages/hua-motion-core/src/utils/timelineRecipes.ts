import type { MotionStep } from "../hooks/useOrchestration";

type MotionStepCallbacks = Pick<
  MotionStep,
  "onStart" | "onUpdate" | "onComplete" | "onError"
>;

export type TimelineRecipeItem =
  | string
  | ({
      id: string;
      duration?: number;
      delay?: number;
      ease?: MotionStep["ease"];
    } & MotionStepCallbacks);

export interface TimelineRecipeOptions {
  /**
   * Default duration for every generated step.
   *
   * Uses the same unit as `useOrchestration` timeline steps.
   */
  duration?: number;
  /**
   * Initial start offset from the beginning of the timeline.
   */
  delay?: number;
  /**
   * Default easing for every generated step.
   */
  ease?: MotionStep["ease"];
}

export interface SequenceTimelineOptions extends TimelineRecipeOptions {
  /**
   * Offset added after each step before the next step starts.
   */
  gap?: number;
}

export interface StaggerTimelineOptions extends TimelineRecipeOptions {
  /**
   * Offset between item start times.
   */
  staggerDelay?: number;
}

const DEFAULT_DURATION = 0.3;
const DEFAULT_STAGGER_DELAY = 0.08;
const TIMING_PRECISION = 1_000_000_000_000;

function normalizeTiming(value: number): number {
  return Math.round(value * TIMING_PRECISION) / TIMING_PRECISION;
}

function assertFiniteNonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new TypeError(`${name} must be a finite non-negative number.`);
  }
}

function normalizeItem(
  item: TimelineRecipeItem,
  index: number,
  delay: number,
  options: TimelineRecipeOptions,
): MotionStep {
  const source = typeof item === "string" ? { id: item } : item;
  const id = source.id.trim();

  if (!id) {
    throw new TypeError(`timeline item at index ${index} must have an id.`);
  }

  const duration = source.duration ?? options.duration ?? DEFAULT_DURATION;
  const stepDelay = normalizeTiming(source.delay ?? delay);

  assertFiniteNonNegative("duration", duration);
  assertFiniteNonNegative("delay", stepDelay);

  const step: MotionStep = {
    id,
    duration,
    delay: stepDelay,
  };

  const ease = source.ease ?? options.ease;
  if (ease) step.ease = ease;
  if (source.onStart) step.onStart = source.onStart;
  if (source.onUpdate) step.onUpdate = source.onUpdate;
  if (source.onComplete) step.onComplete = source.onComplete;
  if (source.onError) step.onError = source.onError;

  return step;
}

/**
 * Create a sequential `useOrchestration` timeline.
 *
 * The returned steps use absolute delay offsets so each step begins after the
 * previous generated step has finished, plus the optional gap.
 */
export function createSequenceTimeline(
  items: TimelineRecipeItem[],
  options: SequenceTimelineOptions = {},
): MotionStep[] {
  const gap = options.gap ?? 0;
  assertFiniteNonNegative("gap", gap);

  let cursor = options.delay ?? 0;
  assertFiniteNonNegative("delay", cursor);

  return items.map((item, index) => {
    const step = normalizeItem(item, index, cursor, options);
    cursor = normalizeTiming(step.delay! + step.duration + gap);
    return step;
  });
}

/**
 * Create a staggered `useOrchestration` timeline.
 *
 * Each generated step starts at `delay + index * staggerDelay`, allowing steps
 * to overlap when their duration is longer than the stagger interval.
 */
export function createStaggerTimeline(
  items: TimelineRecipeItem[],
  options: StaggerTimelineOptions = {},
): MotionStep[] {
  const startDelay = options.delay ?? 0;
  const staggerDelay = options.staggerDelay ?? DEFAULT_STAGGER_DELAY;

  assertFiniteNonNegative("delay", startDelay);
  assertFiniteNonNegative("staggerDelay", staggerDelay);

  return items.map((item, index) =>
    normalizeItem(
      item,
      index,
      normalizeTiming(startDelay + index * staggerDelay),
      options,
    ),
  );
}

/**
 * Create a parallel `useOrchestration` timeline.
 *
 * Every generated step shares the same default start offset unless an item
 * provides its own explicit delay.
 */
export function createParallelTimeline(
  items: TimelineRecipeItem[],
  options: TimelineRecipeOptions = {},
): MotionStep[] {
  const delay = options.delay ?? 0;
  assertFiniteNonNegative("delay", delay);

  return items.map((item, index) => normalizeItem(item, index, delay, options));
}

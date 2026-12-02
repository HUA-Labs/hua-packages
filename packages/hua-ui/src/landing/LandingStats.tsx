"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { dot } from "@hua-labs/dot";
import { dotCSS } from "@hua-labs/dot/class";
import { Section } from "../components/Section";
import { useLandingTheme } from "./LandingProvider";
import type { LandingStatsProps, LandingStatItem } from "./types";

interface StaggerResult {
  containerRef: React.RefObject<HTMLDivElement | null>;
  styles: React.CSSProperties[];
  isVisible: boolean;
}

interface StaggerOptions {
  count: number;
  staggerDelay?: number;
  duration?: number;
  motionType?: string;
  easing?: string;
}

let useStagger: ((opts: StaggerOptions) => StaggerResult) | undefined;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useStagger = require("@hua-labs/motion-core").useStagger;
} catch {
  // motion-core unavailable
}

// ── Count-up hook ───────────────────────────────

function parseStatValue(value: string): {
  numeric: number | null;
  numericText: string;
  prefix: string;
  suffix: string;
} {
  const match = value.match(/^([^0-9]*)([0-9]+(?:\.[0-9]+)?)(.*)$/);
  const numeric = match ? Number(match[2]) : NaN;
  if (!match || !Number.isFinite(numeric)) {
    return { numeric: null, numericText: "", prefix: "", suffix: value };
  }
  return {
    prefix: match[1],
    numeric,
    numericText: match[2],
    suffix: match[3],
  };
}

function useCountUp(
  target: number,
  isVisible: boolean,
  duration = 1500,
): number {
  const [current, setCurrent] = useState(0);
  const rafRef = useRef<number>(0);

  const animate = useCallback(() => {
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutQuart
      const eased = 1 - Math.pow(1 - progress, 4);
      setCurrent(eased * target);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, [target, duration]);

  useEffect(() => {
    if (!isVisible) return;
    animate();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isVisible, animate]);

  return current;
}

// ── StatItem component ──────────────────────────

function StatItemDisplay({
  item,
  numberSize,
  countUp,
  isVisible,
  style,
}: {
  item: LandingStatItem;
  numberSize: string;
  countUp: boolean;
  isVisible: boolean;
  style?: React.CSSProperties;
}) {
  const {
    numeric,
    numericText,
    prefix: parsedPrefix,
    suffix: parsedSuffix,
  } = parseStatValue(item.value);
  const counted = useCountUp(
    numeric ?? 0,
    countUp && isVisible && numeric !== null,
  );

  const displayPrefix = item.prefix ?? parsedPrefix;
  const displaySuffix = item.suffix ?? parsedSuffix;
  const displayedNumber =
    counted === numeric
      ? numericText
      : Number.isInteger(numeric)
        ? Math.round(counted)
        : counted.toFixed(1);
  const displayValue =
    countUp && numeric !== null
      ? `${displayPrefix}${displayedNumber}${displaySuffix}`
      : item.value;

  return (
    <div style={{ ...dot("text-center"), ...style }}>
      <div style={dot(`font-extrabold stat-number ${numberSize}`)}>
        {displayValue}
      </div>
      <div style={dot("text-muted-foreground mt-2 text-sm sm:text-base")}>
        {item.label}
      </div>
    </div>
  );
}

// ── LandingStats ────────────────────────────────

export function LandingStats({
  items,
  title,
  subtitle,
  countUp: countUpProp,
  numberSize: numberSizeProp,
  sectionProps,
  motion: motionOverride,
  staggerDelay: staggerDelayProp,
  className,
  ...rest
}: LandingStatsProps) {
  const theme = useLandingTheme();
  const countUp = countUpProp ?? theme.stats.countUp;
  const numberSize = numberSizeProp ?? theme.stats.numberSize;
  const staggerDelay = staggerDelayProp ?? theme.stats.staggerDelay;
  const motion = motionOverride
    ? { ...theme.stats.motion, ...motionOverride }
    : theme.stats.motion;

  const header =
    title || subtitle
      ? { title: title ?? "", subtitle, decorator: false }
      : undefined;

  const stagger = useStagger?.({
    count: items.length,
    staggerDelay,
    duration: motion.duration,
    motionType: motion.type as "fadeIn" | "slideUp" | "bounceIn",
    easing: motion.easing,
  });

  const gridCols =
    items.length <= 2
      ? "grid-cols-1 sm:grid-cols-2"
      : items.length <= 3
        ? "grid-cols-1 sm:grid-cols-3"
        : "grid-cols-2 sm:grid-cols-4";
  const grid = dotCSS(`grid gap-8 ${gridCols} lg:gap-12`);

  return (
    <Section
      header={header}
      spacing="lg"
      {...sectionProps}
      dot={className}
      {...rest}
    >
      <div ref={stagger?.containerRef} className={grid.className}>
        {items.map((item, i) => (
          <StatItemDisplay
            key={i}
            item={item}
            numberSize={numberSize}
            countUp={countUp}
            isVisible={stagger?.isVisible ?? true}
            style={stagger?.styles[i]}
          />
        ))}
      </div>
      <style dangerouslySetInnerHTML={{ __html: grid.css }} />
    </Section>
  );
}

"use client";

import React, { useRef, useState, useCallback, useMemo } from "react";
import { mergeStyles } from "../../hooks/useDotMap";
import { dotClass } from "@hua-labs/dot/class";
import { useInlineWebDotStyle } from "../useInlineWebDotStyle";
import { composeRefs } from "../../lib/Slot";
import { joinWebClassNames } from "../../lib/web-classname";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useMotionConfig } from "../../context/MotionConfigContext";

const gapNames = {
  gap: "gap",
  gridGap: "gap",
  rowGap: "rowGap",
  gridRowGap: "rowGap",
  columnGap: "columnGap",
  gridColumnGap: "columnGap",
} as const;
type GapProperty = (typeof gapNames)[keyof typeof gapNames];
const gapProperties = ["gap", "rowGap", "columnGap"] as const;

// Keep the Dot fallback and the caller's CSS declarations in cascade order.
// Missing values emit no declaration. The browser expands opaque shorthands.
function mergeCardStyle(
  base: React.CSSProperties,
  caller?: React.CSSProperties,
) {
  const gaps: React.CSSProperties = {};
  const otherLayers = [base, caller].map((layer) => {
    const other = { ...layer };
    for (const key of Object.keys(other) as (keyof React.CSSProperties)[]) {
      if (key === "all" && other.all) {
        for (const gap of gapProperties) delete gaps[gap];
      }
      if (!Object.prototype.hasOwnProperty.call(gapNames, key)) continue;
      const name = key as keyof typeof gapNames;
      const property = gapNames[name];
      const value = other[name];
      delete other[name];
      if (value == null || value === "") continue;
      delete gaps[property];
      gaps[property] = value;
    }
    return other;
  });
  return { ...mergeStyles(...otherLayers), ...mergeStyles(gaps) };
}

/**
 * TiltCard 컴포넌트의 props / TiltCard component props
 * @property {number} [maxTilt=15] - 최대 기울기 각도 / Maximum tilt angle in degrees
 * @property {number} [perspective=1000] - 원근감 / Perspective value
 * @property {number} [scale=1.02] - 호버시 스케일 / Scale on hover
 * @property {number} [speed=400] - 전환 속도 (ms) / Transition speed in milliseconds
 * @property {boolean} [glare=true] - 글레어 효과 / Glare effect
 * @property {number} [maxGlare=0.3] - 최대 글레어 투명도 / Maximum glare opacity
 * @property {boolean} [reset=true] - 마우스 떠나면 리셋 / Reset on mouse leave
 * @property {string} [dot] - dot utility string for additional styles
 * @property {React.CSSProperties} [style] - inline styles
 */
export interface TiltCardProps extends React.HTMLAttributes<HTMLDivElement> {
  maxTilt?: number;
  perspective?: number;
  scale?: number;
  speed?: number;
  glare?: boolean;
  maxGlare?: number;
  reset?: boolean;
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
  style?: React.CSSProperties;
}

/**
 * TiltCard 컴포넌트 / TiltCard component
 *
 * 마우스 움직임에 따라 3D 틸트 효과를 제공하는 카드 컴포넌트입니다.
 * 제품 카드, 프로필 카드, 갤러리에 적합합니다.
 *
 * Card component that provides 3D tilt effect based on mouse movement.
 * Perfect for product cards, profile cards, and galleries.
 *
 * @component
 * @example
 * <TiltCard dot="bg-white shadow-lg rounded-xl p-6">
 *   <img src="/product.jpg" alt="Product" />
 *   <h3>Premium Product</h3>
 * </TiltCard>
 */
const TiltCard = React.forwardRef<HTMLDivElement, TiltCardProps>(
  (
    {
      children,
      dot: dotProp,
      classDot,
      className,
      maxTilt = 15,
      perspective = 1000,
      scale = 1.02,
      speed = 400,
      glare = true,
      maxGlare = 0.3,
      reset = true,
      style,
      ...props
    },
    ref,
  ) => {
    const cardRef = useRef<HTMLDivElement>(null);
    const combinedRef = useMemo(() => composeRefs(ref, cardRef), [ref]);
    const [transform, setTransform] = useState({
      rotateX: 0,
      rotateY: 0,
      scale: 1,
    });
    const [glarePosition, setGlarePosition] = useState({ x: 50, y: 50 });
    const [isHovered, setIsHovered] = useState(false);
    const prefersReducedMotion = useReducedMotion();
    const { enableAnimations } = useMotionConfig();
    const motionDisabled = prefersReducedMotion || !enableAnimations;

    const handleMouseMove = useCallback(
      (e: React.MouseEvent<HTMLDivElement>) => {
        if (motionDisabled) return;
        if (!cardRef.current) return;

        const rect = cardRef.current.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        // Calculate rotation based on mouse position
        const mouseX = e.clientX - centerX;
        const mouseY = e.clientY - centerY;

        const rotateY = (mouseX / (rect.width / 2)) * maxTilt;
        const rotateX = -(mouseY / (rect.height / 2)) * maxTilt;

        setTransform({
          rotateX,
          rotateY,
          scale,
        });

        // Calculate glare position (0-100%)
        const glareX = ((e.clientX - rect.left) / rect.width) * 100;
        const glareY = ((e.clientY - rect.top) / rect.height) * 100;
        setGlarePosition({ x: glareX, y: glareY });
      },
      [maxTilt, scale, motionDisabled],
    );

    const handleMouseEnter = () => {
      setIsHovered(true);
    };

    const handleMouseLeave = () => {
      setIsHovered(false);
      if (reset) {
        setTransform({
          rotateX: 0,
          rotateY: 0,
          scale: 1,
        });
      }
    };

    const classDotName = useMemo(
      () => (classDot ? dotClass(classDot) : undefined),
      [classDot],
    );

    const host = useInlineWebDotStyle(
      { position: "relative", perspective: `${perspective}px` },
      dotProp,
      joinWebClassNames(classDotName, className),
      style,
      mergeCardStyle,
    );

    // React diffs individual style keys. Keep its initial SSR/hydration group
    // stable and update this one shorthand family together after each change.
    const rootStyle = { ...host.style };
    const gaps = Object.entries(rootStyle).filter(([key]) =>
      gapProperties.includes(key as GapProperty),
    );
    for (const key of gapProperties) delete rootStyle[key];
    const [initialGaps] = useState(() => Object.fromEntries(gaps));
    const applied = useRef({ gaps, reset: style?.all });
    React.useLayoutEffect(() => {
      const node = cardRef.current;
      const previous = applied.current;
      if (
        !node ||
        (previous.reset === style?.all &&
          gaps.length === previous.gaps.length &&
          gaps.every(
            ([key, value], i) =>
              key === previous.gaps[i][0] && value === previous.gaps[i][1],
          ))
      )
        return;
      node.style.removeProperty("gap");
      for (const [key, value] of gaps) {
        node.style[key as GapProperty] =
          typeof value === "number" ? `${value}px` : String(value);
      }
      applied.current = { gaps, reset: style?.all };
    });

    const innerStyle: React.CSSProperties = {
      position: "relative",
      transform: `rotateX(${transform.rotateX}deg) rotateY(${transform.rotateY}deg) scale(${transform.scale})`,
      transition: isHovered ? "none" : `transform ${speed}ms ease-out`,
      transformStyle: "preserve-3d",
    };

    const glareStyle: React.CSSProperties = {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: "inherit",
      background: `linear-gradient(
        ${Math.atan2(glarePosition.y - 50, glarePosition.x - 50) * (180 / Math.PI) + 90}deg,
        rgba(255, 255, 255, ${isHovered ? maxGlare : 0}) 0%,
        transparent 80%
      )`,
      transition: isHovered
        ? "opacity 0.1s ease-out"
        : `opacity ${speed}ms ease-out`,
      pointerEvents: "none",
      opacity: isHovered ? 1 : 0,
    };

    return (
      <div
        ref={combinedRef}
        className={host.className}
        style={{ ...rootStyle, ...initialGaps }}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        {...props}
      >
        <div style={innerStyle}>
          {children}

          {/* Glare effect */}
          {glare && <div style={glareStyle} aria-hidden="true" />}
        </div>
        {host.resources}
      </div>
    );
  },
);

TiltCard.displayName = "TiltCard";

export { TiltCard };

"use client";

import React, { useMemo } from "react";
import { dot } from "@hua-labs/dot";
import { dotCSS } from "@hua-labs/dot/class";
import { mergeStyles } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import { Container } from "../components/Container";
import { AnimatedGradient } from "../components/advanced/AnimatedGradient";
import { useLandingTheme } from "./LandingProvider";
import type { LandingHeroProps, LandingMotionOverride } from "./types";

function resolveMotion(
  themeMotion: Required<LandingMotionOverride>,
  override?: LandingMotionOverride,
): Required<LandingMotionOverride> {
  if (!override) return themeMotion;
  return { ...themeMotion, ...override };
}

function getInitialTransform(type: string): string {
  switch (type) {
    case "slideUp":
      return "translateY(32px)";
    case "slideLeft":
      return "translateX(-32px)";
    case "slideRight":
      return "translateX(32px)";
    case "scaleIn":
      return "scale(0.95)";
    case "bounceIn":
      return "scale(0.75)";
    default:
      return "none";
  }
}

export function LandingHero({
  title,
  subtitle,
  description,
  primaryAction,
  secondaryAction,
  size: sizeProp,
  background: bgProp,
  gradientColors,
  scrollIndicator = false,
  motion: motionOverride,
  dot: dotProp,
  className,
  ...rest
}: LandingHeroProps) {
  const theme = useLandingTheme();
  const size = sizeProp ?? theme.hero.size;
  const bg = bgProp ?? theme.hero.background;
  const motion = resolveMotion(theme.hero.motion, motionOverride);

  const sectionCls = dotCSS(
    `relative overflow-hidden flex items-center justify-center ${size === "full" ? "min-h-screen" : "py-28 sm:py-36"}${bg === "dark" ? " bg-gray-950 text-white" : ""}${dotProp ? ` ${dotProp}` : ""}`,
  );
  const titleCls = dotCSS(
    "text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight mb-6",
  );
  const subtitleCls = dotCSS("text-xl sm:text-2xl text-muted-foreground mb-4");
  const descCls = dotCSS(
    "text-base sm:text-lg text-muted-foreground/80 max-w-2xl mx-auto mb-8",
  );
  const actionsCls = dotCSS(
    "flex flex-col sm:flex-row items-center justify-center gap-4",
  );

  const contentStyle = useMemo<React.CSSProperties>(
    () => ({
      opacity: 0,
      transform: getInitialTransform(motion.type),
      animation: `landing-hero-enter ${motion.duration}ms ${motion.easing} ${motion.delay}ms forwards`,
    }),
    [motion],
  );

  return (
    <section
      {...rest}
      className={joinWebClassNames(sectionCls.className, className)}
    >
      {/* Background layer */}
      {bg === "gradient" && (
        <div
          style={{
            ...dot("absolute inset-0"),
            background:
              "linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 15%, transparent) 0%, color-mix(in srgb, var(--color-accent-foreground) 10%, transparent) 100%)",
          }}
          aria-hidden="true"
        />
      )}
      {bg === "animated-gradient" && (
        <AnimatedGradient
          colors={gradientColors}
          type="mesh"
          dot="absolute inset-0 z-0"
          aria-hidden="true"
        />
      )}
      {bg === "dark" && (
        <div
          style={mergeStyles(dot("absolute inset-0"), {
            background:
              "radial-gradient(ellipse 80% 60% at 50% 40%, rgba(120, 119, 198, 0.08), transparent)",
          })}
          aria-hidden="true"
        />
      )}

      {/* Content */}
      <Container size="lg" padding="none" centered dot="relative z-10 px-6">
        <div
          style={mergeStyles(
            dot("text-center max-w-4xl mx-auto"),
            contentStyle,
          )}
        >
          <h1 className={titleCls.className}>{title}</h1>

          {subtitle && <p className={subtitleCls.className}>{subtitle}</p>}

          {description && <p className={descCls.className}>{description}</p>}

          {(primaryAction || secondaryAction) && (
            <div className={actionsCls.className}>
              {primaryAction}
              {secondaryAction}
            </div>
          )}
        </div>
      </Container>

      {/* Scroll indicator */}
      {scrollIndicator && (
        <div
          style={dot(
            "absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce",
          )}
          aria-hidden="true"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={dot("text-muted-foreground")}
          >
            <path d="M12 5v14M5 12l7 7 7-7" />
          </svg>
        </div>
      )}

      {/* Keyframe injection */}
      <style
        dangerouslySetInnerHTML={{
          __html: `${sectionCls.css}${titleCls.css}${subtitleCls.css}${descCls.css}${actionsCls.css}@keyframes landing-hero-enter{to{opacity:1;transform:none}}`,
        }}
      />
    </section>
  );
}

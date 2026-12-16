"use client";

import {
  controlLabels,
  type LabelOverrides,
  isEnglish,
} from "../control-labels";
import React, { useRef, useState, useCallback, useEffect } from "react";
import { useInlineWebDotStyle } from "../useInlineWebDotStyle";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { resolveDot } from "../../hooks/useDotMap";
import { composeRefs } from "../../lib/Slot";

const controlCopy = {
  region: ["이미지 슬라이더", "Image carousel"],
  select: ["슬라이드 선택", "Choose a slide"],
  previous: ["이전 슬라이드", "Previous slide"],
  next: ["다음 슬라이드", "Next slide"],
  play: ["재생", "Play"],
  pause: ["일시정지", "Pause"],
} as const;

/**
 * Carousel 컴포넌트의 props / Carousel component props
 * @property {boolean} [autoPlay=false] - 자동 재생 / Auto play
 * @property {number} [interval=5000] - 자동 재생 간격 (ms) / Auto play interval
 * @property {boolean} [loop=true] - 무한 루프 / Infinite loop
 * @property {boolean} [pauseOnHover=true] - 호버시 일시정지 / Pause on hover
 * @property {"dots" | "bars" | "numbers" | "none"} [indicators="dots"] - 인디케이터 타입 / Indicator type
 * @property {"bottom" | "top" | "inside-bottom" | "inside-top"} [indicatorPosition="bottom"] - 인디케이터 위치 / Indicator position
 * @property {boolean} [showArrows=true] - 화살표 버튼 표시 / Show arrow buttons
 * @property {"inside" | "outside" | "hidden"} [arrowPosition="inside"] - 화살표 위치 / Arrow position
 * @property {"slide" | "fade" | "scale"} [transition="slide"] - 전환 효과 / Transition effect
 * @property {number} [transitionDuration=500] - 전환 시간 (ms) / Transition duration
 * @property {(index: number) => void} [onSlideChange] - 슬라이드 변경 콜백 / Slide change callback
 * @property {boolean} [showPlayPause=false] - 재생/일시정지 버튼 표시 / Show play/pause button
 * @property {"left" | "right" | "center"} [playPausePosition="right"] - 재생/일시정지 버튼 위치 / Play/pause button position
 */
export interface CarouselProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "children"
> {
  locale?: string;
  labels?: LabelOverrides<typeof controlCopy> & {
    slide?: (slide: number) => string;
  };
  children: React.ReactNode[];
  dot?: string;
  style?: React.CSSProperties;
  autoPlay?: boolean;
  interval?: number;
  loop?: boolean;
  pauseOnHover?: boolean;
  indicators?: "dots" | "bars" | "numbers" | "none";
  indicatorPosition?: "bottom" | "top" | "inside-bottom" | "inside-top";
  showArrows?: boolean;
  arrowPosition?: "inside" | "outside" | "hidden";
  transition?: "slide" | "fade" | "scale";
  transitionDuration?: number;
  onSlideChange?: (index: number) => void;
  showPlayPause?: boolean;
  playPausePosition?: "left" | "right" | "center";
}

/**
 * Carousel 컴포넌트 / Carousel component
 *
 * 슬라이드 캐러셀 컴포넌트입니다.
 * 다양한 인디케이터, 화살표, 전환 효과를 지원합니다.
 *
 * Slide carousel component.
 * Supports various indicators, arrows, and transition effects.
 *
 * @component
 * @example
 * <Carousel autoPlay interval={3000} indicators="bars">
 *   <img src="/slide1.jpg" alt="Slide 1" />
 *   <img src="/slide2.jpg" alt="Slide 2" />
 *   <img src="/slide3.jpg" alt="Slide 3" />
 * </Carousel>
 */
const Carousel = React.forwardRef<HTMLDivElement, CarouselProps>(
  (
    {
      children,
      autoPlay = false,
      interval = 5000,
      loop = true,
      pauseOnHover = true,
      indicators = "dots",
      indicatorPosition = "bottom",
      showArrows = true,
      arrowPosition = "inside",
      transition = "slide",
      transitionDuration = 500,
      onSlideChange,
      showPlayPause = false,
      playPausePosition = "right",
      onFocusCapture,
      locale = "ko-KR",
      labels,
      className,
      style,
      dot: dotProp,
      ...props
    },
    ref,
  ) => {
    const label = controlLabels(controlCopy, locale, labels);
    const slideLabel = (n: number) =>
      labels?.slide?.(n) ??
      (isEnglish(locale) ? `Slide ${n}` : `슬라이드 ${n}`);
    const slideCount = React.Children.count(children);
    const hasClones = transition === "slide" && loop && slideCount > 1;
    const [currentIndex, setCurrentIndex] = useState(() => (hasClones ? 1 : 0));
    const [shape, setShape] = useState({
      count: slideCount,
      cloned: hasClones,
    });
    const [isHovered, setIsHovered] = useState(false);
    const [isManuallyPaused, setIsManuallyPaused] = useState(false);
    const pointerPauseIntent = useRef<boolean | null>(null);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const [noTransition, setNoTransition] = useState(false);
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchEnd, setTouchEnd] = useState<number | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // Normalize before committing changed children/clone topology. Preserve the
    // logical position where possible; an empty carousel has no selected slide.
    if (shape.count !== slideCount || shape.cloned !== hasClones) {
      const previousActual = shape.cloned
        ? currentIndex === 0
          ? shape.count - 1
          : currentIndex === shape.count + 1
            ? 0
            : currentIndex - 1
        : currentIndex;
      const nextActual = Math.max(0, Math.min(previousActual, slideCount - 1));
      setShape({ count: slideCount, cloned: hasClones });
      setCurrentIndex(nextActual + (hasClones ? 1 : 0));
      setIsTransitioning(false);
      setNoTransition(false);
    }

    // Check for reduced motion preference
    const prefersReducedMotion = useReducedMotion();

    // Get actual slide index for display (accounting for cloned slides in loop mode for slide transition)
    const getActualIndex = useCallback(
      (index: number) => {
        if (!hasClones) return index;
        // For slide transition with loop, account for cloned slides
        if (index === 0) return slideCount - 1;
        if (index === slideCount + 1) return 0;
        return index - 1;
      },
      [hasClones, slideCount],
    );

    // Go to specific slide
    const goToSlide = useCallback(
      (index: number) => {
        if (isTransitioning || slideCount <= 1) return;

        let newIndex = index;
        if (!loop) {
          newIndex = Math.max(0, Math.min(index, slideCount - 1));
        } else if (transition !== "slide") {
          // For fade/scale with loop, wrap around without cloned slides
          if (index < 0) {
            newIndex = slideCount - 1;
          } else if (index >= slideCount) {
            newIndex = 0;
          }
        }
        if (hasClones && (transitionDuration <= 0 || prefersReducedMotion)) {
          // An immediate transition needs no clone or delayed loop jump.
          newIndex =
            ((((index - 1) % slideCount) + slideCount) % slideCount) + 1;
        }

        if (newIndex !== currentIndex) {
          // A swipe/automatic move must not leave focus in the outgoing inert slide.
          // Navigation controls keep their own focus; cloned slides never receive it.
          const container = containerRef.current;
          const focused = container?.ownerDocument.activeElement;
          if (
            container &&
            focused &&
            [...container.children].some(
              (slide) =>
                slide.hasAttribute("data-carousel-slide") &&
                slide.contains(focused),
            )
          )
            container.focus({ preventScroll: true });
          setIsTransitioning(transitionDuration > 0 && !prefersReducedMotion);
          setCurrentIndex(newIndex);
          const actualIndex = hasClones
            ? newIndex === 0
              ? slideCount - 1
              : newIndex === slideCount + 1
                ? 0
                : newIndex - 1
            : newIndex;
          onSlideChange?.(actualIndex);
        }
      },
      [
        currentIndex,
        slideCount,
        loop,
        isTransitioning,
        transitionDuration,
        transition,
        onSlideChange,
        hasClones,
        prefersReducedMotion,
      ],
    );

    // A navigation owns its transition through clone normalization. Releasing
    // the gate before the jump would admit a second move outside the slide range.
    useEffect(() => {
      if (!isTransitioning) return;
      const timer = setTimeout(() => {
        if (hasClones) {
          const destination =
            currentIndex === 0
              ? slideCount
              : currentIndex === slideCount + 1
                ? 1
                : null;
          if (destination !== null) {
            setNoTransition(true);
            setCurrentIndex(destination);
          }
        }
        setIsTransitioning(false);
      }, transitionDuration);
      return () => clearTimeout(timer);
    }, [
      isTransitioning,
      currentIndex,
      transitionDuration,
      slideCount,
      hasClones,
    ]);

    useEffect(() => {
      if (!noTransition) return;
      const timer = setTimeout(() => setNoTransition(false), 50);
      return () => clearTimeout(timer);
    }, [noTransition]);

    // Next slide
    const nextSlide = useCallback(() => {
      goToSlide(currentIndex + 1);
    }, [currentIndex, goToSlide]);

    // Previous slide
    const prevSlide = useCallback(() => {
      goToSlide(currentIndex - 1);
    }, [currentIndex, goToSlide]);

    // Toggle play/pause manually
    const togglePlayPause = useCallback((event: React.MouseEvent) => {
      // Pointer focus pauses before click. Preserve the action selected on down;
      // keyboard/AT activation instead uses the current, focus-updated action.
      const intent = pointerPauseIntent.current;
      pointerPauseIntent.current = null;
      setIsManuallyPaused((prev) =>
        event.detail > 0 && intent !== null ? intent : !prev,
      );
    }, []);

    // Auto play
    useEffect(() => {
      if (
        slideCount <= 1 ||
        !autoPlay ||
        (pauseOnHover && isHovered) ||
        isManuallyPaused ||
        prefersReducedMotion
      )
        return;

      const timer = setInterval(nextSlide, interval);
      return () => clearInterval(timer);
    }, [
      autoPlay,
      interval,
      isHovered,
      pauseOnHover,
      isManuallyPaused,
      nextSlide,
      prefersReducedMotion,
      slideCount,
    ]);

    // Touch handlers for swipe
    const handleTouchStart = (e: React.TouchEvent) => {
      setTouchStart(e.targetTouches[0].clientX);
    };

    const handleTouchMove = (e: React.TouchEvent) => {
      setTouchEnd(e.targetTouches[0].clientX);
    };

    const handleTouchEnd = () => {
      if (!touchStart || !touchEnd) return;

      const distance = touchStart - touchEnd;
      const minSwipeDistance = 50;

      if (Math.abs(distance) >= minSwipeDistance) {
        if (distance > 0) {
          nextSlide();
        } else {
          prevSlide();
        }
      }

      setTouchStart(null);
      setTouchEnd(null);
    };

    // Keyboard navigation
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        // Descendant text fields and other widgets own their keyboard behavior.
        if (e.defaultPrevented || e.target !== containerRef.current) return;
        if (e.key === "ArrowLeft") {
          prevSlide();
        } else if (e.key === "ArrowRight") {
          nextSlide();
        }
      };

      const container = containerRef.current;
      container?.addEventListener("keydown", handleKeyDown);
      return () => container?.removeEventListener("keydown", handleKeyDown);
    }, [nextSlide, prevSlide]);

    // Render slides with transition
    const renderSlides = () => {
      const duration =
        prefersReducedMotion || noTransition ? 0 : transitionDuration;
      const actualIndex = getActualIndex(currentIndex);

      switch (transition) {
        case "fade":
          return React.Children.map(children, (child, index) => (
            <div
              key={index}
              data-carousel-slide=""
              inert={index !== actualIndex}
              aria-hidden={index !== actualIndex}
              style={{
                position: index === actualIndex ? "relative" : "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                zIndex: index === actualIndex ? 10 : 0,
                opacity: index === actualIndex ? 1 : 0,
                transition: `opacity ${duration}ms ease-in-out`,
              }}
            >
              {child}
            </div>
          ));

        case "scale":
          return React.Children.map(children, (child, index) => (
            <div
              key={index}
              data-carousel-slide=""
              inert={index !== actualIndex}
              aria-hidden={index !== actualIndex}
              style={{
                position: index === actualIndex ? "relative" : "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                zIndex: index === actualIndex ? 10 : 0,
                opacity: index === actualIndex ? 1 : 0,
                transform: `scale(${index === actualIndex ? 1 : 0.9})`,
                transition: `opacity ${duration}ms ease-in-out, transform ${duration}ms ease-in-out`,
              }}
            >
              {child}
            </div>
          ));

        case "slide":
        default: {
          const childArray = React.Children.toArray(children);
          // For infinite loop: clone last slide at beginning and first slide at end
          const slides = hasClones
            ? [childArray[childArray.length - 1], ...childArray, childArray[0]]
            : childArray;

          return slides.map((child, index) => (
            <div
              key={index}
              data-carousel-slide=""
              inert={
                index !== currentIndex ||
                (hasClones && (index === 0 || index === slides.length - 1))
              }
              aria-hidden={
                index !== currentIndex ||
                (hasClones && (index === 0 || index === slides.length - 1))
              }
              style={{
                position: index === currentIndex ? "relative" : "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                transform: `translateX(${(index - currentIndex) * 100}%)`,
                transition: noTransition
                  ? "none"
                  : `transform ${duration}ms ease-in-out`,
              }}
            >
              {child}
            </div>
          ));
        }
      }
    };

    // Render indicators
    const renderIndicators = () => {
      if (indicators === "none") return null;

      const isInside = indicatorPosition.includes("inside");
      const isTop = indicatorPosition.includes("top");
      const actualIndex = getActualIndex(currentIndex);
      const activeBackground = isInside
        ? "white"
        : "var(--color-foreground, #111827)";
      const inactiveBackground = isInside
        ? "rgba(255,255,255,0.5)"
        : "var(--color-muted-foreground, #6b7280)";

      const indicatorContainerStyle: React.CSSProperties = isInside
        ? {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            ...resolveDot("gap-2"),
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 20,
            ...(isTop
              ? { ...resolveDot("top-4") }
              : { ...resolveDot("bottom-4") }),
          }
        : {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            ...resolveDot("gap-2"),
            ...resolveDot("mt-4"),
            ...(isTop
              ? { order: -1, ...resolveDot("mb-4"), marginTop: 0 }
              : {}),
          };

      // Handle indicator click - go to the correct index accounting for loop mode
      const handleIndicatorClick = (index: number) => {
        if (hasClones) {
          goToSlide(index + 1); // +1 because of cloned first slide (only for slide transition)
        } else {
          goToSlide(index);
        }
      };

      return (
        <div
          style={indicatorContainerStyle}
          role="group"
          aria-label={label("select")}
        >
          {Array.from({ length: slideCount }, (_, index) => {
            const isActive = index === actualIndex;

            switch (indicators) {
              case "bars":
                return (
                  <button
                    type="button"
                    key={index}
                    onClick={() => handleIndicatorClick(index)}
                    style={{
                      ...resolveDot("h-1"),
                      borderRadius: "9999px",
                      transition: "all 300ms",
                      border: "none",
                      cursor: "pointer",
                      width: isActive ? "2rem" : "1rem",
                      backgroundColor: isActive
                        ? activeBackground
                        : inactiveBackground,
                    }}
                    aria-current={isActive ? "true" : undefined}
                    aria-disabled={isActive}
                    aria-label={slideLabel(index + 1)}
                  />
                );

              case "numbers":
                return (
                  <button
                    type="button"
                    key={index}
                    onClick={() => handleIndicatorClick(index)}
                    style={{
                      ...resolveDot("w-8 h-8"),
                      borderRadius: "9999px",
                      fontSize: "0.875rem",
                      fontWeight: 500,
                      transition: "all 300ms",
                      border: "none",
                      cursor: "pointer",
                      backgroundColor: isActive
                        ? activeBackground
                        : isInside
                          ? "rgba(255,255,255,0.3)"
                          : "var(--color-muted, #e5e7eb)",
                      color: isInside
                        ? isActive
                          ? "#111827"
                          : "white"
                        : isActive
                          ? "var(--color-background, #ffffff)"
                          : "var(--color-foreground, #111827)",
                    }}
                    aria-current={isActive ? "true" : undefined}
                    aria-disabled={isActive}
                    aria-label={slideLabel(index + 1)}
                  >
                    {index + 1}
                  </button>
                );

              case "dots":
              default:
                return (
                  <button
                    type="button"
                    key={index}
                    onClick={() => handleIndicatorClick(index)}
                    style={{
                      width: "0.625rem",
                      height: "0.625rem",
                      borderRadius: "9999px",
                      transition: "all 300ms",
                      border: "none",
                      cursor: "pointer",
                      backgroundColor: isActive
                        ? activeBackground
                        : inactiveBackground,
                      transform: isActive ? "scale(1.25)" : "scale(1)",
                    }}
                    aria-current={isActive ? "true" : undefined}
                    aria-disabled={isActive}
                    aria-label={slideLabel(index + 1)}
                  />
                );
            }
          })}
        </div>
      );
    };

    // Render play/pause button
    const renderPlayPause = () => {
      if (!showPlayPause || !autoPlay) return null;

      const isPlaying = !isManuallyPaused;
      const positionMap: Record<string, React.CSSProperties> = {
        left: { ...resolveDot("left-4") },
        center: { left: "50%", transform: "translateX(-50%)" },
        right: { ...resolveDot("right-4") },
      };

      return (
        <button
          type="button"
          onClick={togglePlayPause}
          onPointerDown={(event) => {
            pointerPauseIntent.current =
              event.button === 0 ? !isManuallyPaused : null;
          }}
          onPointerCancel={() => {
            pointerPauseIntent.current = null;
          }}
          style={{
            position: "absolute",
            ...resolveDot("bottom-4"),
            zIndex: 20,
            ...resolveDot("w-8 h-8"),
            borderRadius: "9999px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.8)",
            color: "#1f2937",
            border: "none",
            cursor: "pointer",
            transition: "all 200ms",
            ...positionMap[playPausePosition],
          }}
          aria-label={label(isPlaying ? "pause" : "play")}
        >
          {isPlaying ? (
            <PauseIcon style={{ ...resolveDot("w-4 h-4") }} />
          ) : (
            <PlayIcon style={{ ...resolveDot("w-4 h-4") }} />
          )}
        </button>
      );
    };

    // Render arrows
    const renderArrows = () => {
      if (!showArrows || arrowPosition === "hidden") return null;

      const canGoPrev = slideCount > 1 && (loop || currentIndex > 0);
      const canGoNext =
        slideCount > 1 && (loop || currentIndex < slideCount - 1);

      const arrowBaseStyle: React.CSSProperties = {
        position: "absolute",
        top: "50%",
        transform: "translateY(-50%)",
        zIndex: 20,
        ...resolveDot("w-10 h-10"),
        borderRadius: "9999px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.8)",
        color: "#1f2937",
        border: "none",
        cursor: "pointer",
        transition: "all 200ms",
      };

      const prevLeft = arrowPosition === "outside" ? "-3.5rem" : "1rem";
      const nextRight = arrowPosition === "outside" ? "-3.5rem" : "1rem";

      return (
        <>
          <button
            type="button"
            onClick={prevSlide}
            disabled={!canGoPrev}
            style={{
              ...arrowBaseStyle,
              left: prevLeft,
              opacity: !canGoPrev ? 0.3 : 1,
              cursor: !canGoPrev ? "not-allowed" : "pointer",
            }}
            aria-label={label("previous")}
          >
            <ChevronLeft style={{ ...resolveDot("w-5 h-5") }} />
          </button>
          <button
            type="button"
            onClick={nextSlide}
            disabled={!canGoNext}
            style={{
              ...arrowBaseStyle,
              right: nextRight,
              opacity: !canGoNext ? 0.3 : 1,
              cursor: !canGoNext ? "not-allowed" : "pointer",
            }}
            aria-label={label("next")}
          >
            <ChevronRight style={{ ...resolveDot("w-5 h-5") }} />
          </button>
        </>
      );
    };

    const host = useInlineWebDotStyle(
      {
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        ...(arrowPosition === "outside" ? { padding: "0 4rem" } : {}),
      },
      dotProp,
      className,
      style,
      undefined,
      { gapOwner: true },
    );
    const rootRef = React.useMemo(
      () => composeRefs<HTMLDivElement>(ref, host.ref),
      [ref, host.ref],
    );

    return (
      <div
        ref={rootRef}
        className={host.className}
        style={host.style}
        {...props}
        onFocusCapture={(event) => {
          // Keep content stable after focus leaves too; only explicit play
          // clears this latch. Capture also covers stopped descendant bubbling.
          setIsManuallyPaused(true);
          onFocusCapture?.(event);
        }}
      >
        {host.resources}
        <div
          ref={containerRef}
          style={{
            position: "relative",
            overflow: "hidden",
            width: "100%",
            flex: 1,
            minHeight: 0,
          }}
          // Touch taps synthesize mouseenter without a matching mouseleave.
          onPointerEnter={(event) =>
            setIsHovered(event.pointerType === "mouse")
          }
          onPointerLeave={() => setIsHovered(false)}
          onPointerCancel={() => setIsHovered(false)}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label={label("region")}
        >
          {renderSlides()}
          {renderArrows()}
          {renderPlayPause()}
          {indicatorPosition.includes("inside") && renderIndicators()}
        </div>
        {!indicatorPosition.includes("inside") && renderIndicators()}
      </div>
    );
  },
);

Carousel.displayName = "Carousel";

// Simple icon components
function ChevronLeft({ style }: { style?: React.CSSProperties }) {
  return (
    <svg style={style} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 19l-7-7 7-7"
      />
    </svg>
  );
}

function ChevronRight({ style }: { style?: React.CSSProperties }) {
  return (
    <svg style={style} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 5l7 7-7 7"
      />
    </svg>
  );
}

function PlayIcon({ style }: { style?: React.CSSProperties }) {
  return (
    <svg style={style} fill="currentColor" viewBox="0 0 24 24">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon({ style }: { style?: React.CSSProperties }) {
  return (
    <svg style={style} fill="currentColor" viewBox="0 0 24 24">
      <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
    </svg>
  );
}

export { Carousel };

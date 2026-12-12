"use client";

import React, {
  useRef,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from "react";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { composeRefs } from "../../lib/Slot";

/**
 * TextReveal 컴포넌트의 props / TextReveal component props
 * @property {string} text - 표시할 텍스트 / Text to display
 * @property {string} [revealColor="currentColor"] - 공개된 텍스트 색상 / Revealed text color
 * @property {string} [hiddenColor="rgba(128, 128, 128, 0.3)"] - 숨겨진 텍스트 색상 / Hidden text color
 * @property {number} [threshold=0.5] - 공개 시작 임계값 (0-1) / Reveal threshold (0-1)
 * @property {boolean} [byWord=false] - 단어별 공개 / Reveal by word
 * @property {boolean} [byChar=false] - 글자별 공개 / Reveal by character
 * @property {string} [dot] - dot utility string for additional styles
 * @property {React.CSSProperties} [style] - inline style overrides
 */
interface TextRevealOptions {
  text: string;
  revealColor?: string;
  hiddenColor?: string;
  threshold?: number;
  byWord?: boolean;
  byChar?: boolean;
  dot?: string;
}

export interface TextRevealProps extends TextRevealOptions, React.HTMLAttributes<HTMLDivElement> {
  as?: "div";
}

interface TextRevealHeadingProps extends TextRevealOptions, React.HTMLAttributes<HTMLHeadingElement> {
  as: "h2";
}

interface TextRevealComponent extends React.ForwardRefExoticComponent<
  TextRevealProps & React.RefAttributes<HTMLDivElement>
> {
  (props: TextRevealHeadingProps & React.RefAttributes<HTMLHeadingElement>): React.ReactNode;
  (props: TextRevealProps & React.RefAttributes<HTMLDivElement>): React.ReactNode;
}

/**
 * TextReveal 컴포넌트 / TextReveal component
 *
 * 스크롤에 따라 텍스트가 점진적으로 공개되는 효과를 제공합니다.
 * 히어로 섹션, 스토리텔링 페이지에 적합합니다.
 *
 * Provides a text reveal effect based on scroll position.
 * Perfect for hero sections and storytelling pages.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <TextReveal text="Welcome to the future of design" />
 *
 * @example
 * // 단어별 공개 / Word by word reveal
 * <TextReveal
 *   text="Build amazing products with our platform"
 *   byWord
 *   revealColor="#3b82f6"
 * />
 */
const TextReveal: TextRevealComponent = React.forwardRef<
  HTMLElement,
  TextRevealProps | TextRevealHeadingProps
>(
  (
    {
      as: Tag = "div",
      text,
      dot: dotProp,
      revealColor = "currentColor",
      hiddenColor = "rgba(128, 128, 128, 0.3)",
      threshold = 0.5,
      byWord = false,
      byChar = false,
      style,
      ...props
    },
    ref,
  ) => {
    const containerRef = useRef<HTMLElement>(null);
    const [progress, setProgress] = useState(0);
    const mergedRef = useMemo(() => composeRefs(ref, containerRef), [ref]);

    // Check for reduced motion preference
    const prefersReducedMotion = useReducedMotion();

    const updateProgress = useCallback(() => {
      if (!containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const windowHeight = window.innerHeight;

      // Calculate progress based on element position
      const start = windowHeight * (1 - threshold);
      const end = windowHeight * threshold;
      const elementCenter = rect.top + rect.height / 2;

      // At threshold0.5 the reveal window collapses to the viewport center.
      // Treat its boundary as revealed instead of producing0/0 and invalid CSS.
      if (start === end) {
        setProgress(elementCenter <= end ? 1 : 0);
        return;
      }

      let newProgress = 0;
      if (elementCenter <= start && elementCenter >= end) {
        newProgress = (start - elementCenter) / (start - end);
      } else if (elementCenter < end) {
        newProgress = 1;
      }

      setProgress(Math.max(0, Math.min(1, newProgress)));
    }, [threshold]);

    useEffect(() => {
      if (prefersReducedMotion) {
        setProgress(1);
        return;
      }

      updateProgress();
      let frame = 0;
      const handleScroll = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(updateProgress);
      };
      const observer =
        typeof ResizeObserver === "undefined"
          ? undefined
          : new ResizeObserver(handleScroll);
      if (containerRef.current) observer?.observe(containerRef.current);

      window.addEventListener("scroll", handleScroll, { passive: true });
      window.addEventListener("resize", handleScroll, { passive: true });

      return () => {
        cancelAnimationFrame(frame);
        observer?.disconnect();
        window.removeEventListener("scroll", handleScroll);
        window.removeEventListener("resize", handleScroll);
      };
    }, [Tag, updateProgress, prefersReducedMotion]);

    const containerStyle = useMemo(
      () => mergeStyles({ fontWeight: 500 }, resolveDot(dotProp), style),
      [dotProp, style],
    );

    // Split text based on mode
    const renderText = () => {
      if (byChar) {
        const chars = text.split("");
        return chars.map((char, index) => {
          const charProgress = progress * chars.length;
          const isRevealed = index < charProgress;
          return (
            <span
              key={index}
              style={{
                color: isRevealed ? revealColor : hiddenColor,
                transition: prefersReducedMotion
                  ? "none"
                  : "color 0.1s ease-out",
              }}
            >
              {char}
            </span>
          );
        });
      }

      if (byWord) {
        const words = text.split(" ");
        return words.map((word, index) => {
          const wordProgress = progress * words.length;
          const isRevealed = index < wordProgress;
          return (
            <span key={index}>
              <span
                style={{
                  color: isRevealed ? revealColor : hiddenColor,
                  transition: prefersReducedMotion
                    ? "none"
                    : "color 0.15s ease-out",
                }}
              >
                {word}
              </span>
              {index < words.length - 1 && " "}
            </span>
          );
        });
      }

      // Default: gradient mask reveal
      return (
        <span
          style={{
            backgroundImage: `linear-gradient(90deg, ${revealColor} ${progress * 100}%, ${hiddenColor} ${progress * 100}%)`,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            transition: prefersReducedMotion
              ? "none"
              : "background 0.1s ease-out",
          }}
        >
          {text}
        </span>
      );
    };

    return (
      <Tag ref={mergedRef} style={containerStyle} {...props}>
        {renderText()}
      </Tag>
    );
  },
);

TextReveal.displayName = "TextReveal";

export { TextReveal };

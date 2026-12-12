"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useInlineWebDotStyle } from "../useInlineWebDotStyle";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";

export interface DotNavItem {
  /** 섹션 ID (scroll target) */
  id: string;
  /** 라벨 (호버 시 표시) */
  label?: string;
}

export interface DotNavProps extends React.HTMLAttributes<HTMLElement> {
  /** 섹션 목록 */
  items: DotNavItem[];
  /** Omit to track the window. Pass null while waiting for a scroll region to mount. */
  scrollContainer?: HTMLElement | null;
  /** 위치 @default 'right' */
  position?: "left" | "right";
  /** 활성 도트 스타일 오버라이드 */
  activeDotStyle?: React.CSSProperties;
  /** 비활성 도트 스타일 오버라이드 */
  inactiveDotStyle?: React.CSSProperties;
  /** dot 유틸리티 스트링 (컨테이너) */
  dot?: string;
  style?: React.CSSProperties;
}

// ─── Static style constants ───────────────────────────────────────────────────

const NAV_BASE_STYLE: React.CSSProperties = {
  position: "fixed",
  top: "50%",
  transform: "translateY(-50%)",
  zIndex: "40",
  display: "flex",
  flexDirection: "column",
  ...resolveDot("gap-3"),
};

const NAV_POSITION: Record<"left" | "right", React.CSSProperties> = {
  left: { ...resolveDot("left-4") },
  right: { ...resolveDot("right-4") },
};

const DOT_BASE_STYLE: React.CSSProperties = {
  position: "relative",
  ...resolveDot("w-3 h-3"),
  borderRadius: "9999px",
  border: "none",
  cursor: "pointer",
  padding: 0,
  transition:
    "transform 300ms ease, background-color 300ms ease, opacity 300ms ease",
};

const DOT_ACTIVE_STYLE: React.CSSProperties = {
  backgroundColor: "var(--color-primary, #06b6d4)",
  transform: "scale(1.25)",
};

const DOT_INACTIVE_STYLE: React.CSSProperties = {
  backgroundColor: "var(--color-muted-foreground, #94a3b8)",
  opacity: 0.3,
};

const DOT_INACTIVE_HOVER_STYLE: React.CSSProperties = {
  transform: "scale(1.1)",
  opacity: 0.6,
};

const LABEL_BASE_STYLE: React.CSSProperties = {
  position: "absolute",
  top: "50%",
  transform: "translateY(-50%)",
  whiteSpace: "nowrap",
  ...resolveDot("px-2 py-1"),
  fontSize: "12px",
  ...resolveDot("rounded"),
  backgroundColor: "var(--color-popover, #ffffff)",
  color: "var(--color-popover-foreground, #0f172a)",
  boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)",
  pointerEvents: "none",
  transition: "opacity 200ms ease",
};

// ─── DotButton ────────────────────────────────────────────────────────────────

interface DotButtonProps {
  item: DotNavItem;
  isActive: boolean;
  position: "left" | "right";
  activeDotStyle?: React.CSSProperties;
  inactiveDotStyle?: React.CSSProperties;
  onClick: (id: string) => void;
}

const DotButton = React.memo<DotButtonProps>(
  ({ item, isActive, position, activeDotStyle, inactiveDotStyle, onClick }) => {
    const [isHovered, setIsHovered] = useState(false);

    const dotStyle = useMemo<React.CSSProperties>(() => {
      if (isActive) {
        return mergeStyles(DOT_BASE_STYLE, DOT_ACTIVE_STYLE, activeDotStyle);
      }
      return mergeStyles(
        DOT_BASE_STYLE,
        DOT_INACTIVE_STYLE,
        isHovered ? DOT_INACTIVE_HOVER_STYLE : undefined,
        inactiveDotStyle,
      );
    }, [isActive, isHovered, activeDotStyle, inactiveDotStyle]);

    const labelStyle = useMemo<React.CSSProperties>(() => {
      const positionOffset: React.CSSProperties =
        position === "right"
          ? { right: "100%", ...resolveDot("mr-2") }
          : { left: "100%", ...resolveDot("ml-2") };
      return mergeStyles(LABEL_BASE_STYLE, positionOffset, {
        opacity: isHovered ? 1 : 0,
      });
    }, [position, isHovered]);

    return (
      <button
        type="button"
        style={dotStyle}
        onClick={() => onClick(item.id)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        aria-label={item.label || item.id}
        aria-current={isActive ? "true" : undefined}
      >
        {item.label && <span style={labelStyle}>{item.label}</span>}
      </button>
    );
  },
);
DotButton.displayName = "DotButton";

// ─── DotNav ───────────────────────────────────────────────────────────────────

// DOM rects include ancestor transforms, but scroll offsets and borders do not.
function localYFor(container: HTMLElement) {
  const rect = container.getBoundingClientRect();
  const height = container.offsetHeight;
  const scale = height && rect.height ? rect.height / height : 1;
  const border = container.clientTop;
  return (y: number) => (y - rect.top) / scale - border;
}

/**
 * DotNav - 섹션 도트 네비게이터
 *
 * 포트폴리오/immersive 테마용 고정 위치 네비게이션.
 * 스크롤 위치에 따라 활성 섹션 자동 추적.
 *
 * @example
 * <DotNav items={[{ id: 'hero', label: 'Hero' }, { id: 'about', label: 'About' }]} />
 * <DotNav items={sections} position="left" />
 */
const DotNav = React.forwardRef<HTMLElement, DotNavProps>(
  (
    {
      items,
      scrollContainer,
      position = "right",
      activeDotStyle,
      inactiveDotStyle,
      dot: dotProp,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const [activeIndex, setActiveIndex] = useState(0);

    const findSection = useCallback(
      (id: string) => {
        if (scrollContainer === undefined) return document.getElementById(id);
        return scrollContainer?.querySelector<HTMLElement>(
          `#${CSS.escape(id)}`,
        );
      },
      [scrollContainer],
    );

    const updateActive = useCallback(() => {
      if (scrollContainer === null) return;
      const localY = scrollContainer ? localYFor(scrollContainer) : null;
      const anchor =
        (scrollContainer?.clientHeight ?? window.innerHeight) * 0.3;
      // A short last panel cannot reach the activation line.
      const atEnd =
        scrollContainer &&
        scrollContainer.scrollTop > 0 &&
        scrollContainer.scrollHeight -
          scrollContainer.clientHeight -
          scrollContainer.scrollTop <=
          1;
      let closest = 0;
      let closestDist = Infinity;
      items.forEach((item, i) => {
        const el = findSection(item.id);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const top = localY ? localY(rect.top) : rect.top;
        // A short panel can contain the anchor even when the next start is closer.
        const containsAnchor =
          localY && top <= anchor && anchor < localY(rect.bottom);
        const dist = containsAnchor ? 0 : Math.abs(top - anchor);
        if (atEnd || dist < closestDist) {
          closestDist = dist;
          closest = i;
        }
      });
      setActiveIndex(closest);
    }, [items, scrollContainer, findSection]);

    useEffect(() => {
      if (scrollContainer === null) return;
      const target = scrollContainer ?? window;
      updateActive();
      target.addEventListener("scroll", updateActive, { passive: true });
      window.addEventListener("resize", updateActive);
      const observer =
        scrollContainer && typeof ResizeObserver !== "undefined"
          ? new ResizeObserver(updateActive)
          : undefined;
      if (scrollContainer) observer?.observe(scrollContainer);
      return () => {
        target.removeEventListener("scroll", updateActive);
        window.removeEventListener("resize", updateActive);
        observer?.disconnect();
      };
    }, [scrollContainer, updateActive]);

    const handleClick = useCallback(
      (id: string) => {
        const el = findSection(id);
        if (!el) return;
        const behavior = window.matchMedia?.("(prefers-reduced-motion: reduce)")
          .matches
          ? "instant"
          : "smooth";
        if (scrollContainer) {
          const top =
            scrollContainer.scrollTop +
            localYFor(scrollContainer)(el.getBoundingClientRect().top);
          scrollContainer.scrollTo({ top, behavior });
        } else {
          el.scrollIntoView({ behavior, block: "start" });
        }
      },
      [findSection, scrollContainer],
    );

    const { resources, ...host } = useInlineWebDotStyle(
      mergeStyles(NAV_BASE_STYLE, NAV_POSITION[position]),
      dotProp,
      className,
      style,
    );

    return (
      <nav ref={ref} {...host} aria-label="Section navigation" {...props}>
        {resources}
        {items.map((item, i) => (
          <DotButton
            key={item.id}
            item={item}
            isActive={i === activeIndex}
            position={position}
            activeDotStyle={activeDotStyle}
            inactiveDotStyle={inactiveDotStyle}
            onClick={handleClick}
          />
        ))}
      </nav>
    );
  },
);

DotNav.displayName = "DotNav";

export { DotNav };

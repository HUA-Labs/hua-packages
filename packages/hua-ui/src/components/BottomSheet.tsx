"use client";

import React from "react";
import { createPortal } from "react-dom";
import { dot } from "@hua-labs/dot";
import { useBreakpoint } from "../hooks/useBreakpoint";
import { Box } from "./Box";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { useWebStyleRef } from "../hooks/useWebStyleRef";
import {
  useAccessibleOverlay,
  useBodyScrollLock,
} from "../lib/accessible-overlay";
import { composeRefs } from "../lib/Slot";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { OVERLAY_BACKDROP_DOT } from "../lib/styles/overlay-backdrop";
import { useWebRecipeStyle } from "./web-recipe-style";
import {
  OverlayCloseButton,
  OverlayHeaderCloseContext,
} from "./OverlayCloseButton";

function isPanelTouch(event: React.TouchEvent<HTMLDivElement>) {
  return (
    event.target instanceof Node && event.currentTarget.contains(event.target)
  );
}

/**
 * BottomSheet 컴포넌트의 props / BottomSheet component props
 * @typedef {Object} BottomSheetProps
 * @property {boolean} isOpen - BottomSheet 열림/닫힘 상태 / BottomSheet open/close state
 * @property {() => void} onClose - 닫기 요청 콜백 / Close request callback
 * @property {React.ReactNode} children - BottomSheet 내용 / BottomSheet content
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 * @property {"sm" | "md" | "lg" | "xl" | "full"} [height="md"] - BottomSheet 높이 / BottomSheet height
 * @property {boolean} [showBackdrop=true] - 배경 오버레이 표시 여부 / Show backdrop overlay
 * @property {string} [backdropDot] - 배경 오버레이 dot / Backdrop overlay dot
 * @property {boolean} [closeOnBackdropClick=true] - 배경 클릭 시 닫기 여부 / Close on backdrop click
 * @property {boolean} [closeOnEscape=true] - ESC 키로 닫기 여부 / Close on ESC key
 * @property {boolean} [showDragHandle=true] - 드래그 핸들 표시 여부 / Show drag handle
 * @property {number[]} [snapPoints=[25, 50, 75, 100]] - 스냅 포인트 (퍼센트) / Snap points (percentage)
 * @property {number} [defaultSnap=50] - 기본 스냅 포인트 (퍼센트) / Default snap point (percentage)
 */
export interface BottomSheetProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "children" | "style"
> {
  /** BottomSheet 열림/닫힘 상태 / BottomSheet open/close state */
  isOpen?: boolean;
  /** BottomSheet 닫기 콜백 / BottomSheet close callback */
  onClose?: () => void;
  /** BottomSheet 내용 / BottomSheet content */
  children: React.ReactNode;
  /** dot 유틸리티 스트링 (인라인 스타일로 변환) / dot utility string (converted to inline style) */
  dot?: string;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
  /** BottomSheet 높이 / BottomSheet height */
  height?: "sm" | "md" | "lg" | "xl" | "full";
  /** 배경 오버레이 표시 여부 / Show backdrop overlay */
  showBackdrop?: boolean;
  /** 배경 오버레이 추가 dot 스트링 / Backdrop overlay additional dot string */
  backdropDot?: string;
  /** 배경 클릭 시 닫기 여부 / Close on backdrop click */
  closeOnBackdropClick?: boolean;
  /** ESC 키로 닫기 여부 / Close on ESC key */
  closeOnEscape?: boolean;
  /** 드래그 핸들 표시 여부 / Show drag handle */
  showDragHandle?: boolean;
  /** Explicitly show a surface close button or hide the built-in close controls. */
  closable?: boolean;
  /** Accessible name for the surface close button. */
  closeButtonLabel?: string;
  /** 스냅 포인트 (퍼센트) / Snap points (percentage) */
  snapPoints?: number[];
  /** 기본 스냅 포인트 (퍼센트) / Default snap point (percentage) */
  defaultSnap?: number;
  /** Opt into a body portal with background isolation and contained focus. */
  modal?: boolean;
  /** Associate the launcher with the sheet and explicitly route focus back to it on close. */
  triggerRef?: React.RefObject<HTMLElement | null>;
  /** Prefer this target on open and opt into focus management on a non-modal sheet. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}

/**
 * BottomSheet 컴포넌트 / BottomSheet component
 *
 * 화면 하단에서 올라오는 시트 컴포넌트입니다.
 * 모바일 친화적인 UI를 제공하며, 드래그로 높이를 조절할 수 있습니다.
 * 스냅 포인트를 지원하여 특정 높이에서 멈출 수 있습니다.
 *
 * Sheet component that slides up from the bottom of the screen.
 * Provides mobile-friendly UI and allows height adjustment by dragging.
 * Supports snap points to stop at specific heights.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * const [open, setOpen] = useState(false)
 *
 * <BottomSheet isOpen={open} onClose={() => setOpen(false)}>
 *   <BottomSheetHeader>제목</BottomSheetHeader>
 *   <BottomSheetContent>내용</BottomSheetContent>
 * </BottomSheet>
 *
 * @example
 * // 커스텀 스냅 포인트 / Custom snap points
 * <BottomSheet
 *   isOpen={open}
 *   onClose={() => setOpen(false)}
 *   snapPoints={[30, 60, 90]}
 *   defaultSnap={30}
 * >
 *   <BottomSheetContent>내용</BottomSheetContent>
 * </BottomSheet>
 *
 * @param {BottomSheetProps} props - BottomSheet 컴포넌트의 props / BottomSheet component props
 * @param {React.Ref<HTMLDivElement>} ref - BottomSheet 컨테이너 ref / BottomSheet container ref
 * @returns {JSX.Element} BottomSheet 컴포넌트 / BottomSheet component
 *
 * Consumers must provide aria-label or aria-labelledby for the dialog name.
 * Pass modal to present a blocking sheet with background isolation and contained focus.
 */
const BottomSheet = React.forwardRef<HTMLDivElement, BottomSheetProps>(
  (
    {
      isOpen,
      onClose,
      children,
      dot: dotProp,
      style,
      height = "md",
      showBackdrop = true,
      backdropDot,
      closeOnBackdropClick = true,
      closeOnEscape = true,
      showDragHandle = true,
      closable,
      closeButtonLabel = "Close bottom sheet",
      snapPoints = [25, 50, 75, 100],
      defaultSnap = 50,
      modal = false,
      triggerRef,
      initialFocusRef,
      id,
      onTouchStart: consumerOnTouchStart,
      onTouchMove: consumerOnTouchMove,
      onTouchEnd: consumerOnTouchEnd,
      onTouchCancel: consumerOnTouchCancel,
      ...props
    },
    ref,
  ) => {
    const _isOpen = isOpen ?? false;
    const breakpoint = useBreakpoint(_isOpen && !!dotProp);
    useBodyScrollLock(_isOpen && !modal);
    const handleClose = React.useCallback(() => {
      onClose?.();
    }, [onClose]);

    const [isVisible, setIsVisible] = React.useState(false);
    const [isAnimating, setIsAnimating] = React.useState(false);
    const [currentHeight, setCurrentHeight] = React.useState(defaultSnap);
    const dragStart = React.useRef<{ identifier: number; y: number } | null>(
      null,
    );
    const [dragOffset, setDragOffset] = React.useState<number | null>(null);
    const rootRef = React.useRef<HTMLDivElement>(null);
    const panelRef = React.useRef<HTMLDivElement>(null);
    const combinedRef = React.useMemo(() => composeRefs(ref, panelRef), [ref]);
    const generatedPanelId = React.useId();
    const panelId = id ?? `bottom-sheet-panel-${generatedPanelId}`;
    const prefersReducedMotion = useReducedMotion();
    const { isTopOverlay, isTopOverlayEvent } = useAccessibleOverlay({
      active: _isOpen && isVisible,
      modal,
      manageFocus: modal || Boolean(initialFocusRef || triggerRef),
      focusOnOpen: modal || Boolean(initialFocusRef),
      closeOnEscape,
      onClose: handleClose,
      rootRef,
      panelRef,
      panelId,
      triggerRef,
      initialFocusRef,
    });

    const heightStyles: Record<string, React.CSSProperties> = {
      sm: { height: "16rem" },
      md: { height: "24rem" },
      lg: { height: "32rem" },
      xl: { height: "40rem" },
      full: {},
    };

    React.useEffect(() => {
      if (_isOpen) {
        setIsVisible(true);
        setIsAnimating(true);
        const timer = setTimeout(
          () => setIsAnimating(false),
          prefersReducedMotion ? 0 : 50,
        );
        return () => clearTimeout(timer);
      } else {
        dragStart.current = null;
        setDragOffset(null);
        setIsAnimating(true);
        const timer = setTimeout(
          () => {
            setIsVisible(false);
            setIsAnimating(false);
          },
          prefersReducedMotion ? 0 : 300,
        );
        return () => clearTimeout(timer);
      }
    }, [_isOpen, prefersReducedMotion]);

    const resetDrag = () => {
      dragStart.current = null;
      setDragOffset(null);
    };

    const getDragOffset = (event: React.TouchEvent<HTMLDivElement>) => {
      const start = dragStart.current;
      if (!start || !isPanelTouch(event)) return;
      const touch = Array.from(event.changedTouches).find(
        (changed) => changed.identifier === start.identifier,
      );
      return touch ? touch.clientY - start.y : undefined;
    };

    const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
      // React also bubbles events from nested portals through this handler.
      const touch = event.changedTouches[0];
      if (
        touch &&
        !dragStart.current &&
        isPanelTouch(event) &&
        isTopOverlay()
      ) {
        dragStart.current = { identifier: touch.identifier, y: touch.clientY };
        setDragOffset(0);
      }
      consumerOnTouchStart?.(event);
    };

    const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
      const offset = getDragOffset(event);
      if (offset !== undefined) {
        if (isTopOverlay()) setDragOffset(offset);
        else resetDrag();
      }
      consumerOnTouchMove?.(event);
    };

    const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
      const offset = getDragOffset(event);
      if (offset !== undefined) {
        resetDrag();
        if (isTopOverlay()) {
          const threshold = 100;
          if (offset > threshold) {
            handleClose();
          } else if (offset < -threshold) {
            const next = Math.min(
              ...snapPoints.filter((point) => point > currentHeight),
            );
            if (Number.isFinite(next)) setCurrentHeight(next);
          }
        }
      }
      consumerOnTouchEnd?.(event);
    };

    const handleTouchCancel = (event: React.TouchEvent<HTMLDivElement>) => {
      if (getDragOffset(event) !== undefined) resetDrag();
      consumerOnTouchCancel?.(event);
    };

    if (!isVisible) return null;

    // Backdrop opacity animation
    const backdropOpacity = isAnimating ? (_isOpen ? 1 : 0) : undefined;

    // Sheet transform animation
    const sheetTransform =
      _isOpen && dragOffset !== null
        ? `translateY(${dragOffset}px)`
        : isAnimating
          ? _isOpen
            ? "translateY(0)"
            : "translateY(100%)"
          : undefined;

    const content = (
      <Box
        ref={rootRef}
        dot="fixed inset-0 z-50"
        inert={!_isOpen}
        aria-hidden={!_isOpen || undefined}
      >
        {/* Backdrop */}
        {showBackdrop && (
          <Box
            dot={`absolute ${OVERLAY_BACKDROP_DOT}`}
            style={mergeStyles(
              resolveDot(backdropDot),
              backdropOpacity !== undefined
                ? { opacity: backdropOpacity }
                : undefined,
            )}
            onClick={
              closeOnBackdropClick
                ? (event) => {
                    if (isTopOverlayEvent(event.nativeEvent)) handleClose();
                  }
                : undefined
            }
          />
        )}

        {/* Bottom Sheet */}
        <Box
          ref={combinedRef}
          id={panelId}
          dot="absolute bottom-0 left-0 right-0 bg-background/95 backdrop-blur-xl border-t border-border/50 shadow-2xl rounded-t-lg transition-transform duration-300 ease-out pb-safe"
          style={mergeStyles(
            heightStyles[height],
            height === "full"
              ? {
                  height: `${currentHeight}%`,
                  maxHeight: "100%",
                }
              : undefined,
            sheetTransform ? { transform: sheetTransform } : undefined,
            dotProp ? dot(dotProp, { breakpoint }) : undefined,
            style,
            prefersReducedMotion ? { transitionDuration: "0ms" } : undefined,
          )}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          tabIndex={-1}
          {...props}
          role="dialog"
          aria-modal={modal && _isOpen ? "true" : undefined}
        >
          {/* Drag Handle */}
          {showDragHandle && (
            <Box aria-hidden="true" dot="flex justify-center pt-3 pb-2">
              <Box dot="w-12 h-1.5 bg-muted-foreground/30 rounded-full" />
            </Box>
          )}

          {closable && onClose && (
            <OverlayCloseButton
              label={closeButtonLabel}
              onClose={handleClose}
              floating
            />
          )}
          <OverlayHeaderCloseContext.Provider
            value={closable === undefined ? onClose : null}
          >
            {children}
          </OverlayHeaderCloseContext.Provider>
        </Box>
      </Box>
    );
    return modal && typeof document !== "undefined"
      ? createPortal(content, document.body)
      : content;
  },
);
BottomSheet.displayName = "BottomSheet";

function useBottomSheetPartStyle(
  options: Parameters<typeof useWebRecipeStyle>[0],
  ref: React.ForwardedRef<HTMLDivElement>,
) {
  const web = useWebRecipeStyle({ ...options, variantMode: "style-map" });
  // Preserve the inline defaults and class cascade for existing class-only callers.
  const hasDot = Boolean(options.dot?.trim());
  const style = hasDot ? web.style : mergeStyles(options.base, options.style);
  const styleRef = useWebStyleRef<HTMLDivElement>(style);
  const hostRef = React.useMemo(
    () => composeRefs(ref, styleRef),
    [ref, styleRef],
  );

  return {
    ref: hostRef,
    className: hasDot ? web.className : options.className,
    style,
    resources: hasDot ? web.resources : null,
  };
}

/**
 * BottomSheetHeader 컴포넌트의 props / BottomSheetHeader component props
 * @typedef {Object} BottomSheetHeaderProps
 * @property {React.ReactNode} children - 헤더 내용 / Header content
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 * @property {boolean} [showCloseButton=true] - 닫기 버튼 표시 여부 / Show close button
 * @property {() => void} [onClose] - 닫기 버튼 클릭 콜백 / Close button click callback
 */
interface BottomSheetHeaderProps {
  children: React.ReactNode;
  className?: string;
  /** Dot utilities on this part's div. */
  dot?: string | undefined;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
  showCloseButton?: boolean;
  onClose?: () => void;
  /** Accessible name for the icon-only close button. */
  closeButtonLabel?: string;
}

/**
 * BottomSheetHeader 컴포넌트 / BottomSheetHeader component
 * BottomSheet의 헤더 영역을 표시합니다.
 * Displays the header area of a BottomSheet.
 *
 * @component
 * @param {BottomSheetHeaderProps} props - BottomSheetHeader 컴포넌트의 props / BottomSheetHeader component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} BottomSheetHeader 컴포넌트 / BottomSheetHeader component
 */
const BottomSheetHeader = React.forwardRef<
  HTMLDivElement,
  BottomSheetHeaderProps
>(
  (
    {
      children,
      className,
      dot,
      style,
      showCloseButton = true,
      onClose,
      closeButtonLabel = "Close bottom sheet",
      ...props
    },
    ref,
  ) => {
    const sheetClose = React.useContext(OverlayHeaderCloseContext);
    const close = sheetClose === null ? undefined : (onClose ?? sheetClose);
    const web = useBottomSheetPartStyle(
      {
        part: "bottom-sheet-header",
        base: resolveDot("flex items-center justify-between px-6 py-4"),
        dot,
        style,
        className,
      },
      ref,
    );

    return (
      <div ref={web.ref} className={web.className} style={web.style} {...props}>
        {web.resources}
        <div style={resolveDot("flex-1")}>{children}</div>
        {showCloseButton && close && (
          <OverlayCloseButton label={closeButtonLabel} onClose={close} />
        )}
      </div>
    );
  },
);
BottomSheetHeader.displayName = "BottomSheetHeader";

/**
 * BottomSheetContent 컴포넌트의 props / BottomSheetContent component props
 * @typedef {Object} BottomSheetContentProps
 * @property {React.ReactNode} children - 콘텐츠 / Content
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 */
interface BottomSheetContentProps {
  children: React.ReactNode;
  className?: string;
  /** Dot utilities on this part's div. */
  dot?: string | undefined;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
}

/**
 * BottomSheetContent 컴포넌트 / BottomSheetContent component
 * BottomSheet의 메인 콘텐츠 영역을 표시합니다.
 * Displays the main content area of a BottomSheet.
 *
 * @component
 * @param {BottomSheetContentProps} props - BottomSheetContent 컴포넌트의 props / BottomSheetContent component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} BottomSheetContent 컴포넌트 / BottomSheetContent component
 */
const BottomSheetContent = React.forwardRef<
  HTMLDivElement,
  BottomSheetContentProps
>(({ children, className, dot, style, ...props }, ref) => {
  const web = useBottomSheetPartStyle(
    {
      part: "bottom-sheet-content",
      base: resolveDot("flex-1 px-6 pb-6 overflow-y-auto"),
      dot,
      style,
      className,
    },
    ref,
  );

  return (
    <div ref={web.ref} className={web.className} style={web.style} {...props}>
      {web.resources}
      {children}
    </div>
  );
});
BottomSheetContent.displayName = "BottomSheetContent";

export { BottomSheet, BottomSheetHeader, BottomSheetContent };

"use client";

import React from "react";
import { createPortal } from "react-dom";
import { dot } from "@hua-labs/dot";
import { useBreakpoint } from "../hooks/useBreakpoint";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { composeRefs } from "../lib/Slot";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useAccessibleOverlay } from "../lib/accessible-overlay";
import { Box } from "./Box";
import { OVERLAY_BACKDROP_DOT } from "../lib/styles/overlay-backdrop";
import {
  OverlayCloseButton,
  OverlayHeaderCloseContext,
} from "./OverlayCloseButton";

/**
 * Drawer 컴포넌트의 props / Drawer component props
 * @typedef {Object} DrawerProps
 * @property {boolean} isOpen - Drawer 열림/닫힘 상태 / Drawer open/close state
 * @property {() => void} onClose - Drawer 닫기 콜백 / Drawer close callback
 * @property {React.ReactNode} children - Drawer 내용 / Drawer content
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 * @property {"left" | "right" | "top" | "bottom"} [side="right"] - Drawer 표시 위치 / Drawer display position
 * @property {"sm" | "md" | "lg" | "xl" | "full"} [size="md"] - Drawer 크기 / Drawer size
 * @property {boolean} [showBackdrop=true] - 배경 오버레이 표시 여부 / Show backdrop overlay
 * @property {string} [backdropDot] - 배경 오버레이 추가 dot 스트링 / Backdrop overlay additional dot string
 * @property {boolean} [closeOnBackdropClick=true] - 배경 클릭 시 닫기 여부 / Close on backdrop click
 * @property {boolean} [closeOnEscape=true] - ESC 키로 닫기 여부 / Close on ESC key
 */
export interface DrawerProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "children" | "style"
> {
  /** Drawer 열림/닫힘 상태 / Drawer open/close state */
  isOpen?: boolean;
  /** Drawer 닫기 콜백 / Drawer close callback */
  onClose?: () => void;
  /** Drawer 내용 / Drawer content */
  children: React.ReactNode;
  /** dot 유틸리티 스트링 (인라인 스타일로 변환) / dot utility string (converted to inline style) */
  dot?: string;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
  /** Drawer 표시 위치 / Drawer display position */
  side?: "left" | "right" | "top" | "bottom";
  /** Drawer 크기 / Drawer size */
  size?: "sm" | "md" | "lg" | "xl" | "full";
  /** 배경 오버레이 표시 여부 / Show backdrop overlay */
  showBackdrop?: boolean;
  /** 배경 오버레이 추가 dot 스트링 / Backdrop overlay additional dot string */
  backdropDot?: string;
  /** 배경 클릭 시 닫기 여부 / Close on backdrop click */
  closeOnBackdropClick?: boolean;
  /** ESC 키로 닫기 여부 / Close on ESC key */
  closeOnEscape?: boolean;
  /** Explicitly show a surface close button or hide the built-in close controls. */
  closable?: boolean;
  /** Accessible name for the surface close button. */
  closeButtonLabel?: string;
  /** Whether the drawer contains focus and isolates background content. */
  modal?: boolean;
  /** Trigger that owns aria-controls/aria-expanded and receives returned focus. */
  triggerRef?: React.RefObject<HTMLElement | null>;
  /** Preferred initial focus target inside the drawer. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Drawer 컴포넌트 / Drawer component
 *
 * 사이드에서 슬라이드되는 패널 컴포넌트입니다.
 * Modal과 유사하지만 특정 방향에서 슬라이드되는 애니메이션을 제공합니다.
 * ESC 키로 닫기, 배경 클릭으로 닫기 기능을 지원합니다.
 *
 * Panel component that slides from the side.
 * Similar to Modal but provides slide animation from a specific direction.
 * Supports closing with ESC key and backdrop click.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * const [open, setOpen] = useState(false)
 *
 * <Drawer isOpen={open} onClose={() => setOpen(false)} aria-label="Navigation">
 *   <DrawerHeader>제목</DrawerHeader>
 *   <DrawerContent>내용</DrawerContent>
 *   <DrawerFooter>
 *     <Button onClick={() => setOpen(false)}>닫기</Button>
 *   </DrawerFooter>
 * </Drawer>
 *
 * @example
 * // 왼쪽에서 열기 / Open from left
 * <Drawer
 *   isOpen={open}
 *   onClose={() => setOpen(false)}
 *   aria-label="Sidebar"
 *   side="left"
 *   size="lg"
 * >
 *   <DrawerContent>사이드바 내용</DrawerContent>
 * </Drawer>
 *
 * @param {DrawerProps} props - Drawer 컴포넌트의 props / Drawer component props
 * @param {React.Ref<HTMLDivElement>} ref - Drawer 컨테이너 ref / Drawer container ref
 * @returns {JSX.Element} Drawer 컴포넌트 / Drawer component
 *
 * Consumers must provide aria-label or aria-labelledby for the dialog name.
 * Modal drawers contain focus and isolate the background. Pass modal={false}
 * for a truthful non-modal drawer without those behaviors.
 */
const Drawer = React.forwardRef<HTMLDivElement, DrawerProps>(
  (
    {
      isOpen,
      onClose,
      children,
      dot: dotProp,
      style,
      side = "right",
      size = "md",
      showBackdrop = true,
      backdropDot,
      closeOnBackdropClick = true,
      closeOnEscape = true,
      closable,
      closeButtonLabel = "Close drawer",
      modal = true,
      triggerRef,
      initialFocusRef,
      id,
      ...props
    },
    ref,
  ) => {
    const _isOpen = isOpen ?? false;
    const breakpoint = useBreakpoint(_isOpen && !!dotProp);
    const handleClose = React.useCallback(() => {
      onClose?.();
    }, [onClose]);

    const [isVisible, setIsVisible] = React.useState(false);
    const [isAnimating, setIsAnimating] = React.useState(false);
    const [mounted, setMounted] = React.useState(false);
    const overlayRef = React.useRef<HTMLDivElement>(null);
    const drawerRef = React.useRef<HTMLDivElement>(null);
    const combinedRef = React.useMemo(() => composeRefs(ref, drawerRef), [ref]);
    const generatedPanelId = React.useId();
    const panelId = id ?? `drawer-panel-${generatedPanelId}`;
    const prefersReducedMotion = useReducedMotion();

    React.useEffect(() => {
      setMounted(true);
    }, []);

    React.useEffect(() => {
      if (_isOpen) {
        setIsVisible(true);
        setIsAnimating(true);
        // 애니메이션 시작을 위한 지연
        const timer = setTimeout(
          () => setIsAnimating(false),
          prefersReducedMotion ? 0 : 50,
        );
        return () => clearTimeout(timer);
      } else {
        setIsAnimating(true);
        const timer = setTimeout(
          () => {
            setIsVisible(false);
            setIsAnimating(false);
          },
          prefersReducedMotion ? 0 : 300,
        ); // 애니메이션 완료 후 숨김
        return () => clearTimeout(timer);
      }
    }, [_isOpen, prefersReducedMotion]);

    const { isTopOverlayEvent } = useAccessibleOverlay({
      active: mounted && _isOpen && isVisible,
      modal,
      closeOnEscape,
      onClickAway:
        !modal && showBackdrop && closeOnBackdropClick
          ? handleClose
          : undefined,
      onClose: handleClose,
      panelId,
      rootRef: overlayRef,
      panelRef: drawerRef,
      initialFocusRef,
      triggerRef,
    });

    if (!isVisible) return null;

    const sizeStyles: Record<string, React.CSSProperties> = {
      sm:
        side === "left" || side === "right"
          ? { width: "20rem" }
          : { height: "16rem" },
      md:
        side === "left" || side === "right"
          ? { width: "24rem" }
          : { height: "24rem" },
      lg:
        side === "left" || side === "right"
          ? { width: "28rem" }
          : { height: "32rem" },
      xl:
        side === "left" || side === "right"
          ? { width: "32rem" }
          : { height: "40rem" },
      full:
        side === "left" || side === "right"
          ? { width: "100%" }
          : { height: "100%" },
    };

    const sideStyles: Record<string, React.CSSProperties> = {
      left: { left: 0, top: 0, height: "100%" },
      right: { right: 0, top: 0, height: "100%" },
      top: { top: 0, left: 0, width: "100%" },
      bottom: { bottom: 0, left: 0, width: "100%" },
    };

    // Transform: _isOpen=true -> visible position, _isOpen=false -> hidden position
    const transformStyles: Record<string, React.CSSProperties> = {
      left: { transform: _isOpen ? "translateX(0)" : "translateX(-100%)" },
      right: { transform: _isOpen ? "translateX(0)" : "translateX(100%)" },
      top: { transform: _isOpen ? "translateY(0)" : "translateY(-100%)" },
      bottom: { transform: _isOpen ? "translateY(0)" : "translateY(100%)" },
    };

    // Backdrop opacity animation
    const backdropOpacity = isAnimating ? (_isOpen ? 1 : 0) : undefined;

    const drawerContent = (
      <Box
        ref={overlayRef}
        dot="fixed inset-0 z-50"
        style={modal ? undefined : { pointerEvents: "none" }}
        aria-hidden={_isOpen ? undefined : "true"}
        inert={!_isOpen}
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
              modal ? undefined : { pointerEvents: "none" },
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

        {/* Drawer Content */}
        <Box
          ref={combinedRef}
          id={panelId}
          dot="absolute bg-background/95 backdrop-blur-xl border border-border/50 shadow-2xl transition-transform duration-300 ease-out"
          style={mergeStyles(
            sizeStyles[size],
            sideStyles[side],
            transformStyles[side],
            dotProp ? dot(dotProp, { breakpoint }) : undefined,
            style,
            prefersReducedMotion ? { transitionDuration: "0ms" } : undefined,
            modal ? undefined : { pointerEvents: "auto" },
          )}
          {...props}
          role="dialog"
          aria-modal={modal && _isOpen ? "true" : undefined}
          tabIndex={-1}
        >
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

    if (mounted && typeof document !== "undefined") {
      return createPortal(drawerContent, document.body);
    }
    return null;
  },
);
Drawer.displayName = "Drawer";

/**
 * DrawerHeader 컴포넌트의 props / DrawerHeader component props
 * @typedef {Object} DrawerHeaderProps
 * @property {React.ReactNode} children - 헤더 내용 / Header content
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 * @property {boolean} [showCloseButton=true] - 닫기 버튼 표시 여부 / Show close button
 * @property {() => void} [onClose] - 닫기 버튼 클릭 콜백 / Close button click callback
 */
interface DrawerHeaderProps {
  children: React.ReactNode;
  className?: string;
  dot?: string;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
  showCloseButton?: boolean;
  onClose?: () => void;
  /** Accessible name for the icon-only close button. */
  closeButtonLabel?: string;
}

/**
 * DrawerHeader 컴포넌트 / DrawerHeader component
 * Drawer의 헤더 영역을 표시합니다.
 * Displays the header area of a Drawer.
 *
 * @component
 * @param {DrawerHeaderProps} props - DrawerHeader 컴포넌트의 props / DrawerHeader component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} DrawerHeader 컴포넌트 / DrawerHeader component
 */
const DrawerHeader = React.forwardRef<HTMLDivElement, DrawerHeaderProps>(
  (
    {
      children,
      dot: dotProp,
      style,
      showCloseButton = true,
      onClose,
      closeButtonLabel = "Close drawer",
      ...props
    },
    ref,
  ) => {
    const drawerClose = React.useContext(OverlayHeaderCloseContext);
    const close = drawerClose === null ? undefined : (onClose ?? drawerClose);
    return (
      <div
        ref={ref}
        style={mergeStyles(
          resolveDot(
            "flex items-center justify-between p-6 border-b border-border/50",
          ),
          resolveDot(dotProp),
          style,
        )}
        {...props}
      >
        <div style={resolveDot("flex-1")}>{children}</div>
        {showCloseButton && close && (
          <OverlayCloseButton label={closeButtonLabel} onClose={close} />
        )}
      </div>
    );
  },
);
DrawerHeader.displayName = "DrawerHeader";

/**
 * DrawerContent 컴포넌트의 props / DrawerContent component props
 * @typedef {Object} DrawerContentProps
 * @property {React.ReactNode} children - 콘텐츠 / Content
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 */
interface DrawerContentProps {
  children: React.ReactNode;
  className?: string;
  dot?: string;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
}

/**
 * DrawerContent 컴포넌트 / DrawerContent component
 * Drawer의 메인 콘텐츠 영역을 표시합니다.
 * Displays the main content area of a Drawer.
 *
 * @component
 * @param {DrawerContentProps} props - DrawerContent 컴포넌트의 props / DrawerContent component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} DrawerContent 컴포넌트 / DrawerContent component
 */
const DrawerContent = React.forwardRef<HTMLDivElement, DrawerContentProps>(
  ({ children, dot: dotProp, style, ...props }, ref) => {
    return (
      <div
        ref={ref}
        style={mergeStyles(
          resolveDot("flex-1 p-6 overflow-y-auto"),
          resolveDot(dotProp),
          style,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);
DrawerContent.displayName = "DrawerContent";

/**
 * DrawerFooter 컴포넌트의 props / DrawerFooter component props
 * @typedef {Object} DrawerFooterProps
 * @property {React.ReactNode} children - 푸터 내용 / Footer content
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 */
interface DrawerFooterProps {
  children: React.ReactNode;
  className?: string;
  dot?: string;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
}

/**
 * DrawerFooter 컴포넌트 / DrawerFooter component
 * Drawer의 푸터 영역을 표시합니다. 주로 액션 버튼을 배치합니다.
 * Displays the footer area of a Drawer. Typically used for action buttons.
 *
 * @component
 * @param {DrawerFooterProps} props - DrawerFooter 컴포넌트의 props / DrawerFooter component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} DrawerFooter 컴포넌트 / DrawerFooter component
 */
const DrawerFooter = React.forwardRef<HTMLDivElement, DrawerFooterProps>(
  ({ children, dot: dotProp, style, ...props }, ref) => {
    return (
      <div
        ref={ref}
        style={mergeStyles(
          resolveDot(
            "flex items-center justify-end gap-3 p-6 border-t border-border/50",
          ),
          resolveDot(dotProp),
          style,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);
DrawerFooter.displayName = "DrawerFooter";

export { Drawer, DrawerHeader, DrawerContent, DrawerFooter };

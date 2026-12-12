"use client";

import React from "react";
import { createPortal } from "react-dom";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { composeRefs } from "../lib/Slot";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useAccessibleOverlay } from "../lib/accessible-overlay";
import { EASING_FUNCTIONS } from "../lib/motion/presets";
import { Box } from "./Box";
import { Text } from "./Text";
import { OverlayCloseButton } from "./OverlayCloseButton";
import { OVERLAY_BACKDROP_DOT } from "../lib/styles/overlay-backdrop";
import {
  canUseWebDotRules,
  hasLayerRollback,
  useWebDotStyles,
} from "./DotStyleContext";
import { joinWebClassNames } from "../lib/web-classname";
import { mergeCallerBorderStyle } from "../lib/styles/caller-border";

const PANEL_BORDER_WIDTH = "var(--modal-border-width, 1px)";
const PANEL_BORDER_COLOR = "var(--modal-border, var(--color-border, #bac6ca))";
const PANEL_BORDER = `${PANEL_BORDER_WIDTH} solid ${PANEL_BORDER_COLOR}`;
const PANEL_BORDER_PARTS = [
  ["Width", PANEL_BORDER_WIDTH],
  ["Style", "solid"],
  ["Color", PANEL_BORDER_COLOR],
] as const;
const BORDER_SIDES = ["Top", "Right", "Bottom", "Left"] as const;

/**
 * Modal 컴포넌트의 props / Modal component props
 * @typedef {Object} ModalProps
 * @property {boolean} isOpen - 모달 열림/닫힘 상태 / Modal open/close state
 * @property {() => void} onClose - 모달 닫기 콜백 함수 / Modal close callback function
 * @property {React.ReactNode} children - 모달 내용 / Modal content
 * @property {"sm" | "md" | "lg" | "xl" | "2xl" | "3xl"} [size="md"] - 모달 크기 / Modal size
 * @property {boolean} [closable=true] - 닫기 버튼 표시 여부 / Show close button
 * @property {boolean} [closeOnOverlayClick=true] - 오버레이 클릭 시 닫기 여부 / Close on overlay click
 * @property {string} [title] - 모달 제목 / Modal title
 * @property {string} [description] - 모달 설명 / Modal description
 * @property {boolean} [showBackdrop=true] - 배경 오버레이 표시 여부 / Show backdrop overlay
 * @property {string} [backdropDot] - 배경 오버레이 추가 dot 스트링 / Additional dot string for backdrop
 * @property {boolean} [centered=true] - 모달을 화면 중앙에 배치할지 여부 / Center modal on screen
 * @property {React.CSSProperties} [style] - 전체 화면 루트 스타일 / Fullscreen root style, not the dialog panel
 */
export interface ModalVisualSlotProps {
  dot?: string;
  style?: React.CSSProperties;
  className?: string;
}

// Expand literal border shorthands. An opaque value can supply its own
// multi-value shorthand at runtime, so leave that declaration to the browser.
function panelBorderSides(value: string | number) {
  const text = String(value).trim();
  const singleFunction =
    /^[\w-]+\([^()]*\)$/.test(text) && !/^(?:var|env|attr)\(/i.test(text);
  const parts = singleFunction ? [text] : text.split(/\s+/);
  if (
    parts.length > 4 ||
    (!singleFunction && parts.some((part) => !/^[#\w.+%-]+$/.test(part)))
  ) {
    return;
  }
  const [top, right = top, bottom = top, left = right] = parts;
  return [top, right, bottom, left];
}

function modalCallerClassName(value: unknown): string | undefined {
  if (
    value == null ||
    typeof value === "boolean" ||
    typeof value === "function" ||
    typeof value === "symbol"
  ) {
    return undefined;
  }
  return String(value);
}

function useModalHostStyle(
  defaults: string,
  caller: ModalVisualSlotProps | undefined,
  base?: React.CSSProperties,
) {
  const { dot, className, style } = caller ?? {};
  const web = useWebDotStyles(
    hasLayerRollback(style) ? undefined : dot,
    undefined,
    style,
    "style-map-inline",
  );
  const resolvedDot = resolveDot(dot);
  const inline = mergeStyles(base, resolvedDot, style);
  if (!web.hasDotRules || !web.className) {
    return { dot: defaults, className, style: inline };
  }

  // Preserve the Box's existing default path and keep its CSS below caller Dot.
  const cssDefaults = canUseWebDotRules(defaults, undefined, inline);
  const fallbacks = mergeStyles(
    cssDefaults ? undefined : resolveDot(defaults),
    base,
    resolvedDot,
  );
  const hasPanelBorder = fallbacks.border === PANEL_BORDER;
  if (hasPanelBorder) {
    // Keep the inline cascade against app CSS. Resolve whole base values
    // onto the same sides as the preset before binding conditional values.
    const baseOrder = Object.keys(fallbacks);
    delete fallbacks.border;
    for (const [part, preset] of PANEL_BORDER_PARTS) {
      const whole = `border${part}` as const;
      const baseValue = fallbacks[whole];
      const sides =
        baseValue === undefined
          ? [preset, preset, preset, preset]
          : panelBorderSides(baseValue);
      const explicitWhole = style?.[whole] !== undefined;
      if (sides || explicitWhole) delete fallbacks[whole];
      BORDER_SIDES.forEach((side, index) => {
        const property = `border${side}${part}` as const;
        if (explicitWhole) {
          delete fallbacks[property];
          return;
        }
        if (!sides) return;
        const value =
          baseOrder.indexOf(property) > baseOrder.indexOf(whole)
            ? (fallbacks[property] ?? sides[index])
            : sides[index];
        Object.assign(fallbacks, {
          [property]: `var(--hua-inline-${web.className}-border-${part.toLowerCase()}, ${value})`,
        });
      });
    }
  }
  for (const [property, value] of Object.entries(fallbacks)) {
    if (typeof value === "string" && !property.startsWith("--")) {
      const name = property.replace(
        /[A-Z]/g,
        (letter) => `-${letter.toLowerCase()}`,
      );
      Object.assign(fallbacks, {
        [property]: `var(--hua-inline-${web.className}-${name}, ${value})`,
      });
    }
  }
  return {
    classDot: cssDefaults ? defaults : undefined,
    className: joinWebClassNames(
      web.className,
      modalCallerClassName(className),
    ),
    style: hasPanelBorder
      ? mergeCallerBorderStyle(fallbacks, style)
      : mergeStyles(fallbacks, style),
    resources: web.resources,
  };
}

export interface ModalProps {
  /** 모달 열림/닫힘 상태 / Modal open/close state */
  isOpen: boolean;
  /** 모달 닫기 콜백 함수 / Modal close callback function */
  onClose: () => void;
  /** 모달 내용 / Modal content */
  children: React.ReactNode;
  /** 모달 크기 / Modal size */
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";
  /** 닫기 버튼 표시 여부 / Show close button */
  closable?: boolean;
  /** Accessible name for the icon-only close button. */
  closeButtonLabel?: string;
  /** 오버레이 클릭 시 닫기 여부 / Close on overlay click */
  closeOnOverlayClick?: boolean;
  /** 모달 제목 / Modal title */
  title?: string;
  /** 모달 설명 / Modal description */
  description?: string;
  /** 배경 오버레이 표시 여부 / Show backdrop overlay */
  showBackdrop?: boolean;
  /** 배경 오버레이 추가 dot 스트링 / Additional dot string for backdrop */
  backdropDot?: string;
  /** 모달을 화면 중앙에 배치할지 여부 / Center modal on screen */
  centered?: boolean;
  /** 모달 컨테이너 둥글기 / Modal container border-radius */
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "full";
  /** 모달 그림자 / Modal shadow */
  shadow?: "none" | "sm" | "md" | "lg" | "xl" | "2xl";
  /** Web class applied to the fullscreen root. */
  className?: string;
  /** Fullscreen root utilities, not panel styles. Explicit style wins over dot. */
  dot?: string;
  /** Fullscreen root style. Panel overrides inherit --modal-width,
   * --modal-max-width, --modal-border-width, --modal-bg and --modal-border. */
  style?: React.CSSProperties;
  /** Visual slots preserve the shared dialog, focus and dismissal behavior. */
  slotProps?: Partial<
    Record<"positioner" | "panel" | "content", ModalVisualSlotProps>
  >;
  /** Dialog element id used by an associated trigger. */
  id?: string;
  /** Accessible name used when no visible title is supplied. */
  "aria-label"?: string;
  /** External element that labels a titleless modal. */
  "aria-labelledby"?: string;
  /** External element that describes a modal without description text. */
  "aria-describedby"?: string;
  /** Trigger that owns aria-controls/aria-expanded and receives returned focus. */
  triggerRef?: React.RefObject<HTMLElement | null>;
  /** Preferred initial focus target inside the modal. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /** ESC 키로 닫기 여부 / Close on ESC key */
  closeOnEscape?: boolean;
}

/**
 * Modal 컴포넌트 / Modal component
 *
 * 오버레이와 함께 표시되는 모달 다이얼로그 컴포넌트입니다.
 * ESC 키로 닫기, 오버레이 클릭으로 닫기, 접근성 속성(ARIA)을 지원합니다.
 *
 * Modal dialog component displayed with overlay.
 * Supports closing with ESC key, overlay click, and ARIA accessibility attributes.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * const [isOpen, setIsOpen] = useState(false)
 *
 * <Modal isOpen={isOpen} onClose={() => setIsOpen(false)}>
 *   <p>모달 내용</p>
 * </Modal>
 *
 * @example
 * // 제목과 설명 포함 / With title and description
 * <Modal
 *   isOpen={isOpen}
 *   onClose={() => setIsOpen(false)}
 *   title="확인"
 *   description="이 작업을 계속하시겠습니까?"
 * >
 *   <Button onClick={handleConfirm}>확인</Button>
 * </Modal>
 *
 * @example
 * // 큰 크기 모달 / Large size modal
 * <Modal
 *   isOpen={isOpen}
 *   onClose={() => setIsOpen(false)}
 *   size="xl"
 *   closeOnOverlayClick={false}
 * >
 *   <div>큰 모달 내용</div>
 * </Modal>
 *
 * @param {ModalProps} props - Modal 컴포넌트의 props / Modal component props
 * @param {React.Ref<HTMLDivElement>} ref - 모달 컨테이너 ref / Modal container ref
 * @returns {JSX.Element} Modal 컴포넌트 / Modal component
 */
export const Modal = React.forwardRef<HTMLDivElement, ModalProps>(
  (
    {
      dot: dotProp,
      style,
      className,
      slotProps,
      isOpen,
      onClose,
      children,
      size = "md",
      closable,
      closeButtonLabel = "닫기",
      closeOnOverlayClick = true,
      title,
      description,
      showBackdrop = true,
      backdropDot,
      centered = true,
      rounded = "lg",
      shadow = "2xl",
      id,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      "aria-describedby": ariaDescribedBy,
      triggerRef,
      initialFocusRef,
      closeOnEscape = true,
    },
    ref,
  ) => {
    const _closable = closable ?? true;
    const modalRef = React.useRef<HTMLDivElement>(null);
    const overlayRef = React.useRef<HTMLDivElement>(null);
    const combinedRef = React.useMemo(() => composeRefs(ref, modalRef), [ref]);

    // 모달 외부 클릭으로 닫기
    const handleOverlayClick = (e: React.MouseEvent) => {
      if (
        closeOnOverlayClick &&
        e.target === e.currentTarget &&
        isTopOverlayEvent(e.nativeEvent)
      ) {
        onClose();
      }
    };

    // 모달 크기 스타일 (max-w 기반, 콘텐츠에 맞게 자연스럽게 축소)
    const sizeStyles: Record<string, React.CSSProperties> = {
      sm: { maxWidth: "20rem" }, // 320px
      md: { maxWidth: "24rem" }, // 384px
      lg: { maxWidth: "28rem" }, // 448px
      xl: { maxWidth: "32rem" }, // 512px
      "2xl": { maxWidth: "36rem" }, // 576px
      "3xl": { maxWidth: "42rem" }, // 672px
    };

    // 접근성을 위한 ID 생성
    const generatedTitleId = React.useId();
    const generatedDescId = React.useId();
    const generatedPanelId = React.useId();
    const panelId = id ?? `modal-panel-${generatedPanelId}`;
    const titleId = title ? `modal-title-${generatedTitleId}` : undefined;
    const descriptionId = description
      ? `modal-description-${generatedDescId}`
      : undefined;

    // SSR에서는 document가 없으므로 체크
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => {
      setMounted(true);
    }, []);

    const prefersReducedMotion = useReducedMotion();
    const { isTopOverlayEvent } = useAccessibleOverlay({
      active: mounted && isOpen,
      modal: true,
      closeOnEscape,
      onClose,
      panelId,
      rootRef: overlayRef,
      panelRef: modalRef,
      initialFocusRef,
      triggerRef,
    });

    const { resources: rootRules, ...rootStyle } = useModalHostStyle(
      "fixed inset-0 z-50 overflow-y-auto",
      { dot: dotProp, className, style },
    );
    const { resources: panelRules, ...panelStyle } = useModalHostStyle(
      `relative ${rounded === "none" ? "rounded-none" : rounded === "sm" ? "rounded" : rounded === "full" ? "rounded-full" : `rounded-${rounded}`} ${shadow === "none" ? "shadow-none" : `shadow-${shadow}`} transform transition-all duration-300 ease-out`,
      slotProps?.panel,
      {
        width: "var(--modal-width, auto)",
        maxWidth: `var(--modal-max-width, ${sizeStyles[size].maxWidth})`,
        backgroundColor: "var(--modal-bg, var(--color-card, #ffffff))",
        color: "var(--color-card-foreground, var(--color-foreground, #0a161a))",
        border: PANEL_BORDER,
        animation: prefersReducedMotion
          ? "none"
          : `modalSlideIn 0.3s ${EASING_FUNCTIONS.springy}`,
        transitionDuration: prefersReducedMotion ? "0ms" : undefined,
      },
    );

    const { resources: positionerRules, ...positionerStyle } =
      useModalHostStyle(
        centered
          ? "flex h-full justify-center p-4 items-center"
          : "flex h-full justify-center p-4 items-start pt-16",
        slotProps?.positioner,
        // Keep the header reachable when the added gap makes the panel taller than the viewport.
        centered && title ? { alignItems: "safe center" } : undefined,
      );
    const { resources: contentRules, ...contentStyle } = useModalHostStyle(
      // Let the first block’s top margin collapse with the default header gap.
      title ? "relative z-10 px-6 mt-6 mb-6" : "relative z-10 p-6",
      slotProps?.content,
    );

    if (!isOpen) return null;

    const modalContent = (
      <Box ref={overlayRef} {...rootStyle} onClick={handleOverlayClick}>
        {rootRules}
        {panelRules}
        {positionerRules}
        {contentRules}
        {/* 배경 오버레이 - pointer-events-none으로 클릭이 뒤로 전달됨 */}
        {showBackdrop && (
          <Box
            dot={`fixed ${OVERLAY_BACKDROP_DOT} pointer-events-none`}
            style={backdropDot ? resolveDot(backdropDot) : undefined}
          />
        )}

        {/* 센터링 컨테이너 */}
        <Box {...positionerStyle} onClick={handleOverlayClick}>
          {/* 모달 컨테이너 */}
          {/* Surface works without a reset or private component-vars stylesheet. */}
          <Box
            {...panelStyle}
            ref={combinedRef}
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-label={title ? undefined : ariaLabel}
            aria-labelledby={titleId ?? ariaLabelledBy}
            aria-describedby={descriptionId ?? ariaDescribedBy}
            tabIndex={-1}
          >
            {/* 헤더 */}
            {title && (
              <Box dot="relative z-10 px-6 pt-6 pb-4 border-b border-border/50">
                {/* 타이틀과 닫기 버튼 - 같은 줄, 양쪽 끝 */}
                <Box dot="flex items-center justify-between gap-4 mb-2">
                  <Text
                    as="h2"
                    id={titleId}
                    dot="text-xl font-semibold text-foreground flex-1 min-w-0"
                  >
                    {title}
                  </Text>
                  {/* 닫기 버튼 - 타이틀과 같은 계층의 오른쪽 끝 */}
                  {_closable && (
                    <OverlayCloseButton
                      label={closeButtonLabel}
                      onClose={onClose}
                    />
                  )}
                </Box>
                {/* 설명 - 아래 줄 */}
                {description && (
                  <Text
                    as="p"
                    id={descriptionId}
                    dot="text-sm text-muted-foreground"
                  >
                    {description}
                  </Text>
                )}
              </Box>
            )}

            {/* 타이틀이 없을 때만 별도 닫기 버튼 */}
            {!title && _closable && (
              <OverlayCloseButton
                label={closeButtonLabel}
                onClose={onClose}
                floating
              />
            )}

            {/* 모달 내용 */}
            <Box {...contentStyle}>{children}</Box>
          </Box>
        </Box>
      </Box>
    );

    // 브라우저에서만 createPortal 사용 (SSR 호환)
    if (mounted && typeof document !== "undefined") {
      return createPortal(modalContent, document.body);
    }

    // SSR fallback - 그냥 렌더링 (첫 렌더링에는 보이지 않음)
    return null;
  },
);

Modal.displayName = "Modal";

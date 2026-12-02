"use client";

import React from "react";
import { Icon } from "./Icon";
import { resolveDot } from "../hooks/useDotMap";
import { useWebRecipeStyle } from "./web-recipe-style";

function useAccordionWebStyle(
  part: string,
  tokens: string,
  options?: { dot?: string; style?: React.CSSProperties; className?: string },
) {
  return useWebRecipeStyle({ part, base: resolveDot(tokens), ...options });
}

const AccordionIdContext = React.createContext("");

/**
 * Accordion 컴포넌트의 props / Accordion component props
 * @typedef {Object} AccordionProps
 * @property {React.ReactNode} children - AccordionItem 컴포넌트들 / AccordionItem components
 * @property {string} [dot] - dot 유틸리티 스트링 / dot utility string
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 * @property {"single" | "multiple"} [type="single"] - 단일 또는 다중 아이템 열기 허용 / Allow single or multiple items to be open
 * @property {string | string[]} [defaultValue] - 초기 열린 아이템 값 (비제어 컴포넌트) / Initial open item value (uncontrolled component)
 * @property {string | string[]} [value] - 현재 열린 아이템 값 (제어 컴포넌트) / Current open item value (controlled component)
 * @property {(value: string | string[]) => void} [onValueChange] - 아이템 열림/닫힘 콜백 / Item open/close callback
 * @property {boolean} [collapsible=false] - 단일 모드에서 열린 아이템을 닫을 수 있는지 여부 / Whether open item can be closed in single mode
 */
interface AccordionProps {
  className?: string;
  id?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  children: React.ReactNode;
  /** dot 유틸리티 스트링 (인라인 스타일로 변환) / dot utility string (converted to inline style) */
  dot?: string;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
  type?: "single" | "multiple";
  defaultValue?: string | string[];
  value?: string | string[];
  onValueChange?: (value: string | string[]) => void;
  collapsible?: boolean;
}

/**
 * Accordion 컴포넌트 / Accordion component
 *
 * 접을 수 있는 콘텐츠 섹션을 제공하는 컴포넌트입니다.
 * 키보드 네비게이션(Arrow keys, Home/End)을 지원하며, ARIA 속성을 자동으로 설정합니다.
 *
 * Component that provides collapsible content sections.
 * Supports keyboard navigation (Arrow keys, Home/End) and automatically sets ARIA attributes.
 *
 * @component
 * @example
 * // 기본 사용 (단일 열기) / Basic usage (single open)
 * <Accordion type="single">
 *   <AccordionItem value="item1">
 *     <AccordionTrigger>제목 1</AccordionTrigger>
 *     <AccordionContent>내용 1</AccordionContent>
 *   </AccordionItem>
 *   <AccordionItem value="item2">
 *     <AccordionTrigger>제목 2</AccordionTrigger>
 *     <AccordionContent>내용 2</AccordionContent>
 *   </AccordionItem>
 * </Accordion>
 *
 * @example
 * // 다중 열기 / Multiple open
 * <Accordion type="multiple" defaultValue={["item1", "item2"]}>
 *   <AccordionItem value="item1">
 *     <AccordionTrigger>제목 1</AccordionTrigger>
 *     <AccordionContent>내용 1</AccordionContent>
 *   </AccordionItem>
 * </Accordion>
 *
 * @example
 * // 제어 컴포넌트 / Controlled component
 * const [openItems, setOpenItems] = useState<string[]>([])
 * <Accordion type="multiple" value={openItems} onValueChange={setOpenItems}>
 *   <AccordionItem value="item1">
 *     <AccordionTrigger>제목</AccordionTrigger>
 *     <AccordionContent>내용</AccordionContent>
 *   </AccordionItem>
 * </Accordion>
 *
 * @param {AccordionProps} props - Accordion 컴포넌트의 props / Accordion component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} Accordion 컴포넌트 / Accordion component
 */
const Accordion = React.forwardRef<HTMLDivElement, AccordionProps>(
  (
    {
      children,
      dot,
      style,
      className,
      type = "single",
      defaultValue,
      value,
      onValueChange,
      onKeyDown,
      collapsible = false,
      ...props
    },
    ref,
  ) => {
    const scopeId = React.useId();
    const web = useAccordionWebStyle("accordion", "space-y-2", {
      dot,
      style,
      className,
    });
    const [uncontrolledItems, setOpenItems] = React.useState<string[]>(() =>
      defaultValue === undefined
        ? []
        : Array.isArray(defaultValue)
          ? defaultValue
          : [defaultValue],
    );
    const openItems =
      value === undefined
        ? uncontrolledItems
        : Array.isArray(value)
          ? value
          : [value];

    const handleItemToggle = (itemValue: string) => {
      let newOpenItems: string[];

      if (type === "single") {
        if (openItems.includes(itemValue)) {
          newOpenItems = collapsible ? [] : openItems;
        } else {
          newOpenItems = [itemValue];
        }
      } else {
        if (openItems.includes(itemValue)) {
          newOpenItems = openItems.filter((item) => item !== itemValue);
        } else {
          newOpenItems = [...openItems, itemValue];
        }
      }

      if (value === undefined) setOpenItems(newOpenItems);
      onValueChange?.(
        type === "single" ? (newOpenItems[0] ?? "") : newOpenItems,
      );
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement;
      if (
        !target.hasAttribute("data-accordion-trigger") ||
        target.closest("[data-accordion-root]") !== e.currentTarget
      )
        return;
      const triggers = Array.from(
        e.currentTarget.querySelectorAll<HTMLButtonElement>(
          "button[data-accordion-trigger]",
        ),
      ).filter(
        (trigger) =>
          !trigger.matches(":disabled") &&
          trigger.closest("[data-accordion-root]") === e.currentTarget,
      );
      const currentIndex = triggers.indexOf(target as HTMLButtonElement);
      if (currentIndex === -1) return;

      let newIndex: number;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        newIndex = currentIndex < triggers.length - 1 ? currentIndex + 1 : 0;
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        newIndex = currentIndex > 0 ? currentIndex - 1 : triggers.length - 1;
      } else if (e.key === "Home") {
        e.preventDefault();
        newIndex = 0;
      } else if (e.key === "End") {
        e.preventDefault();
        newIndex = triggers.length - 1;
      } else {
        return;
      }
      triggers[newIndex]?.focus();
    };

    return (
      <AccordionIdContext.Provider value={scopeId}>
        {web.resources}
        <div
          ref={ref}
          className={web.className}
          style={web.style}
          onKeyDown={handleKeyDown}
          {...props}
          data-accordion-root
        >
          {React.Children.map(children, (child) => {
            if (React.isValidElement(child)) {
              return React.cloneElement(child, {
                openItems,
                onToggle: handleItemToggle,
              } as Partial<AccordionItemProps>);
            }
            return child;
          })}
        </div>
      </AccordionIdContext.Provider>
    );
  },
);
Accordion.displayName = "Accordion";

/**
 * AccordionItem 컴포넌트의 props / AccordionItem component props
 * @typedef {Object} AccordionItemProps
 * @property {string} value - 아이템의 고유 값 / Item unique value
 * @property {React.ReactNode} children - AccordionTrigger와 AccordionContent / AccordionTrigger and AccordionContent
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 * @property {boolean} [disabled=false] - 아이템 비활성화 여부 / Item disabled state
 * @property {string[]} [openItems] - 열린 아이템 목록 (Accordion에서 자동 전달) / Open items list (auto-passed from Accordion)
 * @property {(value: string) => void} [onToggle] - 토글 콜백 (Accordion에서 자동 전달) / Toggle callback (auto-passed from Accordion)
 */
interface AccordionItemProps {
  className?: string;
  /** Dot utilities for this part. Explicit style takes precedence. */
  dot?: string;
  value: string;
  children: React.ReactNode;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
  disabled?: boolean;
  openItems?: string[];
  onToggle?: (value: string) => void;
}

/**
 * AccordionItem 컴포넌트 / AccordionItem component
 * 아코디언의 개별 아이템을 감싸는 컨테이너입니다.
 * Container that wraps an individual accordion item.
 *
 * @component
 * @param {AccordionItemProps} props - AccordionItem 컴포넌트의 props / AccordionItem component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} AccordionItem 컴포넌트 / AccordionItem component
 */
const AccordionItem = React.forwardRef<HTMLDivElement, AccordionItemProps>(
  (
    {
      value,
      children,
      dot,
      style,
      className,
      disabled = false,
      openItems = [],
      onToggle,
      ...props
    },
    ref,
  ) => {
    const isOpen = openItems.includes(value);
    const web = useAccordionWebStyle(
      "accordion-item",
      `border border-border/50 rounded-lg overflow-hidden${disabled ? " opacity-50 pointer-events-none" : ""}`,
      { dot, style, className },
    );

    return (
      <>
        {web.resources}
        <div
          ref={ref}
          data-accordion-item
          className={web.className}
          style={web.style}
          {...props}
        >
          {React.Children.map(children, (child) => {
            if (React.isValidElement(child)) {
              return React.cloneElement(child, {
                value,
                isOpen,
                disabled,
                onToggle: () => {
                  if (!disabled) onToggle?.(value);
                },
                "data-accordion-value": value,
              } as Partial<AccordionTriggerProps | AccordionContentProps>);
            }
            return child;
          })}
        </div>
      </>
    );
  },
);
AccordionItem.displayName = "AccordionItem";

interface AccordionTriggerProps extends React.AriaAttributes {
  className?: string;
  /** Dot utilities for this part. Explicit style takes precedence. */
  dot?: string;
  id?: string;
  type?: "button" | "submit" | "reset";
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  children: React.ReactNode;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  value?: string; // Optional: AccordionItem에서 자동으로 전달됨 / Optional: Auto-passed from AccordionItem
  isOpen?: boolean;
  disabled?: boolean;
  onToggle?: () => void;
}

const AccordionTrigger = React.forwardRef<
  HTMLButtonElement,
  AccordionTriggerProps
>(
  (
    {
      children,
      dot,
      style,
      className,
      icon,
      iconPosition = "right",
      value,
      isOpen = false,
      disabled = false,
      onToggle,
      onClick,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const web = useAccordionWebStyle(
      "accordion-trigger",
      "flex w-full items-center justify-between px-6 py-4 text-left font-medium transition-all hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/50 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
      { dot, style, className },
    );
    const body = useAccordionWebStyle(
      "accordion-trigger-inner",
      "flex items-center gap-3 flex-1",
    );
    const label = useAccordionWebStyle("accordion-trigger-label", "flex-1");
    const defaultIcon = (
      <Icon
        name="chevronDown"
        size={20}
        dot={`transition-transform duration-300 ease-out text-muted-foreground${isOpen ? " rotate-180" : ""}`}
      />
    );

    const scopeId = React.useContext(AccordionIdContext);
    const contentId = `accordion-${scopeId}-content-${encodeURIComponent(value ?? "unknown")}`;
    const triggerId = `accordion-${scopeId}-trigger-${encodeURIComponent(value ?? "unknown")}`;

    return (
      <>
        {web.resources}
        {body.resources}
        {label.resources}
        <button
          ref={ref}
          type={type}
          id={triggerId}
          data-accordion-trigger
          data-accordion-value={value}
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={(event) => {
            onClick?.(event);
            if (!event.defaultPrevented && !disabled) onToggle?.();
          }}
          disabled={disabled}
          className={web.className}
          style={web.style}
          {...props}
        >
          <div className={body.className} style={body.style}>
            {iconPosition === "left" && (icon || defaultIcon)}
            <span className={label.className} style={label.style}>
              {children}
            </span>
          </div>
          {iconPosition === "right" && (icon || defaultIcon)}
        </button>
      </>
    );
  },
);
AccordionTrigger.displayName = "AccordionTrigger";

/**
 * AccordionTrigger 컴포넌트 / AccordionTrigger component
 * 아코디언 아이템을 열고 닫는 트리거 버튼입니다.
 * Button that opens and closes an accordion item.
 *
 * @component
 * @param {AccordionTriggerProps} props - AccordionTrigger 컴포넌트의 props / AccordionTrigger component props
 * @param {React.Ref<HTMLButtonElement>} ref - button 요소 ref / button element ref
 * @returns {JSX.Element} AccordionTrigger 컴포넌트 / AccordionTrigger component
 */

/**
 * AccordionContent 컴포넌트의 props
 * @typedef {Object} AccordionContentProps
 * @property {React.ReactNode} children - 콘텐츠
 * @property {React.CSSProperties} [style] - 인라인 스타일
 * @property {boolean} [isOpen] - 열림 상태 (AccordionItem에서 자동 전달)
 * @property {string} [value] - 아이템 값 (AccordionItem에서 자동 전달)
 * @property {string} ['data-accordion-value'] - 아이템 값 (내부 사용)
 */
interface AccordionContentProps {
  className?: string;
  /** Dot utilities for the inner content, where style is also applied. */
  dot?: string;
  children: React.ReactNode;
  /** 인라인 스타일 / Inline style */
  style?: React.CSSProperties;
  isOpen?: boolean;
  value?: string;
  "data-accordion-value"?: string;
}

/**
 * AccordionContent 컴포넌트 / AccordionContent component
 * 아코디언 아이템의 콘텐츠를 표시합니다.
 * Displays the content of an accordion item.
 *
 * @component
 * @param {AccordionContentProps} props - AccordionContent 컴포넌트의 props / AccordionContent component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} AccordionContent 컴포넌트 / AccordionContent component
 */
const AccordionContent = React.forwardRef<
  HTMLDivElement,
  AccordionContentProps
>(
  (
    {
      children,
      dot,
      style,
      className,
      isOpen = false,
      value,
      "data-accordion-value": dataValue,
      ...props
    },
    ref,
  ) => {
    const [height, setHeight] = React.useState(0);
    const contentRef = React.useRef<HTMLDivElement>(null);
    const web = useAccordionWebStyle(
      "accordion-content",
      "overflow-hidden transition-all duration-300 ease-out",
      {
        className,
        style: { height: `${height}px` },
      },
    );
    const body = useAccordionWebStyle(
      "accordion-content-inner",
      "px-6 pt-2 pb-4",
      { dot, style },
    );
    const itemValue = value ?? dataValue ?? "unknown";
    const scopeId = React.useContext(AccordionIdContext);

    React.useEffect(() => {
      const content = contentRef.current;
      if (!isOpen || !content) {
        setHeight(0);
        return;
      }
      let active = true;
      const measure = () => {
        if (active) setHeight(content.scrollHeight);
      };
      measure();
      // Text wrapping, nested expansion and late media can change layout without
      // replacing React children. Observe only this content, never the height we set.
      const observer =
        typeof ResizeObserver === "undefined"
          ? undefined
          : new ResizeObserver(measure);
      observer?.observe(content);
      return () => {
        active = false;
        observer?.disconnect();
      };
    }, [isOpen, children]);

    const triggerId = `accordion-${scopeId}-trigger-${encodeURIComponent(itemValue)}`;
    const contentId = `accordion-${scopeId}-content-${encodeURIComponent(itemValue)}`;

    return (
      <>
        {web.resources}
        {body.resources}
        <div
          ref={ref}
          id={contentId}
          role="region"
          aria-labelledby={triggerId}
          hidden={!isOpen}
          className={web.className}
          style={web.style}
          {...props}
        >
          <div ref={contentRef} className={body.className} style={body.style}>
            {children}
          </div>
        </div>
      </>
    );
  },
);
AccordionContent.displayName = "AccordionContent";

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };

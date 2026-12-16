"use client";

import { useControlFocus } from "./useControlFocus";
import { LoadingMotionStyles, LOADING_SPIN } from "../lib/loading-motion";

import React, { useState, useMemo } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { mergeCallerBorderStyle } from "../lib/styles/caller-border";
import { parse } from "@hua-labs/dot";
import { dotClass } from "@hua-labs/dot/class";
import { ELEVATION_SHADOWS } from "../lib/styles/elevation";
import { Slot } from "../lib/Slot";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { joinWebClassNames } from "../lib/web-classname";
import { useButtonStyles } from "./ButtonStyleContext";
import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";
import {
  buttonVariantRecipe,
  buttonVariantStyles,
  BUTTON_SIZE_RADIUS,
  BUTTON_LINK_STYLE,
  BUTTON_LINK_AUTO_SIZE,
  SR_ONLY,
  VARIANT_EXTRAS,
  VARIANT_HOVER,
  HOVER_TRANSITIONS,
  HOVER_STYLES,
  ACTIVE_STYLES,
  DISABLED_STYLES,
  gradientPresets,
  getFocusRing,
  type HoverEffect,
} from "./Button.variants";

type Variant =
  | "default"
  | "destructive"
  | "outline"
  | "secondary"
  | "ghost"
  | "link"
  | "gradient"
  | "neon"
  | "glass";

type Size = "sm" | "md" | "lg" | "xl" | "icon";
type Rounded = "sm" | "md" | "lg" | "full";
type Shadow = "none" | "sm" | "md" | "lg" | "xl";
type GradientName = "blue" | "purple" | "green" | "orange" | "pink" | "custom";

type CommonProps = {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Screen reader status while loading. Defaults to 로딩 중. */
  loadingLabel?: string;
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  gradient?: GradientName;
  customGradient?: string;
  rounded?: Rounded;
  shadow?: Shadow;
  hover?: HoverEffect;
  fullWidth?: boolean;
  iconOnly?: boolean;
  "aria-label"?: string;
  dot?: string;
  classDot?: string;
  /** Opaque Web class bytes. No Dot parsing or utility conflict resolution. */
  className?: string;
  /** Remove Button-owned visual defaults while preserving semantics and explicit effects. */
  unstyled?: boolean;
  disabled?: boolean;
  asChild?: boolean;
};

type AnchorProps = CommonProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "className"> & {
    href: string;
  };

type NativeButtonProps = CommonProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
    href?: undefined;
  };

export type ButtonProps = AnchorProps | NativeButtonProps;

type AnchorOrButton = HTMLAnchorElement | HTMLButtonElement;

type ButtonSlotProps = React.HTMLAttributes<HTMLElement>;

// Geometry tokens share their inline and CSS semantics. CSS-only utilities
// and variants keep their existing behavior on Button's compatibility path.
const BUTTON_WEB_DOT_PREFIXES = new Set([
  "w",
  "min-w",
  "max-w",
  "h",
  "min-h",
  "max-h",
  "p",
  "px",
  "py",
  "pt",
  "pr",
  "pb",
  "pl",
  "m",
  "mx",
  "my",
  "mt",
  "mr",
  "mb",
  "ml",
  "gap",
  "gap-x",
  "gap-y",
  "rounded",
  "rounded-t",
  "rounded-r",
  "rounded-b",
  "rounded-l",
  "rounded-tl",
  "rounded-tr",
  "rounded-bl",
  "rounded-br",
]);
function isStaticButtonDot(input: string) {
  return parse(input).every(
    ({ prefix, variants }) =>
      !variants.length && BUTTON_WEB_DOT_PREFIXES.has(prefix),
  );
}

/**
 * Button 컴포넌트
 *
 * @example
 * <Button onClick={() => console.log('클릭')}>클릭하세요</Button>
 * <Button variant="destructive" size="lg">삭제</Button>
 * <Button variant="gradient" gradient="purple">그라디언트</Button>
 * <Button href="/about" variant="link">자세히 보기</Button>
 */
const ButtonInner = React.forwardRef<AnchorOrButton, ButtonProps>(
  function ButtonInner(
    {
      variant = buttonVariantRecipe.defaultVariants.variant,
      size: requestedSize,
      loading = false,
      loadingLabel = "로딩 중",
      icon,
      iconPosition = "left",
      gradient = "blue",
      customGradient,
      rounded,
      shadow,
      hover,
      fullWidth,
      iconOnly,
      dot: dotProp,
      classDot: classDotProp,
      className,
      unstyled = false,
      children,
      disabled,
      asChild = false,
      style,
      ...rest
    },
    ref,
  ) {
    const size = requestedSize ?? buttonVariantRecipe.defaultVariants.size;
    const webStyles = useButtonStyles();
    const usesCss = webStyles !== null;
    const usesCssDefaults = usesCss && !unstyled;
    const isDisabled = !!disabled || loading;
    const childArray = asChild ? React.Children.toArray(children) : [];
    const slottableChild =
      childArray.length === 1 &&
      React.isValidElement<ButtonSlotProps>(childArray[0])
        ? childArray[0]
        : null;
    const canUseWebDot =
      usesCssDefaults &&
      !isDisabled &&
      !classDotProp &&
      !className &&
      !slottableChild?.props.className &&
      (!asChild || typeof slottableChild?.type === "string") &&
      // Keep the override and Dot in the same layer for CSS rollback.
      !hasLayerRollback(style) &&
      !hasLayerRollback(slottableChild?.props.style) &&
      !(variant === "gradient" && customGradient);
    const webDotInput = useMemo(
      () =>
        canUseWebDot && dotProp && isStaticButtonDot(dotProp)
          ? dotProp
          : undefined,
      [canUseWebDot, dotProp],
    );
    const webDot = useWebDotStyles(
      webDotInput,
      undefined,
      style,
      "style",
      slottableChild?.props.style,
    );
    const usesWebDot = Boolean(webDotInput && webDot.enabled);
    const focus = useControlFocus();
    const isFocused = focus.visible;
    const cssAttributes = usesCssDefaults
      ? {
          "data-hua-button-theme": webStyles?.themeId,
          "data-hua-button-variant": variant,
          "data-hua-button-pointer": focus.pointer ? "" : undefined,
          "data-hua-button-size": size,
          "data-hua-button-auto-size":
            variant === "link" && !requestedSize ? "" : undefined,
          "data-hua-button-rounded": rounded,
          "data-hua-button-shadow": shadow,
          "data-hua-button-gradient":
            variant === "gradient" && gradient !== "blue"
              ? gradient
              : undefined,
          "data-hua-button-hover": hover === "none" ? undefined : hover,
          "data-hua-button-full-width": fullWidth ? "" : undefined,
          "data-hua-button-disabled": isDisabled ? "" : undefined,
        }
      : { "data-hua-button-theme": webStyles?.themeId };
    const reduced = useReducedMotion();
    const effectiveHover: HoverEffect = reduced ? "none" : (hover ?? "none");
    const classDotName = useMemo(
      () => (classDotProp ? dotClass(classDotProp) : undefined),
      [classDotProp],
    );
    const composedClassName = useMemo(
      () =>
        joinWebClassNames(
          usesCssDefaults ? "hua-button" : undefined,
          classDotName,
          webDot.className,
          className,
        ),
      [usesCssDefaults, classDotName, webDot.className, className],
    );

    const [isHovered, setIsHovered] = useState(false);
    const [isActive, setIsActive] = useState(false);
    const explicitDotStyle = useMemo(
      () => (usesWebDot ? undefined : resolveDot(dotProp)),
      [usesWebDot, dotProp, webDot.configVersion],
    );

    React.useEffect(() => {
      if (isDisabled) {
        setIsHovered(false);
        setIsActive(false);
      }
    }, [isDisabled]);

    const baseStyle = useMemo(() => {
      if (usesCssDefaults) {
        return variant === "gradient" && customGradient
          ? { backgroundImage: customGradient }
          : {};
      }

      if (unstyled) {
        const requestedTransition = hover
          ? { transition: HOVER_TRANSITIONS[effectiveHover] }
          : undefined;
        const requestedGpuHint: React.CSSProperties | undefined =
          hover &&
          (effectiveHover === "springy" ||
            effectiveHover === "scale" ||
            effectiveHover === "slide")
            ? { willChange: "transform" }
            : undefined;

        return mergeStyles(requestedTransition, requestedGpuHint);
      }

      const variantBase = buttonVariantStyles({
        variant,
        size,
        rounded: rounded ?? "md",
        shadow: "none",
        fullWidth: fullWidth ?? false,
      });

      const extras = VARIANT_EXTRAS[variant];

      const gradientStyle: React.CSSProperties | undefined =
        variant === "gradient"
          ? {
              backgroundImage:
                customGradient ||
                gradientPresets[gradient] ||
                gradientPresets.blue,
            }
          : undefined;

      const transitionStyle: React.CSSProperties = {
        transition: HOVER_TRANSITIONS[effectiveHover],
      };

      const gpuHint: React.CSSProperties | undefined =
        effectiveHover === "springy" ||
        effectiveHover === "scale" ||
        effectiveHover === "slide"
          ? { willChange: "transform" }
          : undefined;

      return mergeStyles(
        variantBase as React.CSSProperties,
        extras,
        { boxShadow: ELEVATION_SHADOWS[shadow ?? "none"] },
        rounded === undefined
          ? { borderRadius: BUTTON_SIZE_RADIUS[size] }
          : undefined,
        variant === "link"
          ? {
              display: requestedSize || fullWidth ? "inline-flex" : "inline",
              ...BUTTON_LINK_STYLE,
              ...(!requestedSize ? BUTTON_LINK_AUTO_SIZE : undefined),
              ...(rounded === undefined ? { borderRadius: 0 } : {}),
            }
          : undefined,
        gradientStyle,
        transitionStyle,
        gpuHint,
      );
    }, [
      variant,
      size,
      requestedSize,
      rounded,
      shadow,
      fullWidth,
      gradient,
      customGradient,
      effectiveHover,
      unstyled,
      hover,
      usesCssDefaults,
    ]);

    const computedStyle = useMemo(() => {
      if (usesCssDefaults) {
        // The provider can mount before its stylesheet. Suppress the UA
        // outline only on a plain pointer-focused button. Caller classes and
        // slotted children keep CSS ownership even during stylesheet loading.
        const pointerStyle =
          focus.pointer &&
          !isDisabled &&
          !asChild &&
          composedClassName === "hua-button"
            ? { outline: "none" }
            : undefined;
        const merged = mergeCallerBorderStyle(
          mergeStyles(baseStyle, pointerStyle, explicitDotStyle),
          style,
        );
        if (isDisabled) {
          if (merged.opacity !== undefined)
            merged.opacity = DISABLED_STYLES.opacity;
          if (merged.pointerEvents !== undefined)
            merged.pointerEvents = DISABLED_STYLES.pointerEvents;
        }
        return merged;
      }

      if (isDisabled && !unstyled)
        return mergeStyles(
          mergeCallerBorderStyle(
            mergeStyles(baseStyle, explicitDotStyle),
            style,
          ),
          DISABLED_STYLES,
        );

      let result =
        focus.pointer && !unstyled
          ? mergeStyles(baseStyle, { outline: "none" })
          : baseStyle;

      if (isFocused && !unstyled) {
        result = mergeStyles(result, getFocusRing(variant));
      }

      if (!isDisabled && isActive) {
        result = mergeStyles(
          result,
          unstyled ? undefined : VARIANT_HOVER[variant],
          ACTIVE_STYLES[effectiveHover],
        );
      } else if (!isDisabled && isHovered) {
        result = mergeStyles(
          result,
          unstyled ? undefined : VARIANT_HOVER[variant],
          HOVER_STYLES[effectiveHover],
        );
      }

      // Caller dot/style owns the final presentation layer in every host mode.
      return mergeCallerBorderStyle(
        mergeStyles(result, explicitDotStyle),
        style,
      );
    }, [
      baseStyle,
      isDisabled,
      isHovered,
      isActive,
      isFocused,
      focus.pointer,
      asChild,
      composedClassName,
      variant,
      effectiveHover,
      unstyled,
      explicitDotStyle,
      style,
      usesCssDefaults,
    ]);

    const interactionProps = rest as React.HTMLAttributes<HTMLElement>;
    const handleMouseEnter: React.MouseEventHandler<AnchorOrButton> = (
      event,
    ) => {
      if (!usesCssDefaults && !isDisabled) setIsHovered(true);
      interactionProps.onMouseEnter?.(event);
    };
    const handleMouseLeave: React.MouseEventHandler<AnchorOrButton> = (
      event,
    ) => {
      setIsHovered(false);
      setIsActive(false);
      interactionProps.onMouseLeave?.(event);
    };
    const handleMouseDown: React.MouseEventHandler<AnchorOrButton> = (
      event,
    ) => {
      if (!usesCssDefaults && !isDisabled) setIsActive(true);
      interactionProps.onMouseDown?.(event);
    };
    const handleMouseUp: React.MouseEventHandler<AnchorOrButton> = (event) => {
      setIsActive(false);
      interactionProps.onMouseUp?.(event);
    };
    const handleFocus: React.FocusEventHandler<AnchorOrButton> = (event) => {
      focus.enter(event);
      interactionProps.onFocus?.(event);
    };
    const handleBlur: React.FocusEventHandler<AnchorOrButton> = (event) => {
      focus.leave();
      interactionProps.onBlur?.(event);
    };

    const Spinner = (
      <span
        data-hua-icon-only={usesCss && iconOnly ? "" : undefined}
        role="status"
        aria-live="polite"
        className={usesCss ? "hua-button__spinner" : undefined}
        style={
          usesCss
            ? undefined
            : {
                ...(!iconOnly && { marginLeft: "-4px", ...resolveDot("mr-2") }),
                display: "inline-flex",
              }
        }
      >
        {!usesCss && <LoadingMotionStyles />}
        <svg
          data-hua-loading-motion=""
          style={
            usesCss
              ? undefined
              : { animation: LOADING_SPIN, height: "16px", width: "16px" }
          }
          viewBox="0 0 24 24"
          fill="none"
        >
          <circle
            style={usesCss ? undefined : { opacity: 0.25 }}
            opacity={usesCss ? 0.25 : undefined}
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            style={usesCss ? undefined : { opacity: 0.75 }}
            opacity={usesCss ? 0.75 : undefined}
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
        <span
          className={usesCss ? "hua-button__sr-only" : undefined}
          style={usesCss ? undefined : SR_ONLY}
        >
          {loadingLabel}
        </span>
      </span>
    );

    const adornment = !loading && icon && (
      <span
        className={
          usesCss
            ? iconOnly
              ? "hua-button__icon-only"
              : `hua-button__icon-${iconPosition}`
            : undefined
        }
        style={
          usesCss
            ? undefined
            : iconOnly
              ? { display: "inline-flex" }
              : resolveDot(iconPosition === "left" ? "mr-2" : "ml-2")
        }
      >
        {icon}
      </span>
    );

    const content =
      loading && iconOnly ? (
        Spinner
      ) : (
        <>
          {loading && Spinner}
          {iconPosition === "left" && adornment}
          {slottableChild ? slottableChild.props.children : children}
          {iconPosition === "right" && adornment}
        </>
      );

    if (
      iconOnly &&
      !("aria-label" in rest) &&
      process.env.NODE_ENV !== "production"
    ) {
      console.warn("[Button] iconOnly 사용 시 aria-label을 제공하세요.");
    }

    // asChild: Slot을 사용하여 자식 요소에 props 병합
    if (asChild) {
      const guardedChildProps = {
        ...(loading ? { "aria-busy": true } : {}),
        ...(isDisabled ? { "aria-disabled": true, tabIndex: -1 } : {}),
      };
      const hasAdornment = loading || Boolean(icon);
      const guardedChild = slottableChild
        ? hasAdornment
          ? React.cloneElement(slottableChild, guardedChildProps, content)
          : isDisabled
            ? React.cloneElement(slottableChild, guardedChildProps)
            : slottableChild
        : children;
      const slotOnClick = (rest as React.HTMLAttributes<HTMLElement>).onClick;
      const slotOnClickCapture = (rest as React.HTMLAttributes<HTMLElement>)
        .onClickCapture;
      const handleSlotClick: React.MouseEventHandler<HTMLElement> = (event) => {
        if (isDisabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        slotOnClick?.(event);
      };
      const handleSlotClickCapture: React.MouseEventHandler<HTMLElement> = (
        event,
      ) => {
        if (isDisabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        slotOnClickCapture?.(event);
      };

      return (
        <>
          {webDot.resources}
          <Slot
            ref={ref}
            {...rest}
            {...cssAttributes}
            className={composedClassName}
            style={computedStyle}
            {...(loading ? { "aria-busy": true } : {})}
            {...(isDisabled ? { "aria-disabled": true, tabIndex: -1 } : {})}
            onClickCapture={handleSlotClickCapture}
            onClick={handleSlotClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onFocus={handleFocus}
            onBlur={handleBlur}
          >
            {guardedChild}
          </Slot>
        </>
      );
    }

    // 앵커 모드
    if ("href" in rest && rest.href) {
      const {
        onClick,
        onClickCapture,
        target,
        rel,
        href,
        onFocus: _onFocusProp,
        onBlur: _onBlurProp,
        ...anchorProps
      } = rest as AnchorProps;

      const handleAnchorClick: React.MouseEventHandler<HTMLAnchorElement> = (
        e,
      ) => {
        if (isDisabled) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        onClick?.(e);
      };
      const handleAnchorClickCapture: React.MouseEventHandler<
        HTMLAnchorElement
      > = (event) => {
        if (isDisabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClickCapture?.(event);
      };

      return (
        <>
          {webDot.resources}
          <a
            {...anchorProps}
            {...cssAttributes}
            ref={ref as React.Ref<HTMLAnchorElement>}
            href={href}
            className={composedClassName}
            style={computedStyle}
            onClickCapture={handleAnchorClickCapture}
            onClick={handleAnchorClick}
            {...(loading ? { "aria-busy": true } : {})}
            aria-disabled={isDisabled || undefined}
            tabIndex={isDisabled ? -1 : anchorProps.tabIndex}
            target={target}
            rel={target === "_blank" ? (rel ?? "noopener noreferrer") : rel}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onFocus={handleFocus}
            onBlur={handleBlur}
          >
            {content}
          </a>
        </>
      );
    }

    // 버튼 모드
    const {
      onFocus: _onFocusProp,
      onBlur: _onBlurProp,
      type = "button",
      ...btnProps
    } = rest as NativeButtonProps;

    return (
      <>
        {webDot.resources}
        <button
          {...btnProps}
          {...cssAttributes}
          ref={ref as React.Ref<HTMLButtonElement>}
          className={composedClassName}
          style={computedStyle}
          type={type}
          disabled={isDisabled}
          {...(loading ? { "aria-busy": true } : {})}
          aria-disabled={isDisabled || undefined}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onFocus={handleFocus}
          onBlur={handleBlur}
        >
          {content}
        </button>
      </>
    );
  },
);

ButtonInner.displayName = "Button";

export const Button = ButtonInner;

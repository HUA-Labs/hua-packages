"use client";

import React, { useMemo, useState, useCallback } from "react";
import { useDotMap, mergeStyles } from "../hooks/useDotMap";
import { dotClass } from "@hua-labs/dot/class";
import { Slot, composeRefs } from "../lib/Slot";
import { TRANSITIONS } from "../lib/styles/transition";
import { joinWebClassNames } from "../lib/web-classname";
import { useWebStyleRef } from "../hooks/useWebStyleRef";
import { useWebDotStyles } from "./DotStyleContext";

export interface PressableProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "className"
> {
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
  /** Opaque Web class bytes. No Dot parsing or utility conflict resolution. */
  className?: string;
  /** Remove Pressable-owned visual defaults while preserving interaction semantics. */
  unstyled?: boolean;
  asChild?: boolean;
  /**
   * Disable the component-owned 44 × 44 px minimum below `sm`; natural size
   * at `sm` and above. Use when the enclosing layout already supplies the
   * intended target size.
   */
  disableMinTouch?: boolean;
}

const Pressable = React.forwardRef<HTMLButtonElement, PressableProps>(
  (
    {
      dot: dotProp,
      classDot,
      className,
      unstyled = false,
      style,
      asChild = false,
      disabled,
      disableMinTouch = false,
      children,
      onMouseDown,
      onMouseUp,
      onMouseEnter: onMouseEnterProp,
      onMouseLeave: onMouseLeaveProp,
      onFocus: onFocusProp,
      onBlur: onBlurProp,
      onKeyDown: onKeyDownProp,
      onClickCapture,
      onClick,
      ...props
    },
    ref,
  ) => {
    const [isHovered, setIsHovered] = useState(false);
    const [isPressed, setIsPressed] = useState(false);
    // A button disabled mid-press may never receive mouseup.
    React.useEffect(() => {
      if (disabled) setIsPressed(false);
    }, [disabled]);
    const childArray = asChild ? React.Children.toArray(children) : [];
    const slottableChild =
      childArray.length === 1 && React.isValidElement(childArray[0])
        ? (childArray[0] as React.ReactElement<{
            "aria-disabled"?: React.AriaAttributes["aria-disabled"];
            "data-dot-disabled"?: string;
            tabIndex?: number;
            style?: React.CSSProperties;
          }>)
        : null;
    const web = useWebDotStyles(
      dotProp,
      classDot,
      style,
      "style-map",
      slottableChild?.props.style,
    );

    const { style: dotStyle, handlers } = useDotMap(
      web.enabled ? "" : (dotProp ?? ""),
      {
        disabled: !!disabled,
      },
    );
    const legacyHandlers = web.enabled ? undefined : handlers;

    /** Responsive touch target: 44px on mobile, natural size on sm+ */
    const touchClassName = useMemo(
      () =>
        disableMinTouch
          ? ""
          : web.enabled
            ? "hua-pressable-touch"
            : dotClass("min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"),
      [disableMinTouch, web.enabled],
    );

    const combinedClassName = joinWebClassNames(
      touchClassName,
      web.enabled && !unstyled ? "hua-pressable" : undefined,
      web.className,
      className,
    );

    const handleMouseEnter = useCallback(
      (e: React.MouseEvent<HTMLButtonElement>) => {
        if (legacyHandlers) {
          setIsHovered(true);
          legacyHandlers.onMouseEnter();
        }
        onMouseEnterProp?.(e);
      },
      [legacyHandlers, onMouseEnterProp],
    );

    const handleMouseLeave = useCallback(
      (e: React.MouseEvent<HTMLButtonElement>) => {
        if (legacyHandlers) {
          setIsHovered(false);
          setIsPressed(false);
          legacyHandlers.onMouseLeave();
        }
        onMouseLeaveProp?.(e);
      },
      [legacyHandlers, onMouseLeaveProp],
    );

    const handleMouseDown = useCallback(
      (e: React.MouseEvent<HTMLButtonElement>) => {
        legacyHandlers?.onMouseDown(e);
        if (legacyHandlers && !disabled) setIsPressed(true);
        onMouseDown?.(e);
      },
      [legacyHandlers, disabled, onMouseDown],
    );

    const handleMouseUp = useCallback(
      (e: React.MouseEvent<HTMLButtonElement>) => {
        if (!web.enabled) setIsPressed(false);
        onMouseUp?.(e);
      },
      [web.enabled, onMouseUp],
    );

    const handleFocus = useCallback(
      (event: React.FocusEvent<HTMLElement>) => {
        legacyHandlers?.onFocus(event);
        onFocusProp?.(event as React.FocusEvent<HTMLButtonElement>);
      },
      [legacyHandlers, onFocusProp],
    );

    const handleBlur = useCallback(
      (event: React.FocusEvent<HTMLElement>) => {
        legacyHandlers?.onBlur();
        onBlurProp?.(event as React.FocusEvent<HTMLButtonElement>);
      },
      [legacyHandlers, onBlurProp],
    );

    const handleKeyDown = useCallback(
      (event: React.KeyboardEvent<HTMLElement>) => {
        legacyHandlers?.onKeyDown(event);
        onKeyDownProp?.(event as React.KeyboardEvent<HTMLButtonElement>);
      },
      [legacyHandlers, onKeyDownProp],
    );

    const handleClick = useCallback(
      (event: React.MouseEvent<HTMLElement>) => {
        if (disabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClick?.(event as React.MouseEvent<HTMLButtonElement>);
      },
      [disabled, onClick],
    );

    const handleClickCapture = useCallback(
      (event: React.MouseEvent<HTMLElement>) => {
        if (disabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClickCapture?.(
          event as React.MouseEvent<HTMLButtonElement, MouseEvent>,
        );
      },
      [disabled, onClickCapture],
    );

    /**
     * Default interaction styles.
     * Merging order: defaultStyle → dotStyle → explicit style prop
     * This means dot prop and explicit style always win over defaults.
     */
    const defaultStyle = useMemo((): React.CSSProperties => {
      if (web.enabled || unstyled) return {};

      const base: React.CSSProperties = {
        display: "inline-flex",
        transition: TRANSITIONS.micro,
        cursor: disabled ? "not-allowed" : "pointer",
        // Hover: subtle dim — overridden if dot prop sets its own hover opacity
        opacity: disabled ? 0.5 : isHovered && !isPressed ? 0.85 : 1,
      };

      // Active press feedback: subtle scale-down
      if (isPressed && !disabled) {
        base.transform = "scale(0.98)";
        base.opacity = 1;
      }

      return base;
    }, [disabled, isHovered, isPressed, unstyled, web.enabled]);

    const computedStyle = useMemo(
      () => mergeStyles(defaultStyle, dotStyle, style),
      [defaultStyle, dotStyle, style],
    );
    const styleRef = useWebStyleRef<HTMLButtonElement>(computedStyle);
    const hostRef = useMemo(() => composeRefs(ref, styleRef), [ref, styleRef]);

    // Provide combined handlers — dot handlers (focus/blur) are kept via spread
    const combinedHandlers = {
      onFocus: handleFocus,
      onBlur: handleBlur,
      onKeyDown: handleKeyDown,
      onMouseEnter: handleMouseEnter,
      onMouseLeave: handleMouseLeave,
    };

    if (asChild) {
      const guardedChild =
        disabled && slottableChild
          ? React.cloneElement(slottableChild, {
              "aria-disabled": true,
              "data-dot-disabled": web.enabled ? "" : undefined,
              tabIndex: -1,
            })
          : (slottableChild ?? children);

      return (
        <>
          {web.resources}
          <Slot
            ref={ref}
            className={combinedClassName}
            style={computedStyle}
            aria-disabled={disabled || undefined}
            tabIndex={disabled ? -1 : undefined}
            onClick={handleClick}
            onMouseDown={handleMouseDown as React.MouseEventHandler}
            onMouseUp={handleMouseUp as React.MouseEventHandler}
            {...combinedHandlers}
            {...props}
            data-dot-disabled={web.enabled && disabled ? "" : undefined}
            onClickCapture={handleClickCapture}
          >
            {guardedChild}
          </Slot>
        </>
      );
    }

    return (
      <>
        {web.resources}
        <button
          ref={hostRef}
          type="button"
          className={combinedClassName}
          style={computedStyle}
          disabled={disabled}
          onClick={handleClick}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          {...combinedHandlers}
          {...props}
          data-dot-disabled={web.enabled && disabled ? "" : undefined}
          onClickCapture={handleClickCapture}
          aria-disabled={disabled ? true : props["aria-disabled"]}
        >
          {children}
        </button>
      </>
    );
  },
);
Pressable.displayName = "Pressable";

export { Pressable };

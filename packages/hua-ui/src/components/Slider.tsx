"use client";

import React, { useMemo, useState, useRef, useId, useEffect } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { FOCUS_RING_CONTROL } from "../lib/styles/focus";
import { composeRefs } from "../lib/Slot";

/**
 * Slider 컴포넌트의 props
 * @typedef {Object} SliderProps
 * @property {"default" | "primary" | "success" | "warning" | "danger"} [variant="default"] - Slider 스타일 변형
 * @property {"sm" | "md" | "lg"} [size="md"] - Slider 크기
 * @property {boolean} [showValue=false] - 현재 값 표시 여부
 * @property {boolean} [showLabel=false] - 라벨 표시 여부
 * @property {string} [label] - 라벨 텍스트
 * @property {number} [min=0] - 최소값
 * @property {number} [max=100] - 최대값
 * @property {number} [step=1] - 단계값
 * @property {number | number[]} [value=0] - 현재 값 (배열이면 범위 슬라이더)
 * @property {(value: number | number[]) => void} [onValueChange] - 값 변경 콜백
 * @property {"horizontal" | "vertical"} [orientation="horizontal"] - Slider 방향
 * @property {boolean} [disabled=false] - 비활성화 여부
 * @property {string} [dot] - dot 유틸리티 스타일
 * @property {React.CSSProperties} [style] - 인라인 스타일
 * @extends {Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'size'>}
 */
export interface SliderProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "defaultValue" | "onChange" | "size"
> {
  variant?: "default" | "primary" | "success" | "warning" | "danger";
  size?: "sm" | "md" | "lg";
  showValue?: boolean;
  showLabel?: boolean;
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  value?: number | number[];
  /** Initial uncontrolled value(s); numeric strings remain accepted. */
  defaultValue?: number | string | readonly (number | string)[];
  onValueChange?: (value: number | number[]) => void;
  orientation?: "horizontal" | "vertical";
  disabled?: boolean;
  dot?: string;
  style?: React.CSSProperties;
  /** Skin the visual parts, shared hit area and each native range input. */
  slotProps?: Partial<
    Record<
      "track" | "fill" | "thumb" | "inputArea" | "input",
      { className?: string; style?: React.CSSProperties }
    >
  >;
}

// ─── Track thickness per size ───────────────────────────────────────────────

const TRACK_THICKNESS: Record<string, number> = {
  sm: 4,
  md: 8,
  lg: 12,
};

// ─── Thumb size per size ─────────────────────────────────────────────────────

const THUMB_SIZE: Record<string, number> = {
  sm: 12,
  md: 16,
  lg: 24,
};

const RANGE_MUTATION_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

// ─── Track background colors (CSS vars) ─────────────────────────────────────

const TRACK_BG: Record<string, string> = {
  default: "var(--color-muted, hsl(210 15% 94%))",
  primary:
    "color-mix(in sRGB, var(--color-primary, hsl(166 78% 30%)) 20%, transparent)",
  success:
    "color-mix(in sRGB, var(--progress-success, rgb(34,197,94)) 20%, transparent)",
  warning:
    "color-mix(in sRGB, var(--progress-warning, rgb(234,179,8)) 20%, transparent)",
  danger:
    "color-mix(in sRGB, var(--color-destructive, hsl(0 84% 60%)) 20%, transparent)",
};

// ─── Thumb / fill colors (CSS vars) ─────────────────────────────────────────

const THUMB_BG: Record<string, string> = {
  default: "var(--color-muted-foreground, hsl(210 10% 40%))",
  primary: "var(--color-primary, hsl(166 78% 30%))",
  success: "var(--progress-success, rgb(34,197,94))",
  warning: "var(--progress-warning, rgb(234,179,8))",
  danger: "var(--color-destructive, hsl(0 84% 60%))",
};

const FILL_BG: Record<string, string> = {
  default: "var(--color-muted-foreground, hsl(210 10% 40%))",
  primary: "var(--color-primary, hsl(166 78% 30%))",
  success: "var(--progress-success, rgb(34,197,94))",
  warning: "var(--progress-warning, rgb(234,179,8))",
  danger: "var(--color-destructive, hsl(0 84% 60%))",
};

/**
 * Slider 컴포넌트 / Slider component
 *
 * 숫자 값을 선택하는 슬라이더 컴포넌트입니다.
 * 단일 값 또는 범위 값을 선택할 수 있습니다.
 *
 * Slider component for selecting numeric values.
 * Supports single value or range value selection.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * const [value, setValue] = useState(50)
 * <Slider value={value} onValueChange={setValue} />
 *
 * @example
 * // 범위 슬라이더 / Range slider
 * const [range, setRange] = useState([20, 80])
 * <Slider
 *   value={range}
 *   onValueChange={setRange}
 *   showValue
 *   label="가격 범위"
 * />
 *
 * @example
 * // 세로 슬라이더 / Vertical slider
 * <Slider
 *   orientation="vertical"
 *   variant="primary"
 *   size="lg"
 *   style={{ height: '16rem' }}
 * />
 *
 * @param {SliderProps} props - Slider 컴포넌트의 props / Slider component props
 * @param {React.Ref<HTMLInputElement>} ref - input 요소 ref / input element ref
 * @returns {JSX.Element} Slider 컴포넌트 / Slider component
 */
const Slider = React.forwardRef<HTMLInputElement, SliderProps>(
  (
    {
      className,
      slotProps,
      dot: dotProp,
      style,
      variant = "default",
      size = "md",
      showValue = false,
      showLabel = false,
      label,
      min: requestedMin = 0,
      max: requestedMax = 100,
      step: requestedStep = 1,
      value,
      defaultValue = 0,
      onValueChange,
      orientation = "horizontal",
      disabled = false,
      readOnly = false,
      id,
      onFocus,
      onBlur,
      onKeyDown,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const labelId = `${inputId}-label`;
    const firstInput = useRef<HTMLInputElement>(null);
    const combinedRef = useMemo(() => composeRefs(firstInput, ref), [ref]);
    const resetDefaultValue = useRef(defaultValue);
    resetDefaultValue.current = defaultValue;
    const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
    const [internalValue, setInternalValue] =
      useState<NonNullable<SliderProps["defaultValue"]>>(defaultValue);
    const isControlled = value !== undefined;
    const selectedValue = isControlled ? value : internalValue;
    const isRange = Array.isArray(selectedValue);
    const min = Number.isFinite(requestedMin) ? requestedMin : 0;
    const max = Number.isFinite(requestedMax)
      ? Math.max(min, requestedMax)
      : Math.max(min, 100);
    const step =
      Number.isFinite(requestedStep) && requestedStep > 0 ? requestedStep : 1;
    const normalize = (candidate: unknown) => {
      const numeric =
        typeof candidate === "number" || typeof candidate === "string"
          ? Number(candidate)
          : Number.NaN;
      const finite = Number.isFinite(numeric) ? numeric : min;
      const lastStep = Math.floor((max - min) / step + 1e-9);
      const position = Math.max(
        0,
        Math.min(lastStep, Math.round((finite - min) / step)),
      );
      const decimalPlaces = (number: number) => {
        const [coefficient, exponent = "0"] = String(number).split("e");
        return Math.max(
          0,
          (coefficient.split(".")[1]?.length ?? 0) - Number(exponent),
        );
      };
      const precision = Math.max(decimalPlaces(min), decimalPlaces(step));
      const snapped = min + position * step;
      return precision <= 100 ? Number(snapped.toFixed(precision)) : snapped;
    };
    const currentValue = (isRange ? selectedValue : [selectedValue]).map(
      normalize,
    );
    const percent = (numeric: number) =>
      max === min ? 0 : ((numeric - min) / (max - min)) * 100;

    useEffect(() => {
      const form = firstInput.current?.form;
      if (!form || isControlled) return;
      let active = true;
      const pendingResets = new Set<ReturnType<typeof setTimeout>>();
      // A microtask from the native form listener may run before delegated
      // React onReset has had a chance to cancel a trusted browser reset.
      const reset = (event: Event) => {
        const pending = setTimeout(() => {
          pendingResets.delete(pending);
          if (active && !event.defaultPrevented)
            setInternalValue(resetDefaultValue.current);
        }, 0);
        pendingResets.add(pending);
      };
      form.addEventListener("reset", reset);
      return () => {
        active = false;
        pendingResets.forEach(clearTimeout);
        form.removeEventListener("reset", reset);
      };
    }, [isControlled, props.form, currentValue.length]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled || readOnly) return;
      const newValue = parseFloat(e.target.value);
      const next = isRange
        ? currentValue.map((previous, index) =>
            index === Number(e.target.dataset.index) ? newValue : previous,
          )
        : newValue;
      if (!isControlled) setInternalValue(next);
      onValueChange?.(next);
    };

    const trackThickness = TRACK_THICKNESS[size];
    const thumbSize = THUMB_SIZE[size];
    const trackBg = TRACK_BG[variant];
    const thumbBg = THUMB_BG[variant];
    const fillBg = FILL_BG[variant];

    const isVertical = orientation === "vertical";

    // ── Outer wrapper style ─────────────────────────────────────────────────
    const wrapperStyle = useMemo(
      (): React.CSSProperties =>
        mergeStyles(
          {
            display: "flex",
            alignItems: "center",
            ...resolveDot("gap-4"),
            flexDirection: isVertical ? "column" : "row",
            width: isVertical ? undefined : "100%",
            height: isVertical ? "100%" : undefined,
          },
          resolveDot(dotProp),
          style,
        ),
      [isVertical, dotProp, style],
    );

    // ── Track background style ──────────────────────────────────────────────
    const trackStyle = useMemo((): React.CSSProperties => {
      const base: React.CSSProperties = {
        position: "absolute",
        borderRadius: "9999px",
        backgroundColor: trackBg,
      };
      if (isVertical) {
        return {
          ...base,
          width: trackThickness,
          height: "100%",
          left: "50%",
          transform: "translateX(-50%)",
        };
      }
      return {
        ...base,
        height: trackThickness,
        width: "100%",
      };
    }, [isVertical, trackThickness, trackBg]);

    // ── Fill style factory ──────────────────────────────────────────────────
    const buildFillStyle = (
      startPct: number,
      sizePct: number,
    ): React.CSSProperties => {
      const base: React.CSSProperties = {
        position: "absolute",
        borderRadius: "9999px",
        backgroundColor: fillBg,
      };
      if (isVertical) {
        return {
          ...base,
          width: trackThickness,
          left: "50%",
          transform: "translateX(-50%)",
          bottom: `${startPct}%`,
          height: `${sizePct}%`,
        };
      }
      return {
        ...base,
        height: trackThickness,
        left: `${startPct}%`,
        width: `${sizePct}%`,
      };
    };

    // ── Thumb style factory ─────────────────────────────────────────────────
    const buildThumbStyle = (positionPct: number): React.CSSProperties => {
      const base: React.CSSProperties = {
        position: "absolute",
        width: thumbSize,
        height: thumbSize,
        borderRadius: "9999px",
        border: "2px solid white",
        boxShadow:
          "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)",
        transition: "transform 200ms ease-in-out",
        backgroundColor: thumbBg,
      };
      if (disabled) {
        base.cursor = "not-allowed";
        base.opacity = 0.5;
      }
      if (isVertical) {
        return {
          ...base,
          left: "50%",
          transform: "translate(-50%, 50%)",
          bottom: `${positionPct}%`,
        };
      }
      return {
        ...base,
        top: "50%",
        transform: "translate(-50%, -50%)",
        left: `${positionPct}%`,
      };
    };

    // ── Hidden input style ──────────────────────────────────────────────────
    const hiddenInputStyle: React.CSSProperties = {
      position: "absolute",
      inset: 0,
      opacity: 0,
      cursor: disabled ? "not-allowed" : "pointer",
      width: "100%",
      height: "100%",
      margin: 0,
    };

    // Native range inputs keep keyboard/drag ownership. Partition hit areas at
    // thumb midpoints so the last input cannot intercept every range click.
    const hitArea = (index: number): React.CSSProperties => {
      if (!isRange || currentValue.length < 2) return {};
      const sorted = currentValue
        .map((numeric, key) => ({ numeric, key }))
        .sort((a, b) => a.numeric - b.numeric || a.key - b.key);
      const position = sorted.findIndex((entry) => entry.key === index);
      const start =
        position === 0
          ? 0
          : (percent(sorted[position - 1].numeric) +
              percent(currentValue[index])) /
            2;
      const end =
        position === sorted.length - 1
          ? 100
          : (percent(sorted[position + 1].numeric) +
              percent(currentValue[index])) /
            2;
      return {
        clipPath: isVertical
          ? `inset(${100 - end}% 0 ${start}% 0)`
          : `inset(0 ${100 - end}% 0 ${start}%)`,
      };
    };
    const renderInput = (index: number = 0) => (
      <input
        {...props}
        key={index}
        id={index === 0 ? inputId : `${inputId}-${index}`}
        ref={index === 0 ? combinedRef : undefined}
        type="range"
        data-slot="input"
        className={
          [className, slotProps?.input?.className].filter(Boolean).join(" ") ||
          undefined
        }
        min={min}
        max={max}
        step={step}
        value={currentValue[index]}
        onChange={handleChange}
        data-index={index}
        disabled={disabled}
        readOnly={readOnly}
        aria-label={props["aria-label"]}
        aria-labelledby={
          props["aria-labelledby"] ??
          (props["aria-label"]
            ? undefined
            : showLabel && label
              ? labelId
              : undefined)
        }
        aria-orientation={orientation}
        onFocus={(event) => {
          setFocusedIndex(index);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocusedIndex(null);
          onBlur?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (readOnly && RANGE_MUTATION_KEYS.has(event.key))
            event.preventDefault();
        }}
        style={{
          ...hiddenInputStyle,
          ...slotProps?.input?.style,
          ...hitArea(index),
          pointerEvents: readOnly ? "none" : undefined,
          ...(isVertical && {
            writingMode: "vertical-lr" as const,
            direction: "rtl",
          }),
        }}
      />
    );

    const renderValue = () => {
      if (!showValue) return null;

      const valueTextStyle: React.CSSProperties = {
        fontSize: "0.875rem",
        fontFamily: "monospace",
        color: "var(--color-muted-foreground, hsl(210 10% 40%))",
      };

      if (isRange) {
        return (
          <div
            style={{
              display: "flex",
              ...resolveDot("gap-2"),
              fontSize: "0.875rem",
              color: "var(--color-muted-foreground, hsl(210 10% 40%))",
            }}
          >
            {currentValue.map((val, index) => (
              <span key={index} style={valueTextStyle}>
                {val}
              </span>
            ))}
          </div>
        );
      }

      return <span style={valueTextStyle}>{currentValue[0]}</span>;
    };

    const labelStyle: React.CSSProperties = {
      fontSize: "0.875rem",
      fontWeight: 500,
      color: "var(--color-foreground, hsl(210 10% 10%))",
      minWidth: 0,
    };

    // Outer track container — holds track bg, fill, thumb, hidden inputs
    const trackContainerStyle: React.CSSProperties = isVertical
      ? { position: "relative", height: "100%", width: thumbSize }
      : {
          position: "relative",
          width: "100%",
          ...resolveDot("h-4"),
          display: "flex",
          alignItems: "center",
        };

    const low = currentValue.length ? Math.min(...currentValue) : min;
    const high = currentValue.length ? Math.max(...currentValue) : min;
    const fillStartPct = isRange ? percent(low) : 0;
    const fillSizePct = isRange ? percent(high) - percent(low) : percent(high);

    return (
      <div style={wrapperStyle}>
        {showLabel && label && (
          <label id={labelId} htmlFor={inputId} style={labelStyle}>
            {label}
          </label>
        )}

        <div
          data-slot="inputArea"
          className={slotProps?.inputArea?.className}
          style={{
            flex: 1,
            position: "relative",
            ...(isVertical
              ? { height: "100%", width: thumbSize }
              : { width: "100%" }),
            ...slotProps?.inputArea?.style,
          }}
        >
          <div style={trackContainerStyle}>
            {/* Background track */}
            <div
              data-slot="track"
              className={slotProps?.track?.className}
              style={{ ...trackStyle, ...slotProps?.track?.style }}
            />

            {/* Fill track */}
            <div
              data-slot="fill"
              className={slotProps?.fill?.className}
              style={{
                ...buildFillStyle(fillStartPct, fillSizePct),
                ...slotProps?.fill?.style,
              }}
            />

            {/* Thumb(s) */}
            {currentValue.map((numeric, index) => (
              <div
                key={index}
                data-slot="thumb"
                data-index={index}
                className={slotProps?.thumb?.className}
                style={{
                  ...buildThumbStyle(percent(numeric)),
                  ...slotProps?.thumb?.style,
                  ...(focusedIndex === index ? FOCUS_RING_CONTROL : {}),
                }}
              />
            ))}
          </div>

          {/* Hidden native inputs */}
          <div style={{ position: "absolute", inset: 0, opacity: 0 }}>
            {isRange
              ? currentValue.map((_, index) => renderInput(index))
              : renderInput()}
          </div>
        </div>

        {renderValue()}
      </div>
    );
  },
);
Slider.displayName = "Slider";

export { Slider };

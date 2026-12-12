"use client";

/**
 * ColorPicker 컴포넌트
 *
 * 탭 기반 컬러 피커 (의존성 없음)
 * - Tailwind 탭: Tailwind CSS 프리셋 팔레트
 * - DOT 탭 (선택): 기본 DOT 색상 토큰
 * - Custom 탭: HSL 슬라이더 + HEX 입력
 *
 * @example
 * ```tsx
 * <ColorPicker value="#3b82f6" onChange={(color) => console.log(color)} />
 * ```
 */

import React, { useState, useRef, useCallback, useEffect } from "react";
import { createDot } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";

export interface ColorPickerProps {
  /** 현재 색상 값 (HEX 또는 'transparent') */
  value: string;
  /** 색상 변경 콜백 */
  onChange: (color: string) => void;
  /** CSS class for the outer div */
  className?: string;
  /** dot 유틸리티 스타일 */
  dot?: string;
  /** 추가 인라인 스타일 */
  style?: React.CSSProperties;
  /** Add the DOT palette alongside Tailwind and Custom. Defaults to false. */
  showDotPalette?: boolean;
  /** 비활성화 여부 */
  disabled?: boolean;
}

const tabs = { tailwind: "Tailwind", dot: "DOT", custom: "Custom" } as const;
type TabType = keyof typeof tabs;

// Public default DOT scales, including the primary, secondary and success aliases.
// Resolve colors with an isolated runtime so the host's configured tokens stay intact.
const dotFamilies = [
  "steel",
  "slate",
  "gray",
  "zinc",
  "neutral",
  "stone",
  "rose",
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "grass",
  "green",
  "emerald",
  "teal",
  "cyan",
  "blue",
  "indigo",
  "violet",
  "purple",
  "fuchsia",
  "pink",
  "primary",
  "secondary",
  "success",
];
const dotShades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

// Tailwind 팔레트 프리셋
const TAILWIND_PALETTE = {
  gray: [
    "#f9fafb",
    "#f3f4f6",
    "#e5e7eb",
    "#d1d5db",
    "#9ca3af",
    "#6b7280",
    "#4b5563",
    "#374151",
    "#1f2937",
    "#111827",
  ],
  red: [
    "#fef2f2",
    "#fee2e2",
    "#fecaca",
    "#fca5a5",
    "#f87171",
    "#ef4444",
    "#dc2626",
    "#b91c1c",
    "#991b1b",
    "#7f1d1d",
  ],
  orange: [
    "#fff7ed",
    "#ffedd5",
    "#fed7aa",
    "#fdba74",
    "#fb923c",
    "#f97316",
    "#ea580c",
    "#c2410c",
    "#9a3412",
    "#7c2d12",
  ],
  amber: [
    "#fffbeb",
    "#fef3c7",
    "#fde68a",
    "#fcd34d",
    "#fbbf24",
    "#f59e0b",
    "#d97706",
    "#b45309",
    "#92400e",
    "#78350f",
  ],
  yellow: [
    "#fefce8",
    "#fef9c3",
    "#fef08a",
    "#fde047",
    "#facc15",
    "#eab308",
    "#ca8a04",
    "#a16207",
    "#854d0e",
    "#713f12",
  ],
  lime: [
    "#f7fee7",
    "#ecfccb",
    "#d9f99d",
    "#bef264",
    "#a3e635",
    "#84cc16",
    "#65a30d",
    "#4d7c0f",
    "#3f6212",
    "#365314",
  ],
  green: [
    "#f0fdf4",
    "#dcfce7",
    "#bbf7d0",
    "#86efac",
    "#4ade80",
    "#22c55e",
    "#16a34a",
    "#15803d",
    "#166534",
    "#14532d",
  ],
  emerald: [
    "#ecfdf5",
    "#d1fae5",
    "#a7f3d0",
    "#6ee7b7",
    "#34d399",
    "#10b981",
    "#059669",
    "#047857",
    "#065f46",
    "#064e3b",
  ],
  teal: [
    "#f0fdfa",
    "#ccfbf1",
    "#99f6e4",
    "#5eead4",
    "#2dd4bf",
    "#14b8a6",
    "#0d9488",
    "#0f766e",
    "#115e59",
    "#134e4a",
  ],
  cyan: [
    "#ecfeff",
    "#cffafe",
    "#a5f3fc",
    "#67e8f9",
    "#22d3ee",
    "#06b6d4",
    "#0891b2",
    "#0e7490",
    "#155e75",
    "#164e63",
  ],
  sky: [
    "#f0f9ff",
    "#e0f2fe",
    "#bae6fd",
    "#7dd3fc",
    "#38bdf8",
    "#0ea5e9",
    "#0284c7",
    "#0369a1",
    "#075985",
    "#0c4a6e",
  ],
  blue: [
    "#eff6ff",
    "#dbeafe",
    "#bfdbfe",
    "#93c5fd",
    "#60a5fa",
    "#3b82f6",
    "#2563eb",
    "#1d4ed8",
    "#1e40af",
    "#1e3a8a",
  ],
  indigo: [
    "#eef2ff",
    "#e0e7ff",
    "#c7d2fe",
    "#a5b4fc",
    "#818cf8",
    "#6366f1",
    "#4f46e5",
    "#4338ca",
    "#3730a3",
    "#312e81",
  ],
  violet: [
    "#f5f3ff",
    "#ede9fe",
    "#ddd6fe",
    "#c4b5fd",
    "#a78bfa",
    "#8b5cf6",
    "#7c3aed",
    "#6d28d9",
    "#5b21b6",
    "#4c1d95",
  ],
  purple: [
    "#faf5ff",
    "#f3e8ff",
    "#e9d5ff",
    "#d8b4fe",
    "#c084fc",
    "#a855f7",
    "#9333ea",
    "#7e22ce",
    "#6b21a8",
    "#581c87",
  ],
  fuchsia: [
    "#fdf4ff",
    "#fae8ff",
    "#f5d0fe",
    "#f0abfc",
    "#e879f9",
    "#d946ef",
    "#c026d3",
    "#a21caf",
    "#86198f",
    "#701a75",
  ],
  pink: [
    "#fdf2f8",
    "#fce7f3",
    "#fbcfe8",
    "#f9a8d4",
    "#f472b6",
    "#ec4899",
    "#db2777",
    "#be185d",
    "#9d174d",
    "#831843",
  ],
  rose: [
    "#fff1f2",
    "#ffe4e6",
    "#fecdd3",
    "#fda4af",
    "#fb7185",
    "#f43f5e",
    "#e11d48",
    "#be123c",
    "#9f1239",
    "#881337",
  ],
};

const SPECIAL_COLORS = ["#000000", "#ffffff", "transparent"];

// HEX to HSL
function hexToHsl(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return [0, 100, 50];

  const r = parseInt(result[1], 16) / 255;
  const g = parseInt(result[2], 16) / 255;
  const b = parseInt(result[3], 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

// HSL to HEX
function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

// 유효한 색상인지 체크
function isValidColor(color: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(color) || color === "transparent";
}

/**
 * Saturation-Lightness 2D 박스
 */
function SaturationLightnessPicker({
  hue,
  saturation,
  lightness,
  onChange,
  disabled,
}: {
  hue: number;
  saturation: number;
  lightness: number;
  onChange: (s: number, l: number) => void;
  disabled?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const activePointer = useRef<number | null>(null);

  const handleChange = useCallback(
    (clientX: number, clientY: number) => {
      if (!boxRef.current || disabled) return;
      const rect = boxRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const newS = Math.round(x * 100);
      const newL = Math.round((1 - y) * 100);
      onChange(newS, newL);
    },
    [onChange, disabled],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0 || e.isPrimary === false) return;
    e.preventDefault();
    activePointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    handleChange(e.clientX, e.clientY);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointer.current !== e.pointerId) return;
    activePointer.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  };

  useEffect(() => {
    if (!disabled) return;
    const pointerId = activePointer.current;
    activePointer.current = null;
    if (pointerId !== null && boxRef.current?.hasPointerCapture(pointerId))
      boxRef.current.releasePointerCapture(pointerId);
  }, [disabled]);

  const cursorX = saturation;
  const cursorY = 100 - lightness;

  return (
    <div
      ref={boxRef}
      data-slot="color-plane"
      aria-hidden="true"
      style={mergeStyles(resolveDot("rounded-md"), {
        position: "relative",
        width: "100%",
        height: "7rem",
        overflow: "hidden",
        cursor: disabled ? "not-allowed" : "crosshair",
        opacity: disabled ? 0.5 : 1,
        touchAction: "none",
        background: `
          linear-gradient(to bottom, #fff 0%, rgba(255,255,255,0) 50%, rgba(0,0,0,0) 50%, #000 100%),
          linear-gradient(to right, hsl(${hue}, 0%, 50%), hsl(${hue}, 100%, 50%))
        `,
      })}
      onPointerDown={handlePointerDown}
      onPointerMove={(e) => {
        if (activePointer.current === e.pointerId)
          handleChange(e.clientX, e.clientY);
      }}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onLostPointerCapture={(e) => {
        if (activePointer.current === e.pointerId) activePointer.current = null;
      }}
    >
      <div
        style={{
          position: "absolute",
          width: "1rem",
          height: "1rem",
          transform: "translate(-50%, -50%)",
          borderRadius: "9999px",
          border: "2px solid white",
          boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
          pointerEvents: "none",
          left: `${cursorX}%`,
          top: `${cursorY}%`,
          background: hslToHex(hue, saturation, lightness),
        }}
      />
    </div>
  );
}

/**
 * Hue 슬라이더
 */
function HueSlider({
  hue,
  onChange,
  disabled,
}: {
  hue: number;
  onChange: (h: number) => void;
  disabled?: boolean;
}) {
  return (
    <div style={{ position: "relative" }}>
      {/* Injected style for pseudo-element thumb selectors that cannot be expressed as inline styles */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .hua-hue-slider { width: 100%; height: 0.75rem; border-radius: 0.375rem; appearance: none; cursor: pointer; }
        .hua-hue-slider::-webkit-slider-thumb { appearance: none; width: 0.875rem; height: 0.875rem; border-radius: 9999px; background: white; border: 2px solid currentColor; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); cursor: pointer; }
        .hua-hue-slider::-moz-range-thumb { width: 0.875rem; height: 0.875rem; border-radius: 9999px; background: white; border: 2px solid currentColor; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); cursor: pointer; }
        .hua-hue-slider:disabled { opacity: 0.5; cursor: not-allowed; }
      `,
        }}
      />
      <input
        type="range"
        aria-label="Hue"
        aria-valuetext={`${hue} degrees`}
        min="0"
        max="360"
        value={hue}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="hua-hue-slider"
        style={{
          background: `linear-gradient(to right,
            hsl(0, 100%, 50%), hsl(60, 100%, 50%), hsl(120, 100%, 50%),
            hsl(180, 100%, 50%), hsl(240, 100%, 50%), hsl(300, 100%, 50%), hsl(360, 100%, 50%)
          )`,
          color: `hsl(${hue}, 100%, 50%)`,
        }}
      />
    </div>
  );
}

interface PaletteProps {
  currentColor: string;
  onColorSelect: (color: string) => void;
  disabled?: boolean;
}

function DotPalette({
  currentColor,
  onColorSelect,
  disabled,
  ref,
}: PaletteProps & { ref: React.Ref<HTMLDivElement> }) {
  const [palette] = useState(() => {
    const { dot } = createDot();
    return dotFamilies.map((name) => ({
      name,
      shades: dotShades.map((shade) => {
        const token = `${name}-${shade}`;
        const color = dot(`bg-${token}`).backgroundColor;
        return { token, shade, color };
      }),
    }));
  });
  const [browsing, setBrowsing] = useState<string>();
  const selected = currentColor.toLowerCase();
  const family =
    palette.find(({ name }) => name === browsing) ??
    palette.find(({ shades }) =>
      shades.some(({ color }) => color === selected),
    ) ??
    palette[0];

  return (
    <div ref={ref} style={{ display: "grid", gap: 8 }}>
      <select
        aria-label="DOT palette"
        disabled={disabled}
        value={family.name}
        onChange={(event) => setBrowsing(event.target.value)}
        style={{
          color: "inherit",
          background: "var(--color-background, Canvas)",
          minHeight: 36,
        }}
      >
        {palette.map(({ name }) => (
          <option key={name}>{name}</option>
        ))}
      </select>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(48px, 1fr))",
          gap: 4,
        }}
      >
        {family.shades.map(({ token, shade, color }) => {
          if (typeof color !== "string" || !isValidColor(color)) return null;
          const pressed = selected === color;
          return (
            <button
              key={shade}
              type="button"
              disabled={disabled}
              title={`${token} · ${color}`}
              aria-label={`${token} ${color}`}
              aria-pressed={pressed}
              onClick={() => onColorSelect(color)}
              style={{
                display: "grid",
                gap: 4,
                padding: 4,
                color: "inherit",
                borderRadius: 6,
                background: "transparent",
                border: pressed
                  ? "2px solid currentColor"
                  : "2px solid transparent",
                cursor: disabled ? "not-allowed" : "pointer",
                opacity: disabled ? 0.5 : 1,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  background: color,
                  height: 24,
                  borderRadius: 3,
                  boxShadow: "inset 0 0 0 1px #80808066",
                }}
              />
              {shade}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TailwindTab({ currentColor, onColorSelect, disabled }: PaletteProps) {
  return (
    <div
      style={mergeStyles(resolveDot("gap-2"), {
        display: "flex",
        flexDirection: "column",
      })}
    >
      {/* 팔레트 그리드 */}
      <div
        style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}
      >
        {Object.entries(TAILWIND_PALETTE).map(([colorName, shades]) => (
          <div key={colorName} style={{ display: "flex", gap: "0.125rem" }}>
            {shades.map((color, idx) => (
              <button
                key={`${colorName}-${idx}`}
                type="button"
                disabled={disabled}
                style={{
                  flex: 1,
                  aspectRatio: "1",
                  borderRadius: "2px",
                  border:
                    currentColor.toLowerCase() === color.toLowerCase()
                      ? "1px solid var(--color-ring)"
                      : "none",
                  background: color,
                  cursor: disabled ? "not-allowed" : "pointer",
                  opacity: disabled ? 0.5 : 1,
                  outline:
                    currentColor.toLowerCase() === color.toLowerCase()
                      ? "1px solid var(--color-ring)"
                      : "none",
                  outlineOffset:
                    currentColor.toLowerCase() === color.toLowerCase()
                      ? "1px"
                      : "0",
                  transition: "transform 150ms",
                }}
                onClick={() => onColorSelect(color)}
                aria-pressed={
                  currentColor.toLowerCase() === color.toLowerCase()
                }
                title={`${colorName}-${idx === 0 ? 50 : idx * 100}`}
              />
            ))}
          </div>
        ))}
      </div>

      {/* 특수 색상 */}
      <div
        style={mergeStyles(resolveDot("gap-1 pt-1"), {
          display: "flex",
          borderTop: "1px solid var(--color-border)",
        })}
      >
        {SPECIAL_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            disabled={disabled}
            style={{
              width: "1.5rem",
              height: "1.5rem",
              borderRadius: "0.125rem",
              border:
                "1px solid color-mix(in srgb, var(--color-border) 50%, transparent)",
              outline:
                currentColor === color ? "1px solid var(--color-ring)" : "none",
              outlineOffset: currentColor === color ? "1px" : "0",
              cursor: disabled ? "not-allowed" : "pointer",
              opacity: disabled ? 0.5 : 1,
              transition: "transform 150ms",
              background:
                color === "transparent"
                  ? "repeating-conic-gradient(#ccc 0% 25%, transparent 0% 50%) 50% / 8px 8px"
                  : color,
            }}
            onClick={() => onColorSelect(color)}
            aria-pressed={currentColor.toLowerCase() === color.toLowerCase()}
            title={color}
          />
        ))}
        <span
          style={{
            flex: 1,
            fontSize: "0.625rem",
            color: "var(--color-muted-foreground)",
            alignSelf: "center",
            textAlign: "right",
          }}
        >
          Black / White / Transparent
        </span>
      </div>
    </div>
  );
}

/**
 * Custom 탭 (HSL + HEX)
 */
function CustomTab({
  h,
  s,
  l,
  currentColor,
  hexInput,
  onHslChange,
  onHexInputChange,
  disabled,
}: {
  h: number;
  s: number;
  l: number;
  currentColor: string;
  hexInput: string;
  onHslChange: (h: number, s: number, l: number) => void;
  onHexInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
}) {
  const isInvalid = !isValidColor(hexInput);

  return (
    <div
      style={mergeStyles(resolveDot("gap-3"), {
        display: "flex",
        flexDirection: "column",
      })}
    >
      {/* Saturation/Lightness 박스 */}
      <SaturationLightnessPicker
        hue={h}
        saturation={s}
        lightness={l}
        onChange={(newS, newL) => onHslChange(h, newS, newL)}
        disabled={disabled}
      />

      {/* Native one-axis equivalents make the full plane keyboard-accessible. */}
      {(
        [
          ["Saturation", s, (value: number) => onHslChange(h, value, l)],
          ["Lightness", l, (value: number) => onHslChange(h, s, value)],
        ] as const
      ).map(([label, value, onValueChange]) => (
        <label
          key={label}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.25rem",
            fontSize: "0.75rem",
          }}
        >
          <span>
            {label}: {value}%
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={value}
            aria-label={label}
            aria-valuetext={`${value}%`}
            disabled={disabled}
            onChange={(e) => onValueChange(Number(e.target.value))}
            style={{
              width: "100%",
              margin: 0,
              accentColor: `hsl(${h}, 100%, 50%)`,
            }}
          />
        </label>
      ))}

      {/* Hue 슬라이더 */}
      <HueSlider
        hue={h}
        onChange={(newH) => onHslChange(newH, s, l)}
        disabled={disabled}
      />

      {/* 프리뷰 + HEX 입력 */}
      <div
        style={mergeStyles(resolveDot("gap-2"), {
          display: "flex",
          alignItems: "center",
        })}
      >
        <div
          style={mergeStyles(resolveDot("rounded-md"), {
            width: "2.5rem",
            height: "2.5rem",
            border: "1px solid var(--color-border)",
            boxShadow: "inset 0 2px 4px 0 rgba(0,0,0,0.06)",
            flexShrink: 0,
            background: currentColor,
          })}
        />
        <input
          type="text"
          aria-label="HEX color"
          aria-invalid={isInvalid}
          value={hexInput}
          onChange={onHexInputChange}
          disabled={disabled}
          style={mergeStyles(resolveDot("rounded-md py-2 px-3"), {
            flex: 1,
            fontSize: "0.875rem",
            border: isInvalid
              ? "1px solid var(--color-destructive)"
              : "1px solid var(--color-border)",
            backgroundColor: "var(--color-background)",
            fontFamily: "monospace",
            outline: "none",
            opacity: disabled ? 0.5 : 1,
            cursor: disabled ? "not-allowed" : "text",
          })}
          placeholder="#000000"
          maxLength={7}
        />
      </div>

      {/* HSL 값 표시 */}
      <div
        style={mergeStyles(resolveDot("gap-2"), {
          display: "flex",
          fontSize: "0.625rem",
          color: "var(--color-muted-foreground)",
        })}
      >
        <span>H: {h}°</span>
        <span>S: {s}%</span>
        <span>L: {l}%</span>
      </div>
    </div>
  );
}

/**
 * ColorPicker 컴포넌트
 *
 * Tailwind와 Custom 탭에 선택적으로 DOT 팔레트를 추가합니다.
 */
export const ColorPicker = React.forwardRef<HTMLDivElement, ColorPickerProps>(
  (
    {
      value,
      onChange,
      className,
      dot: dotProp,
      style,
      showDotPalette = false,
      disabled = false,
    },
    ref,
  ) => {
    const dotStyle = dotProp ? resolveDot(dotProp) : undefined;
    const [activeTab, setActiveTab] = useState<TabType>("tailwind");
    const tailwindTab = useRef<HTMLButtonElement>(null);
    const dotTab = useRef<HTMLButtonElement>(null);
    const dotPanel = useRef<HTMLDivElement>(null);
    // Keep DOT mounted until focus can leave the disappearing controls.
    const [dotMounted, setDotMounted] = useState(showDotPalette);
    React.useLayoutEffect(() => {
      if (dotMounted === showDotPalette) return;
      if (!showDotPalette) {
        const tab = dotTab.current;
        const focused = tab?.ownerDocument.activeElement;
        if (
          focused &&
          (focused === tab || dotPanel.current?.contains(focused))
        ) {
          tailwindTab.current?.focus({ preventScroll: true });
        }
        if (activeTab === "dot") setActiveTab("tailwind");
      }
      setDotMounted(showDotPalette);
    }, [showDotPalette, dotMounted, activeTab]);

    const currentColor = isValidColor(value) ? value : "#3b82f6";
    // A proposal supplies HSL precision only once its exact color is selected.
    // This also preserves hue edits while an achromatic color stays unchanged.
    const [hslSelection, setHslSelection] = useState<{
      color: string;
      hsl: [number, number, number];
    } | null>(null);
    const [h, s, l] =
      hslSelection?.color.toLowerCase() === currentColor.toLowerCase()
        ? hslSelection.hsl
        : hexToHsl(currentColor);
    const [draft, setDraft] = useState<{ source: string; text: string } | null>(
      null,
    );
    if (draft && draft.source !== value) setDraft(null);
    const hexInput = draft?.source === value ? draft.text : currentColor;

    // HSL 변경 핸들러
    const handleHslChange = useCallback(
      (newH: number, newS: number, newL: number) => {
        if (disabled) return;
        const hex = hslToHex(newH, newS, newL);
        setDraft(null);
        setHslSelection({ color: hex, hsl: [newH, newS, newL] });
        onChange(hex);
      },
      [onChange, disabled],
    );

    // HEX 입력 핸들러
    const handleHexInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) return;
      let hex = e.target.value;
      if (!hex.startsWith("#")) hex = "#" + hex;
      if (isValidColor(hex)) {
        setDraft(null);
        setHslSelection(null);
        onChange(hex);
      } else {
        setDraft({ source: value, text: hex });
      }
    };

    // 프리셋 색상 선택
    const handleColorSelect = (color: string) => {
      if (disabled) return;
      setDraft(null);
      setHslSelection(null);
      onChange(color);
    };

    return (
      <div
        ref={ref}
        className={className}
        style={mergeStyles(
          resolveDot("gap-2"),
          { display: "flex", flexDirection: "column" },
          dotStyle,
          style,
        )}
      >
        {/* 탭 헤더 */}
        <div
          style={mergeStyles(resolveDot("gap-1 rounded-md"), {
            display: "flex",
            padding: "0.125rem",
            backgroundColor:
              "color-mix(in srgb, var(--color-muted) 50%, transparent)",
          })}
        >
          {(Object.keys(tabs) as TabType[]).map((tab) =>
            tab === "dot" && !dotMounted ? null : (
              <button
                key={tab}
                ref={
                  tab === "tailwind"
                    ? tailwindTab
                    : tab === "dot"
                      ? dotTab
                      : undefined
                }
                type="button"
                aria-pressed={activeTab === tab}
                disabled={disabled}
                onClick={() => setActiveTab(tab)}
                style={mergeStyles(resolveDot("py-1 px-2"), {
                  flex: 1,
                  fontSize: "0.75rem",
                  fontWeight: 500,
                  borderRadius: "0.25rem",
                  border: "none",
                  cursor: disabled ? "not-allowed" : "pointer",
                  transition: "colors 150ms",
                  backgroundColor:
                    activeTab === tab
                      ? "var(--color-background)"
                      : "transparent",
                  color:
                    activeTab === tab
                      ? "var(--color-foreground)"
                      : "var(--color-muted-foreground)",
                  boxShadow:
                    activeTab === tab ? "0 1px 2px 0 rgba(0,0,0,0.05)" : "none",
                  opacity: disabled ? 0.5 : 1,
                })}
              >
                {tabs[tab]}
              </button>
            ),
          )}
        </div>

        {/* 현재 색상 미리보기 */}
        <div
          style={mergeStyles(resolveDot("gap-2"), {
            display: "flex",
            alignItems: "center",
            padding: "0 0.25rem",
          })}
        >
          <div
            style={{
              width: "1.5rem",
              height: "1.5rem",
              borderRadius: "0.25rem",
              border: "1px solid var(--color-border)",
              boxShadow: "inset 0 2px 4px 0 rgba(0,0,0,0.06)",
              flexShrink: 0,
              background:
                currentColor === "transparent"
                  ? "repeating-conic-gradient(#ccc 0% 25%, transparent 0% 50%) 50% / 8px 8px"
                  : currentColor,
            }}
          />
          <span
            style={{
              fontSize: "0.75rem",
              fontFamily: "monospace",
              color: "var(--color-muted-foreground)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {currentColor}
          </span>
        </div>

        {/* 탭 콘텐츠 */}
        {activeTab === "tailwind" ? (
          <TailwindTab
            currentColor={currentColor}
            onColorSelect={handleColorSelect}
            disabled={disabled}
          />
        ) : activeTab === "dot" ? (
          <DotPalette
            ref={dotPanel}
            currentColor={currentColor}
            onColorSelect={handleColorSelect}
            disabled={disabled}
          />
        ) : (
          <CustomTab
            h={h}
            s={s}
            l={l}
            currentColor={currentColor}
            hexInput={hexInput}
            onHslChange={handleHslChange}
            onHexInputChange={handleHexInputChange}
            disabled={disabled}
          />
        )}
      </div>
    );
  },
);

ColorPicker.displayName = "ColorPicker";

export default ColorPicker;

/**
 * Swift Emitter — generates SwiftUI ViewModifier code from DotIR.
 *
 * Output structure:
 *   1. Color hex extension (init(hex:))
 *   2. Collected color palette (Color.dotPrimary500, etc.)
 *   3. Style modifiers as View extensions (func dotCardBase() -> some View)
 */

import { stackAlignment } from "./stack";
import { SWIFT_FLEX, SWIFT_STACK } from "./swift-stack";
import type { DotIR, IREdgeInsets, IRShadow, IRBorderRadius } from "./ir";
import type { DotEmitter, CodegenTarget } from "./emitter";
import { normalizeCodegenColor, normalizeCodegenRgb } from "./color";
import { absoluteNumbersEqual } from "../adapters/shared";

// ---------------------------------------------------------------------------
// Color utilities
// ---------------------------------------------------------------------------

/** Convert hex color + optional opacity to Swift Color expression */
function swiftColor(hex: string, opacity?: number): string {
  const normalized = normalizeCodegenColor(hex);
  if (normalized) {
    hex = normalized.hex;
    opacity = normalized.opacity * (opacity ?? 1);
  }
  // Handle rgb/rgba strings
  const rgb = normalizeCodegenRgb(hex);
  if (rgb) {
    const h = rgb.hex;
    const effectiveOpacity = opacity !== undefined ? opacity : rgb.opacity;
    if (effectiveOpacity < 1) {
      return `Color(hex: "${h}").opacity(${fmtNum(effectiveOpacity)})`;
    }
    return `Color(hex: "${h}")`;
  }

  // Hex string
  if (opacity !== undefined && opacity < 1) {
    return `Color(hex: "${hex}").opacity(${fmtNum(opacity)})`;
  }
  return `Color(hex: "${hex}")`;
}

/** Sanitize a style name for Swift function naming (camelCase) */
function swiftFuncName(name: string): string {
  return `dot${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

/** Format number: strip trailing zeros, keep reasonable precision */
function fmtNum(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return parseFloat(n.toFixed(4)).toString();
}

// ---------------------------------------------------------------------------
// Mapping tables
// ---------------------------------------------------------------------------

const SWIFT_FONT_WEIGHT: Record<string, string> = {
  "100": ".ultraLight",
  "200": ".thin",
  "300": ".light",
  "400": ".regular",
  "500": ".medium",
  "600": ".semibold",
  "700": ".bold",
  "800": ".heavy",
  "900": ".black",
  normal: ".regular",
  bold: ".bold",
};

const SWIFT_TEXT_ALIGN: Record<string, string> = {
  left: ".leading",
  center: ".center",
  right: ".trailing",
  justify: ".leading", // no direct SwiftUI equivalent
};

// ---------------------------------------------------------------------------
// Modifier generation helpers
// ---------------------------------------------------------------------------

function emitPadding(p: IREdgeInsets, indent: string): string {
  const { top, right, bottom, left } = p;
  // Uniform
  if (
    top === right &&
    right === bottom &&
    bottom === left &&
    top !== undefined
  ) {
    return `${indent}.padding(${fmtNum(top)})`;
  }
  // Symmetric
  const isHSymmetric = left === right;
  const isVSymmetric = top === bottom;
  if (isHSymmetric && isVSymmetric && top !== undefined && left !== undefined) {
    return `${indent}.padding(.horizontal, ${fmtNum(left)})\n${indent}.padding(.vertical, ${fmtNum(top)})`;
  }
  // Per-edge
  // EdgeInsets has no default arguments. Unspecified edges add no padding.
  const parts = [
    `top: ${fmtNum(top ?? 0)}`,
    `leading: ${fmtNum(left ?? 0)}`,
    `bottom: ${fmtNum(bottom ?? 0)}`,
    `trailing: ${fmtNum(right ?? 0)}`,
  ];
  return `${indent}.padding(EdgeInsets(${parts.join(", ")}))`;
}

function emitFlexChild(child: DotIR["flexChild"]): string | undefined {
  if (!child) return;
  // A legacy flex number carries no basis. Prefer the resolved longhands.
  const basis = "flexBasis" in child ? child.flexBasis : undefined;
  const grow = child.flexGrow ?? child.flex;
  const shrink = child.flexShrink;
  if (basis === undefined && grow === undefined && shrink === undefined) return;

  const amount =
    typeof basis === "number"
      ? basis
      : typeof basis === "string" && basis.endsWith("%")
        ? Number(basis.slice(0, -1))
        : undefined;
  const unit = typeof basis === "number" ? "points" : "percent";
  const length =
    amount !== undefined && Number.isFinite(amount) && amount >= 0
      ? `.${unit}(${amount})`
      : ".auto";
  const factor = (value: number | undefined, fallback: number) =>
    value !== undefined && Number.isFinite(value) && value >= 0
      ? value
      : fallback;
  return `.dotFlexChild(grow: ${factor(grow, 0)}, shrink: ${factor(shrink, 1)}, basis: ${length})`;
}

function emitFrame(ir: DotIR, indent: string): string[] {
  const lines: string[] = [];
  const s = ir.sizing;
  if (!s) return lines;

  // Fixed and flexible dimensions belong to separate SwiftUI overloads.
  // Apply the fixed inner frame before its outer flexible constraints.
  const fixed: string[] = [];
  if (s.width !== undefined && !s.expandWidth)
    fixed.push(`width: ${fmtNum(s.width)}`);
  if (s.height !== undefined && !s.expandHeight)
    fixed.push(`height: ${fmtNum(s.height)}`);
  if (fixed.length) lines.push(`${indent}.frame(${fixed.join(", ")})`);

  const flexible: string[] = [];
  if (s.minWidth !== undefined)
    flexible.push(`minWidth: ${fmtNum(s.minWidth)}`);
  if (s.expandWidth) flexible.push("maxWidth: .infinity");
  else if (s.maxWidth !== undefined)
    flexible.push(`maxWidth: ${fmtNum(s.maxWidth)}`);
  if (s.minHeight !== undefined)
    flexible.push(`minHeight: ${fmtNum(s.minHeight)}`);
  if (s.expandHeight) flexible.push("maxHeight: .infinity");
  else if (s.maxHeight !== undefined)
    flexible.push(`maxHeight: ${fmtNum(s.maxHeight)}`);
  if (flexible.length) lines.push(`${indent}.frame(${flexible.join(", ")})`);

  // The outer frame caps the proposal sent to the inner expanding frame.
  const caps: string[] = [];
  if (s.expandWidth && s.maxWidth !== undefined)
    caps.push(`maxWidth: ${fmtNum(s.maxWidth)}`);
  if (s.expandHeight && s.maxHeight !== undefined)
    caps.push(`maxHeight: ${fmtNum(s.maxHeight)}`);
  if (caps.length) lines.push(`${indent}.frame(${caps.join(", ")})`);

  return lines;
}

// Xcode 16 and older deployment targets retain the spacing approximation.
const ABSOLUTE_LEADING = `private extension View {
    @ViewBuilder
    func dotAbsoluteLeading<Fallback: View>(_ points: CGFloat, fallback: (Self) -> Fallback) -> some View {
#if compiler(>=6.2)
        if #available(iOS 26, macOS 26, tvOS 26, watchOS 26, visionOS 26, *) {
            self.lineHeight(.exact(points: points))
        } else {
            fallback(self)
        }
#else
        fallback(self)
#endif
    }
}`;

function emitTypography(ir: DotIR, indent: string): string[] {
  const lines: string[] = [];
  const t = ir.typography;
  if (!t) return lines;

  // Font
  if (t.fontSize !== undefined) {
    const parts: string[] = [];
    if (t.fontSize !== undefined) parts.push(`size: ${fmtNum(t.fontSize)}`);
    if (t.fontWeight !== undefined) {
      const w = SWIFT_FONT_WEIGHT[t.fontWeight] ?? ".regular";
      parts.push(`weight: ${w}`);
    }
    lines.push(`${indent}.font(.system(${parts.join(", ")}))`);
  } else if (t.fontWeight !== undefined) {
    // Weight alone must not invent a size or call a nonexistent overload.
    lines.push(
      `${indent}.fontWeight(${SWIFT_FONT_WEIGHT[t.fontWeight] ?? ".regular"})`,
    );
  }

  // Font style (italic)
  if (t.fontStyle === "italic") {
    lines.push(`${indent}.italic()`);
  }

  // Text alignment
  if (t.textAlign) {
    const align = SWIFT_TEXT_ALIGN[t.textAlign] ?? ".leading";
    lines.push(`${indent}.multilineTextAlignment(${align})`);
  }

  // Letter spacing
  if (t.letterSpacing !== undefined) {
    lines.push(`${indent}.tracking(${fmtNum(t.letterSpacing)})`);
  }

  const spacing = ((t.lineHeight ?? 1) - 1) * (t.fontSize ?? 16);
  const legacy = spacing > 0 ? `.lineSpacing(${fmtNum(spacing)})` : "";
  if (t.lineHeightPx !== undefined) {
    lines.push(
      `${indent}.dotAbsoluteLeading(${fmtNum(t.lineHeightPx)}) { $0${legacy} }`,
    );
  } else if (legacy) {
    lines.push(indent + legacy);
  }

  // Text decoration
  if (t.textDecoration === "underline") {
    lines.push(`${indent}.underline()`);
  } else if (t.textDecoration === "line-through") {
    lines.push(`${indent}.strikethrough()`);
  }

  return lines;
}

function emitShadow(shadow: IRShadow, indent: string): string {
  const color = swiftColor(shadow.color, shadow.opacity);
  return `${indent}.shadow(color: ${color}, radius: ${fmtNum(shadow.blur / 2)}, x: ${fmtNum(shadow.offsetX)}, y: ${fmtNum(shadow.offsetY)})`;
}

function emitBorderRadius(radius: IRBorderRadius): string | undefined {
  const { topLeft, topRight, bottomLeft, bottomRight } = radius;
  // Uniform
  if (
    topLeft !== undefined &&
    topRight !== undefined &&
    bottomLeft !== undefined &&
    bottomRight !== undefined &&
    absoluteNumbersEqual(topLeft, topRight) &&
    absoluteNumbersEqual(topRight, bottomLeft) &&
    absoluteNumbersEqual(bottomLeft, bottomRight)
  ) {
    return fmtNum(topLeft);
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// SwiftEmitter
// ---------------------------------------------------------------------------

export class SwiftEmitter implements DotEmitter {
  readonly target: CodegenTarget = "swift";
  private hasAbsoluteLeading = false;
  private hasStacks = false;
  private hasFlexChildren = false;
  private fragments: string[] = [];
  private collectedColors: Map<string, string> = new Map(); // hex → name

  emit(ir: DotIR): string {
    const funcName = swiftFuncName(ir.name);
    const lines: string[] = [];
    const indent = "            ";

    // Collect colors for palette
    this.collectColors(ir);

    // The parent stack owns spacing between children.
    for (const [axis, n] of [
      ["Row", ir.layout?.rowGap ?? ir.layout?.gap],
      ["Column", ir.layout?.columnGap ?? ir.layout?.gap],
    ] as const) {
      if (n !== undefined)
        lines.push(
          `    static var ${funcName}${axis}Gap: CGFloat { ${fmtNum(n)} }`,
        );
    }

    const stack = stackAlignment(ir.layout);
    if (stack) {
      this.hasStacks = true;
      const distribution = stack.main.replace(/^(flex|space)-/, "");
      const cross =
        stack.cross === "center" ? 0.5 : stack.cross === "flex-end" ? 1 : 0;
      lines.push(
        "    @available(iOS 16.0, macOS 13.0, tvOS 16.0, watchOS 9.0, *)",
        `    static var ${funcName}Layout: some Layout {`,
        `        DotStackLayout(row: ${stack.row}, gap: ${fmtNum(stack.gap)}, distribution: .${distribution}, cross: ${cross})`,
        "    }",
      );
    }

    // Build modifier chain
    lines.push(`    /// dot: "${ir.input}"`);
    lines.push(`    func ${funcName}() -> some View {`);
    lines.push("        self");
    if (ir.textLayout) {
      lines.push(`${indent}.lineLimit(${ir.textLayout.maxLines})`);
      lines.push(`${indent}.truncationMode(.tail)`);
    }

    // Padding
    if (ir.padding) {
      lines.push(emitPadding(ir.padding, indent));
    }

    // Frame (sizing)
    lines.push(...emitFrame(ir, indent));

    // Background color
    if (ir.colors?.background) {
      lines.push(`${indent}.background(${swiftColor(ir.colors.background)})`);
    }

    // Text color
    if (ir.colors?.text) {
      lines.push(`${indent}.foregroundColor(${swiftColor(ir.colors.text)})`);
    }

    // Typography
    if (ir.typography?.lineHeightPx !== undefined) this.hasAbsoluteLeading = true;
    lines.push(...emitTypography(ir, indent));

    // Border + radius
    if (ir.border) {
      const radius = ir.border.radius;
      const side = ir.border.side;
      const radiusStr = radius ? emitBorderRadius(radius) : undefined;

      if (radiusStr && side?.width) {
        // Border with radius: use overlay with RoundedRectangle
        const borderColor = side.color ? swiftColor(side.color) : "Color.gray";
        lines.push(
          `${indent}.clipShape(RoundedRectangle(cornerRadius: ${radiusStr}))`,
        );
        lines.push(
          `${indent}.overlay(RoundedRectangle(cornerRadius: ${radiusStr}).stroke(${borderColor}, lineWidth: ${fmtNum(side.width)}))`,
        );
      } else if (radiusStr) {
        // Radius only
        lines.push(
          `${indent}.clipShape(RoundedRectangle(cornerRadius: ${radiusStr}))`,
        );
      } else if (side?.width) {
        // Border only (no radius)
        const borderColor = side.color ? swiftColor(side.color) : "Color.gray";
        lines.push(
          `${indent}.overlay(Rectangle().stroke(${borderColor}, lineWidth: ${fmtNum(side.width)}))`,
        );
      }
    }

    // Shadow
    if (ir.shadows && ir.shadows.length > 0) {
      for (const shadow of ir.shadows) {
        lines.push(emitShadow(shadow, indent));
      }
    }

    // Opacity
    if (ir.opacity !== undefined) {
      lines.push(`${indent}.opacity(${fmtNum(ir.opacity)})`);
    }

    // Aspect ratio
    if (ir.aspectRatio !== undefined) {
      lines.push(
        `${indent}.aspectRatio(${fmtNum(ir.aspectRatio)}, contentMode: .fit)`,
      );
    }

    // Z-index
    if (ir.zIndex !== undefined) {
      lines.push(`${indent}.zIndex(${fmtNum(ir.zIndex)})`);
    }

    // Transform: rotation
    if (ir.transform?.rotate !== undefined) {
      lines.push(
        `${indent}.rotationEffect(.degrees(${fmtNum(ir.transform.rotate)}))`,
      );
    }

    // Transform: scale
    if (
      ir.transform?.scaleX !== undefined ||
      ir.transform?.scaleY !== undefined
    ) {
      const sx = ir.transform?.scaleX ?? 1;
      const sy = ir.transform?.scaleY ?? 1;
      if (sx === sy) {
        lines.push(`${indent}.scaleEffect(${fmtNum(sx)})`);
      } else {
        lines.push(`${indent}.scaleEffect(x: ${fmtNum(sx)}, y: ${fmtNum(sy)})`);
      }
    }

    // Transform: offset (translate)
    if (
      ir.transform?.translateX !== undefined ||
      ir.transform?.translateY !== undefined
    ) {
      const tx = ir.transform?.translateX ?? 0;
      const ty = ir.transform?.translateY ?? 0;
      lines.push(`${indent}.offset(x: ${fmtNum(tx)}, y: ${fmtNum(ty)})`);
    }

    const flex = emitFlexChild(ir.flexChild);
    if (flex) {
      this.hasFlexChildren = true;
      lines.push(indent + flex);
    }
    lines.push("    }");

    const fragment = lines.join("\n");
    this.fragments.push(fragment);
    return fragment;
  }

  finalize(moduleName: string): string {
    const sections: string[] = [];

    // Header
    sections.push(`// ${moduleName}.swift — Generated by dot codegen`);
    sections.push(
      "// Do not edit manually. Regenerate with: dot-codegen --target swift",
    );
    sections.push("");
    sections.push("import SwiftUI");
    sections.push("");

    // Color hex extension
    sections.push(COLOR_HEX_EXTENSION);
    sections.push("");

    // Color palette (if any colors collected)
    if (this.collectedColors.size > 0) {
      sections.push("// MARK: - Color Palette");
      sections.push("");
      sections.push("extension Color {");
      for (const [hex, name] of this.collectedColors) {
        sections.push(`    static let ${name} = ${swiftColor(hex)}`);
      }
      sections.push("}");
      sections.push("");
    }

    // Style modifiers
    if (this.hasAbsoluteLeading) sections.push(ABSOLUTE_LEADING, "");
    if (this.hasStacks || this.hasFlexChildren) sections.push(SWIFT_FLEX, "");
    if (this.hasStacks) sections.push(SWIFT_STACK, "");
    sections.push("// MARK: - Style Modifiers");
    sections.push("");
    sections.push("extension View {");
    sections.push(this.fragments.join("\n\n"));
    sections.push("}");
    sections.push("");

    return sections.join("\n");
  }

  // ── Internal ──

  private collectColors(ir: DotIR): void {
    if (ir.colors?.background) this.addColor(ir.colors.background);
    if (ir.colors?.text) this.addColor(ir.colors.text);
    if (ir.colors?.border) this.addColor(ir.colors.border);
    if (ir.border?.side?.color) this.addColor(ir.border.side.color);
    if (ir.shadows) {
      for (const s of ir.shadows) this.addColor(s.color);
    }
  }

  private addColor(hex: string): void {
    // Skip non-hex colors and already known
    if (!hex.startsWith("#") || this.collectedColors.has(hex)) return;
    // Generate a name from hex: #2b6cd6 → dot2b6cd6
    const cleanHex = hex.replace("#", "");
    this.collectedColors.set(hex, `dot${cleanHex}`);
  }
}

// ---------------------------------------------------------------------------
// Color(hex:) extension — included in every generated file
// ---------------------------------------------------------------------------

const COLOR_HEX_EXTENSION = `// MARK: - Color Hex Extension

extension Color {
    init(hex: String) {
        let hex = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: hex).scanHexInt64(&int)
        let a, r, g, b: UInt64
        switch hex.count {
        case 3:
            (a, r, g, b) = (255, (int >> 8) * 17, (int >> 4 & 0xF) * 17, (int & 0xF) * 17)
        case 6:
            (a, r, g, b) = (255, int >> 16, int >> 8 & 0xFF, int & 0xFF)
        case 8:
            (a, r, g, b) = (int >> 24, int >> 16 & 0xFF, int >> 8 & 0xFF, int & 0xFF)
        default:
            (a, r, g, b) = (255, 0, 0, 0)
        }
        self.init(
            .sRGB,
            red: Double(r) / 255,
            green: Double(g) / 255,
            blue: Double(b) / 255,
            opacity: Double(a) / 255
        )
    }
}`;

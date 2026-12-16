/**
 * Compose Emitter — generates Jetpack Compose Modifier code from DotIR.
 *
 * Output structure:
 *   1. Package declaration + imports
 *   2. Color palette object (DotColors)
 *   3. Style modifier extension functions (Modifier.dotCardBase())
 */

import {
  composeChild,
  composeFlex,
  flexChildType,
  flexAllocator,
} from "./compose-flex";
import { composeStack } from "./compose-stack";
import type { DotIR, IREdgeInsets, IRShadow, IRBorderRadius } from "./ir";
import type { DotEmitter, CodegenTarget } from "./emitter";
import { normalizeCodegenColor, normalizeCodegenRgb } from "./color";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Format number: strip trailing zeros */
function fmtNum(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return parseFloat(n.toFixed(4)).toString();
}

/** Format as Compose dp literal */
function dp(n: number): string {
  return `${fmtNum(n)}.dp`;
}

/** Convert hex color to Compose Color() expression */
function composeColor(hex: string, opacity?: number): string {
  const normalized = normalizeCodegenColor(hex);
  if (normalized) {
    hex = normalized.hex;
    opacity = normalized.opacity * (opacity ?? 1);
  }
  // Handle rgb/rgba strings
  const rgb = normalizeCodegenRgb(hex);
  if (rgb) {
    const h = `0xFF${rgb.hex.slice(1)}`;
    const effectiveOpacity = opacity !== undefined ? opacity : rgb.opacity;
    if (effectiveOpacity < 1) {
      return `Color(${h}).copy(alpha = ${fmtNum(effectiveOpacity)}f)`;
    }
    return `Color(${h})`;
  }

  // Hex string — convert to 0xAARRGGBB format
  const clean = hex.replace("#", "");
  const argb = `0xFF${clean}`;

  if (opacity !== undefined && opacity < 1) {
    return `Color(${argb}).copy(alpha = ${fmtNum(opacity)}f)`;
  }
  return `Color(${argb})`;
}

/** Sanitize a style name for Kotlin function naming (camelCase) */
function kotlinFuncName(name: string): string {
  return `dot${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

// ---------------------------------------------------------------------------
// Mapping tables
// ---------------------------------------------------------------------------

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
    return `${indent}.padding(${dp(top)})`;
  }
  // Per-edge
  const parts: string[] = [];
  if (top !== undefined) parts.push(`top = ${dp(top)}`);
  if (bottom !== undefined) parts.push(`bottom = ${dp(bottom)}`);
  if (left !== undefined) parts.push(`start = ${dp(left)}`);
  if (right !== undefined) parts.push(`end = ${dp(right)}`);
  return `${indent}.padding(${parts.join(", ")})`;
}

function textStyleArgs(ir: DotIR): string[] {
  const args: string[] = [];
  const color = ir.colors?.text;
  if (color && (normalizeCodegenColor(color) || normalizeCodegenRgb(color)))
    args.push(`color = ${composeColor(color)}`);
  const t = ir.typography;
  if (!t) return args;
  if (t.fontSize !== undefined)
    args.push(`fontSize = ${fmtNum(t.fontSize)}.sp`);
  const weight = Number(t.fontWeight);
  if (Number.isInteger(weight) && weight >= 1 && weight <= 1000)
    args.push(`fontWeight = FontWeight(${weight})`);
  if (t.fontStyle === "italic" || t.fontStyle === "normal")
    args.push(
      `fontStyle = FontStyle.${t.fontStyle === "italic" ? "Italic" : "Normal"}`,
    );
  const family = t.fontFamily
    ?.split(",")
    .map((name) => name.trim())
    .find((name) => ["monospace", "serif", "sans-serif"].includes(name));
  if (family)
    args.push(
      `fontFamily = FontFamily.${family === "monospace" ? "Monospace" : family === "serif" ? "Serif" : "SansSerif"}`,
    );
  if (t.letterSpacingEm !== undefined)
    args.push(`letterSpacing = ${fmtNum(t.letterSpacingEm)}.em`);
  else if (t.letterSpacing !== undefined)
    args.push(`letterSpacing = ${fmtNum(t.letterSpacing)}.sp`);
  if (t.lineHeightPx !== undefined && t.lineHeightPx >= 0)
    args.push(`lineHeight = ${fmtNum(t.lineHeightPx)}.sp`);
  else if (
    t.lineHeight !== undefined &&
    t.lineHeight >= 0 &&
    Number.isFinite(t.lineHeight)
  )
    args.push(`lineHeight = ${fmtNum(t.lineHeight)}.em`);
  const align = t.textAlign;
  if (
    align &&
    ["left", "right", "center", "justify", "start", "end"].includes(align)
  )
    args.push(
      `textAlign = TextAlign.${align[0].toUpperCase() + align.slice(1)}`,
    );
  if (t.textDecoration === "underline")
    args.push("textDecoration = TextDecoration.Underline");
  if (t.textDecoration === "line-through")
    args.push("textDecoration = TextDecoration.LineThrough");
  if (t.textDecoration === "none")
    args.push("textDecoration = TextDecoration.None");
  return args;
}

function emitSize(ir: DotIR, indent: string): string[] {
  const lines: string[] = [];
  const s = ir.sizing;
  if (!s) return lines;

  // Constraints
  if (s.minWidth !== undefined)
    lines.push(`${indent}.widthIn(min = ${dp(s.minWidth)})`);
  if (s.maxWidth !== undefined)
    lines.push(`${indent}.widthIn(max = ${dp(s.maxWidth)})`);
  if (s.minHeight !== undefined)
    lines.push(`${indent}.heightIn(min = ${dp(s.minHeight)})`);
  if (s.maxHeight !== undefined)
    lines.push(`${indent}.heightIn(max = ${dp(s.maxHeight)})`);

  // Fixed dimensions
  if (s.width !== undefined && s.height !== undefined)
    lines.push(
      `${indent}.size(width = ${dp(s.width)}, height = ${dp(s.height)})`,
    );
  else if (s.width !== undefined) lines.push(`${indent}.width(${dp(s.width)})`);
  else if (s.height !== undefined)
    lines.push(`${indent}.height(${dp(s.height)})`);

  // Expand width/height
  if (s.expandWidth) {
    lines.push(`${indent}.fillMaxWidth()`);
  }
  if (s.expandHeight) {
    lines.push(`${indent}.fillMaxHeight()`);
  }

  return lines;
}

function emitBorderRadius(radius: IRBorderRadius): string | undefined {
  const { topLeft, topRight, bottomLeft, bottomRight } = radius;
  // Uniform
  if (
    topLeft === topRight &&
    topRight === bottomLeft &&
    bottomLeft === bottomRight &&
    topLeft !== undefined
  ) {
    if (topLeft >= 9999) return "CircleShape";
    return `RoundedCornerShape(${dp(topLeft)})`;
  }
  // Per-corner
  const parts: string[] = [];
  if (topLeft !== undefined) parts.push(`topStart = ${dp(topLeft)}`);
  if (topRight !== undefined) parts.push(`topEnd = ${dp(topRight)}`);
  if (bottomLeft !== undefined) parts.push(`bottomStart = ${dp(bottomLeft)}`);
  if (bottomRight !== undefined) parts.push(`bottomEnd = ${dp(bottomRight)}`);
  return `RoundedCornerShape(${parts.join(", ")})`;
}

function emitShadow(shadow: IRShadow, indent: string): string {
  const color = composeColor(shadow.color, shadow.opacity);
  const elevation = Math.max(1, Math.round(shadow.blur / 2));
  return `${indent}.shadow(elevation = ${dp(elevation)}, shape = RoundedCornerShape(0.dp), ambientColor = ${color}, spotColor = ${color})`;
}

// ---------------------------------------------------------------------------
// ComposeEmitter
// ---------------------------------------------------------------------------

export class ComposeEmitter implements DotEmitter {
  readonly target: CodegenTarget = "compose";
  private hasFlex = false;
  private hasChild = false;
  private hasTextStyles = false;
  private fragments: string[] = [];
  private collectedColors: Map<string, string> = new Map(); // hex → name

  emit(ir: DotIR): string {
    const funcName = kotlinFuncName(ir.name);
    const lines: string[] = [];
    const indent = "        ";

    // Collect colors
    this.collectColors(ir);

    // The parent stack owns spacing between children.
    for (const [axis, n] of [
      ["Row", ir.layout?.rowGap ?? ir.layout?.gap],
      ["Column", ir.layout?.columnGap ?? ir.layout?.gap],
    ] as const) {
      if (n !== undefined)
        lines.push(`    val ${funcName}${axis}Gap = ${fmtNum(n)}.dp`);
    }

    lines.push(...composeStack(funcName, ir.layout, dp));
    const child = ir.flexChild && composeChild(funcName, ir.flexChild);
    if (child) {
      this.hasChild = true;
      lines.push(child);
    }
    const policy = composeFlex(funcName, ir.layout, dp);
    if (policy) {
      this.hasFlex = true;
      lines.push(policy);
    }
    const args = textStyleArgs(ir);
    if (args.length) {
      this.hasTextStyles = true;
      lines.push(`    val ${funcName}TextStyle = TextStyle(`);
      for (const arg of args) lines.push(`${indent}${arg},`);
      lines.push("    )");
    }

    // Compose consumes line limits on Text itself, outside the Modifier chain.
    if (ir.textLayout) {
      lines.push(
        `    const val ${funcName}MaxLines: Int = ${ir.textLayout.maxLines}`,
      );
      lines.push(
        `    val ${funcName}Overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis`,
      );
      lines.push(
        `    /** Pass ${funcName}MaxLines and ${funcName}Overflow to Text alongside this modifier. */`,
      );
    }

    // Build modifier chain
    if (!ir.textLayout) lines.push(`    /** dot: "${ir.input}" */`);
    lines.push(`    fun Modifier.${funcName}(): Modifier = this`);

    // Size
    lines.push(...emitSize(ir, indent));

    // Background + border radius
    const hasRadius = ir.border?.radius;
    const radiusStr = hasRadius ? emitBorderRadius(hasRadius) : undefined;

    if (ir.colors?.background) {
      const bgColor = composeColor(ir.colors.background);
      if (radiusStr) {
        lines.push(`${indent}.background(${bgColor}, ${radiusStr})`);
      } else {
        lines.push(`${indent}.background(${bgColor})`);
      }
    }

    // Border
    if (ir.border?.side?.width) {
      const borderColor = ir.border.side.color
        ? composeColor(ir.border.side.color)
        : "Color.Gray";
      const shape = radiusStr ?? "RectangleShape";
      lines.push(
        `${indent}.border(${dp(ir.border.side.width)}, ${borderColor}, ${shape})`,
      );
    }

    // Clip shape (without border, just radius)
    if (radiusStr && !ir.colors?.background && !ir.border?.side?.width) {
      lines.push(`${indent}.clip(${radiusStr})`);
    }

    // Shadow
    if (ir.shadows && ir.shadows.length > 0) {
      // Use the first shadow for Compose (primary shadow)
      lines.push(emitShadow(ir.shadows[0], indent));
    }

    // Opacity
    if (ir.opacity !== undefined) {
      lines.push(`${indent}.alpha(${fmtNum(ir.opacity)}f)`);
    }

    // Aspect ratio
    if (ir.aspectRatio !== undefined) {
      lines.push(`${indent}.aspectRatio(${fmtNum(ir.aspectRatio)}f)`);
    }

    // Z-index
    if (ir.zIndex !== undefined) {
      lines.push(`${indent}.zIndex(${fmtNum(ir.zIndex)}f)`);
    }

    // Transform: rotation
    if (ir.transform?.rotate !== undefined) {
      lines.push(`${indent}.rotate(${fmtNum(ir.transform.rotate)}f)`);
    }

    // Transform: scale
    if (
      ir.transform?.scaleX !== undefined ||
      ir.transform?.scaleY !== undefined
    ) {
      const sx = ir.transform?.scaleX ?? 1;
      const sy = ir.transform?.scaleY ?? 1;
      if (sx === sy) {
        lines.push(`${indent}.scale(${fmtNum(sx)}f)`);
      } else {
        lines.push(
          `${indent}.scale(scaleX = ${fmtNum(sx)}f, scaleY = ${fmtNum(sy)}f)`,
        );
      }
    }

    // Transform: offset (translate)
    if (
      ir.transform?.translateX !== undefined ||
      ir.transform?.translateY !== undefined
    ) {
      const tx = ir.transform?.translateX ?? 0;
      const ty = ir.transform?.translateY ?? 0;
      lines.push(`${indent}.offset(x = ${dp(tx)}, y = ${dp(ty)})`);
    }

    // Compose applies modifiers from the outside in. Padding belongs inside
    // the measured and painted box, including its border and aspect ratio.
    if (ir.padding) lines.push(emitPadding(ir.padding, indent));

    const fragment = lines.join("\n");
    this.fragments.push(fragment);
    return fragment;
  }

  finalize(moduleName: string): string {
    const sections: string[] = [];

    // Header
    sections.push(`// ${moduleName}.kt — Generated by dot codegen`);
    sections.push(
      "// Do not edit manually. Regenerate with: dot-codegen --target compose",
    );
    sections.push("");
    sections.push("package com.hualabs.dot.generated");
    sections.push("");

    // Imports
    sections.push("import androidx.compose.foundation.background");
    sections.push("import androidx.compose.foundation.border");
    sections.push("import androidx.compose.foundation.layout.*");
    sections.push("import androidx.compose.foundation.shape.CircleShape");
    sections.push(
      "import androidx.compose.foundation.shape.RoundedCornerShape",
    );
    sections.push("import androidx.compose.runtime.Composable");
    sections.push("import androidx.compose.ui.Modifier");
    sections.push("import androidx.compose.ui.draw.alpha");
    sections.push("import androidx.compose.ui.draw.clip");
    sections.push("import androidx.compose.ui.draw.rotate");
    sections.push("import androidx.compose.ui.draw.scale");
    sections.push("import androidx.compose.ui.draw.shadow");
    sections.push("import androidx.compose.ui.graphics.Color");
    sections.push("import androidx.compose.ui.graphics.RectangleShape");
    if (this.hasTextStyles) {
      sections.push("import androidx.compose.ui.text.TextStyle");
      sections.push("import androidx.compose.ui.text.font.FontFamily");
      sections.push("import androidx.compose.ui.text.font.FontStyle");
      sections.push("import androidx.compose.ui.text.font.FontWeight");
      sections.push("import androidx.compose.ui.text.style.TextAlign");
      sections.push("import androidx.compose.ui.text.style.TextDecoration");
      sections.push("import androidx.compose.ui.unit.em");
    }
    sections.push("import androidx.compose.ui.unit.dp");
    sections.push("import androidx.compose.ui.unit.sp");
    sections.push("import androidx.compose.ui.zIndex");
    sections.push("");

    if (this.hasFlex)
      sections.push(
        "import androidx.compose.ui.layout.MeasurePolicy",
        "import androidx.compose.ui.unit.Constraints",
        "import androidx.compose.ui.unit.constrainWidth",
        "import androidx.compose.ui.unit.constrainHeight",
        "import kotlin.math.roundToInt",
        "",
      );
    // Color palette
    if (this.collectedColors.size > 0) {
      sections.push("/** Color palette generated from dot utility styles */");
      sections.push("object DotColors {");
      for (const [hex, name] of this.collectedColors) {
        sections.push(`    val ${name} = ${composeColor(hex)}`);
      }
      sections.push("}");
      sections.push("");
    }

    // Style modifiers
    sections.push("/** Style modifiers generated from dot utility strings */");
    sections.push(`object ${moduleName} {`);
    if (this.hasFlex || this.hasChild) sections.push(flexChildType);
    if (this.hasFlex) sections.push(flexAllocator);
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
    if (!hex.startsWith("#") || this.collectedColors.has(hex)) return;
    const cleanHex = hex.replace("#", "");
    this.collectedColors.set(hex, `dot${cleanHex}`);
  }
}

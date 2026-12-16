import { stackAlignment } from "./stack";
import type { IRLayout } from "./ir";

// Compose's stock distributed arrangements have zero spacing. Reserve the
// minimum during measurement and distribute only the remaining pixels.
export function composeStack(
  name: string,
  layout: IRLayout | undefined,
  dp: (n: number) => string,
) {
  const stack = stackAlignment(layout);
  if (!stack) return [];
  const { row, main, cross, gap } = stack;
  const axis = row ? "Horizontal" : "Vertical";
  const opposite = row ? "Vertical" : "Horizontal";
  const alignment = (value: string, horizontal: boolean) => {
    if (value === "center")
      return horizontal ? "CenterHorizontally" : "CenterVertically";
    if (value === "flex-start") return horizontal ? "Start" : "Top";
    return horizontal ? "End" : "Bottom";
  };
  const lines = [
    `    val ${name}${opposite}Alignment = androidx.compose.ui.Alignment.${alignment(cross, !row)}`,
  ];
  const prefix = `    val ${name}${axis}Arrangement: Arrangement.${axis} = `;
  // SpacedBy clamps each child to the container, overlapping siblings
  // under pressure. Keep signed free space for start, center and end.
  const distributed = main.startsWith("space-");
  const stock = {
    "flex-start": row ? "Start" : "Top",
    center: "Center",
    "flex-end": row ? "End" : "Bottom",
    "space-between": "SpaceBetween",
    "space-around": "SpaceAround",
    "space-evenly": "SpaceEvenly",
  }[main];
  if (!gap && !distributed) {
    lines.push(prefix + "Arrangement." + stock);
    return lines;
  }
  const rtl = "layoutDirection == androidx.compose.ui.unit.LayoutDirection.Rtl";
  lines.push(
    prefix + `object : Arrangement.${axis} {`,
    `        override val spacing = ${dp(gap)}`,
    `        override fun androidx.compose.ui.unit.Density.arrange(totalSize: Int, sizes: IntArray, ${row ? "layoutDirection: androidx.compose.ui.unit.LayoutDirection, " : ""}outPositions: IntArray) {`,
    "            if (sizes.isEmpty()) return",
    "            val gapPx = spacing.roundToPx()",
    "            val available = totalSize - gapPx * sizes.lastIndex",
    distributed
      ? "            val extent = maxOf(available, sizes.sum())"
      : "            val extent = available",
    ...(row && distributed
      ? [`            val origin = if (${rtl}) available - extent else 0`]
      : []),
    `            with(Arrangement.${stock}) {`,
    `                arrange(extent, sizes, ${row ? "layoutDirection, " : ""}outPositions)`,
    "            }",
    "            for (i in sizes.indices) {",
    `                val index = ${row ? `if (${rtl}) sizes.lastIndex - i else i` : "i"}`,
    `                outPositions[i] += ${row && distributed ? "origin + " : ""}index * gapPx`,
    "            }",
    "        }",
    "    }",
  );
  return lines;
}

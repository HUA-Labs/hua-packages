import type { IRFlexChild, IRLayout } from "./ir";
import { stackAlignment } from "./stack";

function literal(n: number) {
  if (!Number.isFinite(n) || n < 0)
    throw new RangeError("Invalid Compose flex value");
  return Number.isInteger(n) && !String(n).includes("e") ? n + ".0" : String(n);
}

export function composeChild(
  name: string,
  child: IRFlexChild & { flexBasis?: number | "auto" | `${number}%` },
) {
  const { flexGrow, flexShrink, flexBasis } = child;
  if (
    flexGrow === undefined &&
    flexShrink === undefined &&
    flexBasis === undefined
  )
    return;
  const args = [];
  if (flexGrow !== undefined) args.push("grow = " + literal(flexGrow));
  if (flexShrink !== undefined) args.push("shrink = " + literal(flexShrink));
  if (typeof flexBasis === "number")
    args.push("basisDp = " + literal(flexBasis));
  else if (flexBasis && flexBasis !== "auto")
    args.push("percent = " + literal(Number(flexBasis.slice(0, -1))));
  return `    val ${name}Flex = FlexChild(${args.join(", ")})`;
}

// One descriptor per direct Layout child. Intrinsics give auto its preferred
// length without measuring a Measurable twice. Round edges, not each share.
export const flexChildType = `    data class FlexChild(
        val grow: Double = 0.0, val shrink: Double = 1.0,
        val basisDp: Double? = null, val percent: Double? = null
    )`;

export const flexAllocator = `    private fun allocate(children: List<FlexChild>, bases: DoubleArray, available: Int): IntArray {
        val sizes = bases.copyOf()
        val free = available - bases.sum()
        if (free > 0) {
            val divisor = maxOf(1.0, children.sumOf { it.grow })
            for (i in sizes.indices) sizes[i] += free * (children[i].grow / divisor)
        } else if (free < 0) {
            // Cap each pass by the original deficit and active unscaled factors.
            // Only the proportional shares use scaled shrink weights.
            val active = sizes.indices.filter { children[it].shrink > 0 }.toMutableList()
            var remaining = -free
            while (remaining > 0 && active.isNotEmpty()) {
                val factors = active.sumOf { children[it].shrink }
                val total = active.sumOf { children[it].shrink * bases[it] }
                if (total <= 0.0) break
                val deficit = minOf(remaining, -free * minOf(1.0, factors))
                val frozen = active.removeAll { i ->
                    val share = children[i].shrink * bases[i] / total
                    val next = bases[i] - deficit * share
                    sizes[i] = maxOf(0.0, next)
                    if (next < 0) remaining -= bases[i]
                    next < 0
                }
                if (!frozen) break
            }
        }
        var edge = 0.0
        return IntArray(sizes.size) { i ->
            val start = edge.roundToInt()
            edge += sizes[i]
            edge.roundToInt() - start
        }
    }`;

export function composeFlex(
  name: string,
  layout: IRLayout | undefined,
  dp: (n: number) => string,
) {
  if (!layout) return;
  const aligned = stackAlignment(layout);
  const stack =
    aligned ??
    stackAlignment({
      ...layout,
      justifyContent: layout.justifyContent ?? "flex-start",
    });
  if (!stack) return;
  const { row, gap } = stack;
  const main = row ? "Width" : "Height";
  const cross = row ? "Height" : "Width";
  const arrangement = name + (row ? "Horizontal" : "Vertical") + "Arrangement";
  const alignment = name + (row ? "Vertical" : "Horizontal") + "Alignment";
  const direction = row ? ", layoutDirection" : "";
  const arrange = aligned
    ? `with(${arrangement}) { arrange(extent, sizes${direction}, positions) }`
    : `for (i in 1 until sizes.size) positions[i] = positions[i - 1] + sizes[i - 1] + gap`;
  const offset = aligned
    ? `${alignment}.align(child.${cross.toLowerCase()}, cross${row ? "" : ", layoutDirection"})`
    : "0";
  return `    /** Pass to Layout with one descriptor per child, in content order. Requires a bounded main axis. */
    fun ${name}MeasurePolicy(children: List<FlexChild>) = MeasurePolicy { nodes, constraints ->
        require(nodes.size == children.size && constraints.hasBounded${main})
        val extent = constraints.max${main}
        val gap = ${dp(gap)}.roundToPx()
        val bases = DoubleArray(nodes.size) { i ->
            val spec = children[i]
            spec.basisDp?.times(density.toDouble())
                ?: spec.percent?.let { extent * it / 100.0 }
                ?: nodes[i].maxIntrinsic${main}(constraints.max${cross}).toDouble()
        }
        val sizes = allocate(children, bases, extent - gap * maxOf(0, nodes.lastIndex))
        val items = nodes.mapIndexed { i, node ->
            node.measure(Constraints(min${main} = sizes[i], max${main} = sizes[i], max${cross} = constraints.max${cross}))
        }
        val cross = constraints.constrain${cross}(items.maxOfOrNull { it.${cross.toLowerCase()} } ?: 0)
        val positions = IntArray(nodes.size)
        ${arrange}
        layout(${row ? "extent, cross" : "cross, extent"}) {
            items.forEachIndexed { i, child ->
                val offset = ${offset}
                child.${aligned ? "place" : "placeRelative"}(${row ? "positions[i], offset" : "offset, positions[i]"})
            }
        }
    }`;
}

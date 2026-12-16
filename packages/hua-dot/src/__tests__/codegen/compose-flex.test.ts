import { expect, it } from "vitest";
import { ComposeEmitter, codegen } from "../../codegen";

it("emits parent inputs independently of the existing modifier chain", () => {
  const emitter = new ComposeEmitter();
  for (const [name, flexBasis] of [
    ["fixed", 20],
    ["zero", 0],
    ["half", "50%"],
    ["natural", "auto"],
  ] as const) {
    const flexChild = { flexBasis, flexGrow: 2, flexShrink: 0 };
    emitter.emit({ name, input: name, flexChild });
  }
  const kt = emitter.finalize("Demo");
  expect(kt).toContain(
    "dotFixedFlex = FlexChild(grow = 2.0, shrink = 0.0, basisDp = 20.0)",
  );
  expect(kt).toContain(
    "dotZeroFlex = FlexChild(grow = 2.0, shrink = 0.0, basisDp = 0.0)",
  );
  expect(kt).toContain(
    "dotHalfFlex = FlexChild(grow = 2.0, shrink = 0.0, percent = 50.0)",
  );
  expect(kt).toContain("dotNaturalFlex = FlexChild(grow = 2.0, shrink = 0.0)");
  expect(kt).toContain("fun Modifier.dotHalf(): Modifier = this");
  expect(kt).not.toContain("MeasurePolicy");
});

it("uses the bounded inner axis for percentages and the appropriate intrinsic for auto", () => {
  const kt = codegen(
    [
      { name: "plain", input: "flex gap-2" },
      { name: "column", input: "flex-col gap-y-3 items-end justify-center" },
    ],
    new ComposeEmitter(),
  ).content;
  expect(kt.match(/private fun allocate\(/g)).toHaveLength(1);
  expect(kt).toContain("dotPlainMeasurePolicy");
  expect(kt).toContain("maxIntrinsicWidth(constraints.maxHeight)");
  expect(kt).toContain("maxIntrinsicHeight(constraints.maxWidth)");
  expect(kt).toContain("extent * it / 100.0");
  expect(kt).toContain("gap * maxOf(0, nodes.lastIndex)");
  // Arrangement returns absolute positions (including RTL mirroring).
  const row = kt
    .split("fun dotPlainMeasurePolicy")[1]
    .split("fun Modifier.dotPlain")[0];
  if (kt.includes("val dotPlainHorizontalArrangement")) {
    expect(row).toContain("with(dotPlainHorizontalArrangement)");
    expect(row).toContain("child.place(positions[i], offset)");
  } else {
    expect(row).toContain("positions[i - 1] + sizes[i - 1] + gap");
    expect(row).toContain("child.placeRelative(positions[i], offset)");
  }
  expect(kt).toContain("with(dotColumnVerticalArrangement)");
  expect(kt).toContain("dotColumnHorizontalAlignment.align");
  expect(kt).not.toContain(".weight(");
});

it.each([
  "grid",
  "flex flex-wrap",
  "flex-row-reverse",
  "flex items-stretch",
  "gap-2",
])("leaves %s to the host", (input) => {
  expect(
    codegen([{ name: "host", input }], new ComposeEmitter()).content,
  ).not.toContain("MeasurePolicy");
});

it("caps partial shares before scaling shrink and restarts from bases after freezing", () => {
  const emitter = new ComposeEmitter();
  emitter.emit({ name: "row", input: "flex", layout: { display: "flex" } });
  const flexChild = { flexGrow: 0.25, flexShrink: 0.25, flexBasis: 80 };
  emitter.emit({ name: "short", input: "short", flexChild });
  const kt = emitter.finalize("Demo");
  expect(kt).toContain("FlexChild(grow = 0.25, shrink = 0.25, basisDp = 80.0)");
  expect(kt).toContain("maxOf(1.0, children.sumOf { it.grow })");
  expect(kt).toContain("val factors = active.sumOf { children[it].shrink }");
  expect(kt).toContain("minOf(remaining, -free * minOf(1.0, factors))");
  expect(kt).toContain("val next = bases[i] - deficit * share");
  expect(kt).toContain("if (next < 0) remaining -= bases[i]");
});

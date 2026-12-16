import { expect, it } from "vitest";
import { codegen, ComposeEmitter, SwiftEmitter } from "../../codegen";

function stacks(input: string) {
  const defs = [{ name: "list", input }];
  return {
    swift: codegen(defs, new SwiftEmitter()).content,
    kt: codegen(defs, new ComposeEmitter()).content,
  };
}

it.each([
  ["flex", true, 8, "Horizontal", "Vertical", "CenterVertically"],
  ["flex flex-row", true, 8, "Horizontal", "Vertical", "CenterVertically"],
  ["flex flex-col", false, 12, "Vertical", "Horizontal", "CenterHorizontally"],
] as const)(
  "binds %s spacing once to the main axis",
  (input, row, gap, main, cross, center) => {
    const { swift, kt } = stacks(
      input + " items-center justify-between gap-x-2 gap-y-3",
    );
    expect(swift).toContain("static var dotListLayout: some Layout");
    expect(swift).toContain(
      `row: ${row}, gap: ${gap}, distribution: .between, cross: 0.5`,
    );
    expect(kt).toContain(
      `dotList${cross}Alignment = androidx.compose.ui.Alignment.${center}`,
    );
    expect(kt).toContain(`dotList${main}Arrangement: Arrangement.${main}`);
    expect(kt).toContain(`override val spacing = ${gap}.dp`);
    expect(kt).toContain("with(Arrangement.SpaceBetween)");
    expect(kt.includes("LayoutDirection.Rtl")).toBe(row);
  },
);

it.each([
  ["flex-row items-start justify-center", "center", 0, "Top", "Center"],
  ["flex-col items-end justify-start", "start", 1, "End", "Top"],
  ["flex-row items-end justify-end", "end", 1, "Bottom", "End"],
] as const)(
  "keeps explicit zero with %s",
  (input, main, cross, alignment, position) => {
    const { kt, swift } = stacks(input + " gap-0");
    expect(kt).toContain("Alignment." + alignment);
    expect(kt).toContain("= Arrangement." + position);
    expect(swift).toContain(`gap: 0, distribution: .${main}, cross: ${cross}`);
  },
);

it.each(["flex-row", "flex-col"])(
  "reserves gaps before simple %s placement",
  (direction) => {
    for (const main of ["start", "center", "end"]) {
      const { kt } = stacks(direction + " gap-2 justify-" + main);
      expect(kt).not.toContain("Arrangement.spacedBy");
      expect(kt).toContain(
        "val available = totalSize - gapPx * sizes.lastIndex",
      );
      expect(kt).toContain("val extent = available");
      expect(kt).toContain("outPositions[i] += index * gapPx");
    }
  },
);

it.each(["around", "evenly"])("bounds zero-gap %s distribution", (kind) => {
  const { kt, swift } = stacks("flex justify-" + kind);
  expect(kt).toContain(
    kind === "around" ? "Arrangement.SpaceAround" : "Arrangement.SpaceEvenly",
  );
  expect(kt).toContain("val extent = maxOf(available, sizes.sum())");
  expect(swift).toContain("distribution: ." + kind);
});

it.each([
  "grid items-center",
  "flex flex-wrap justify-between",
  "flex-row-reverse items-end",
  "flex-col-reverse items-center",
  "flex items-stretch",
  "flex items-baseline",
  "items-center",
])("does not invent a single-line arrangement for %s", (input) => {
  const { swift, kt } = stacks(input);
  expect(swift).not.toContain("DotStackLayout");
  expect(kt).not.toContain("Arrangement.");
});

it.each([
  ["flex gap-2", true, "Horizontal", "Vertical", "Start", "Top"],
  ["flex-row gap-x-2 gap-y-3", true, "Horizontal", "Vertical", "Start", "Top"],
  ["flex-col gap-x-3 gap-y-2", false, "Vertical", "Horizontal", "Top", "Start"],
] as const)(
  "defaults both axes to start and applies the main gap once for %s",
  (input, row, main, cross, start, alignment) => {
    const { swift, kt } = stacks(input);
    expect(swift.match(/DotStackLayout\(row:/g)).toHaveLength(1);
    expect(swift).toContain(
      `DotStackLayout(row: ${row}, gap: 8, distribution: .start, cross: 0)`,
    );
    expect(kt).toContain(`dotList${main}Arrangement: Arrangement.${main}`);
    expect(kt).toContain(
      `dotList${cross}Alignment = androidx.compose.ui.Alignment.${alignment}`,
    );
    expect(kt.match(/override val spacing = 8\.dp/g)).toHaveLength(1);
    expect(kt).toContain(`with(Arrangement.${start})`);
    expect(kt + swift).not.toContain(".padding(");
  },
);

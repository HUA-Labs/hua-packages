import { expect, it } from "vitest";
import { SwiftEmitter, resolveToIR } from "../../codegen";

it("passes grow and shrink from the child view to the parent layout", () => {
  const emitter = new SwiftEmitter();
  const [parent, child] = resolveToIR([
    { name: "list", input: "flex flex-col gap-x-4 gap-y-2" },
    { name: "item", input: "grow shrink-0" },
  ]);
  expect(emitter.emit(parent)).toContain("DotStackLayout(row: false, gap: 8");
  expect(emitter.emit(child)).toContain(
    ".dotFlexChild(grow: 1, shrink: 0, basis: .auto)",
  );
  expect(
    emitter.finalize("Styles").match(/struct DotFlex: LayoutValueKey/g),
  ).toHaveLength(1);
});

it.each([
  [0, ".points(0)"],
  [12.5, ".points(12.5)"],
  ["50%", ".percent(50)"],
  ["auto", ".auto"],
] as const)(
  "preserves an explicit %s basis with default factors",
  (flexBasis, expected) => {
    const child = {
      name: "child",
      input: "",
      flexChild: { flexGrow: 0, flexBasis },
    };
    const emitter = new SwiftEmitter();
    const code = emitter.emit(child);
    expect(code).toContain("grow: 0, shrink: 1, basis: " + expected);
    expect(emitter.finalize("Styles")).not.toContain("struct DotStackLayout");
  },
);

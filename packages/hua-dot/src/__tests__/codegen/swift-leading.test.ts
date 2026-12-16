import { expect, it } from "vitest";
import { SwiftEmitter, codegen } from "../../codegen";

function emit(input: string) {
  return codegen([{ name: "title", input }], new SwiftEmitter()).content;
}

it("preserves explicit leading with a legacy spacing fallback", () => {
  const title = emit("text-base font-bold leading-5 line-clamp-2");
  expect(title).toContain(".lineLimit(2)");
  expect(title).toContain(".dotAbsoluteLeading(20) { $0.lineSpacing(4) }");
  expect(title).toContain("self.lineHeight(.exact(points: points))");
  expect(title).toContain("#if compiler(>=6.2)");
  expect(title).toContain("if #available(iOS 26, macOS 26");
  expect(emit("text-base leading-[12px]")).toContain(
    ".dotAbsoluteLeading(12) { $0 }",
  );
});

it("leaves natural and relative line heights alone", () => {
  const natural = emit("text-base font-bold line-clamp-2");
  expect(natural).not.toContain("dotAbsoluteLeading");
  expect(natural).not.toContain(".lineSpacing(");
  const relative = emit("text-base leading-[1.5em]");
  expect(relative).not.toContain("dotAbsoluteLeading");
  expect(relative).toContain(".lineSpacing(8)");
});

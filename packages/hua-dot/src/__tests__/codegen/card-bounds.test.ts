import { expect, it } from "vitest";
import { resolveToIR, SwiftEmitter, ComposeEmitter } from "../../codegen";

function card(input: string) {
  const [ir] = resolveToIR([{ name: "card", input }]);
  return {
    sizing: ir.sizing,
    swift: new SwiftEmitter().emit(ir),
    compose: new ComposeEmitter().emit(ir),
  };
}

it("keeps padding inside the painted, capped card", () => {
  const { swift, compose } = card(
    "w-full max-w-64 h-16 p-4 bg-white border rounded-lg",
  );
  expect(compose).toMatch(
    /\.widthIn\(max = 256\.dp\).*\.height\(64\.dp\).*\.fillMaxWidth\(\).*\.background\(.*\.border\(.*\.padding\(16\.dp\)/s,
  );
  expect(swift).toMatch(
    /\.padding\(16\).*\.frame\(height: 64\).*\.frame\(maxWidth: \.infinity\).*\.frame\(maxWidth: 256\).*\.background\(/s,
  );
});
it("caps both expanding axes before painting", () => {
  const { swift, compose } = card("h-full max-h-32 w-full max-w-64");
  expect(swift).toContain(".frame(maxWidth: 256, maxHeight: 128)");
  expect(compose).toMatch(/heightIn\(max = 128\.dp\).*fillMaxHeight\(\)/s);
  expect(compose).toMatch(/widthIn\(max = 256\.dp\).*fillMaxWidth\(\)/s);
});
it("bounds fixed dimensions in the shared IR", () => {
  const { swift, compose } = card("w-64 max-w-32 h-8 min-h-16");
  expect(swift).toContain(".frame(width: 128, height: 64)");
  expect(compose).toContain(".size(width = 128.dp, height = 64.dp)");
});
it("honors minimums when bounds conflict and keeps zero caps", () => {
  expect(card("min-w-32 max-w-16 min-h-8 max-h-4").sizing).toEqual({
    minWidth: 128,
    maxWidth: 128,
    minHeight: 32,
    maxHeight: 32,
  });
  expect(card("w-32 max-w-0").sizing?.width).toBe(0);
});

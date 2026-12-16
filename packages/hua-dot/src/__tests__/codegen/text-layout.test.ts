import { expect, it } from "vitest";
import {
  codegen,
  ComposeEmitter,
  resolveToIR,
  SwiftEmitter,
} from "../../codegen";

it.each([
  ["truncate", 1],
  ["overflow-hidden whitespace-nowrap text-ellipsis", 1],
  ["!truncate", 1],
  ["line-clamp-2 truncate", 2],
  ["truncate line-clamp-2", 2],
  ["!line-clamp-[7]", 7],
  ["p-4 line-clamp-3", 3],
] as const)("carries %s through both text hosts", (input, count) => {
  const defs = [{ name: "headline", input }];
  expect(resolveToIR(defs)[0]?.textLayout).toEqual({
    maxLines: count,
    overflow: "ellipsis",
  });
  const swift = codegen(defs, new SwiftEmitter()).content;
  expect(swift).toContain(`.lineLimit(${count})`);
  expect(swift).toContain(".truncationMode(.tail)");
  const kt = codegen(defs, new ComposeEmitter()).content;
  expect(kt).toContain(`const val dotHeadlineMaxLines: Int = ${count}`);
  expect(kt).toContain(
    "val dotHeadlineOverflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis",
  );
  expect(kt).toContain("fun Modifier.dotHeadline(): Modifier");
});
it.each([
  "line-clamp-3 line-clamp-none",
  "truncate whitespace-normal",
  "truncate overflow-visible",
  "truncate text-clip",
  "text-ellipsis",
  "overflow-hidden",
  "whitespace-nowrap",
  "line-clamp-[abc]",
  "line-clamp-[2147483648]",
])("omits text limits for %s", (input) => {
  const defs = [{ name: "body", input }];
  expect(resolveToIR(defs)[0]?.textLayout).toBeUndefined();
  expect(codegen(defs, new SwiftEmitter()).content).not.toContain(
    ".lineLimit(",
  );
  expect(codegen(defs, new ComposeEmitter()).content).not.toContain(
    "dotBodyMaxLines",
  );
});

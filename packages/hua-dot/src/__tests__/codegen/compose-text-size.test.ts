import { expect, it } from "vitest";
import { ComposeEmitter, SwiftEmitter, codegen, toIR } from "../../codegen";

function emit(input: string) {
  return codegen([{ name: "headline", input }], new ComposeEmitter()).content;
}

it.each([
  ["w-32", ".width(128.dp)"],
  ["h-16", ".height(64.dp)"],
  ["w-full h-16 min-w-16", ".height(64.dp)"],
  ["h-full w-32", ".width(128.dp)"],
])("uses a single-axis modifier for %s", (input, expected) => {
  const kt = emit(input);
  expect(kt).toContain(expected);
  expect(kt).not.toContain(".size(");
  if (input.includes("w-full")) {
    expect(kt).toContain(".fillMaxWidth()");
    expect(kt).toContain(".widthIn(min = 64.dp)");
  }
  if (input.includes("h-full")) expect(kt).toContain(".fillMaxHeight()");
});

it("keeps text styling, line limits and modifier arguments together", () => {
  const kt = emit(
    "p-4 text-lg font-bold italic underline text-center tracking-wide leading-relaxed text-red-500 line-clamp-2",
  );
  for (const value of [
    "val dotHeadlineTextStyle = TextStyle(",
    "fontSize = 18.sp",
    "fontWeight = FontWeight(700)",
    "fontStyle = FontStyle.Italic",
    "textDecoration = TextDecoration.Underline",
    "textAlign = TextAlign.Center",
    "letterSpacing = 0.025.em",
    "lineHeight = 1.625.em",
    "color = Color(0xFFca2c22)",
    "dotHeadlineMaxLines: Int = 2",
    "TextOverflow.Ellipsis",
    ".padding(16.dp)",
  ])
    expect(kt).toContain(value);
});
it.each([
  ["font-mono", "FontFamily.Monospace"],
  ["font-serif", "FontFamily.Serif"],
  ["font-sans", "FontFamily.SansSerif"],
  ["line-through", "TextDecoration.LineThrough"],
  ["no-underline", "TextDecoration.None"],
  ["not-italic", "FontStyle.Normal"],
  ["leading-6", "lineHeight = 24.sp"],
  ["tracking-tight", "letterSpacing = -0.025.em"],
])("generates the text property for %s", (input, expected) =>
  expect(emit(input)).toContain(expected),
);

it("respects units, leaves contextual color to the host and omits empty styles", () => {
  const emitter = new ComposeEmitter();
  expect(
    emitter.emit(
      toIR("body", "", { color: "currentColor", fontFamily: "Custom" }),
    ),
  ).not.toContain("TextStyle");
  expect(
    emitter.emit(
      toIR("body", "", {
        fontSize: "20px",
        lineHeight: "1.5em",
        letterSpacing: "0.25rem",
      }),
    ),
  ).toContain("lineHeight = 1.5.em");
  expect(emitter.finalize("Styles")).toContain("letterSpacing = 4.sp");
  expect(emit("p-4")).not.toContain("TextStyle");
});

it.each(["24pt", "5vh", "3vw", "2ch", "-2px"])(
  "omits unsupported leading %s without losing font size",
  (value) => {
    const input = `text-lg leading-[${value}]`;
    const kt = emit(input);
    expect(kt).toContain("fontSize = 18.sp");
    expect(kt).not.toContain("lineHeight =");
    expect(
      codegen([{ name: "headline", input }], new SwiftEmitter()).content,
    ).not.toContain(".lineSpacing(");
  },
);
it.each([
  ["24px", "24.sp", 6],
  ["1.5rem", "24.sp", 6],
  ["1.5em", "1.5.em", 9],
  ["150%", "1.5.em", 9],
  ["1.5", "1.5.em", 9],
] as const)(
  "preserves supported leading %s for both text hosts",
  (value, expected, spacing) => {
    const ir = toIR("headline", "", {
      fontSize: "18px",
      lineHeight: value + " !important",
    });
    expect(new ComposeEmitter().emit(ir)).toContain("lineHeight = " + expected);
    expect(new SwiftEmitter().emit(ir)).toContain(`.lineSpacing(${spacing})`);
  },
);

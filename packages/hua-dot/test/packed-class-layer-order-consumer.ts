import { dot, dotMap, dotVariants } from "@hua-labs/dot";
import { dotCSS } from "@hua-labs/dot/class";

const specs = [
  {
    id: "padding",
    input: "p-4 pl-0 p-8",
    properties: ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"],
  },
  {
    id: "margin",
    input: "m-4 ml-0 m-8",
    properties: ["marginTop", "marginRight", "marginBottom", "marginLeft"],
  },
  {
    id: "border-width",
    input: "border-solid border-2 border-t-0 border-4",
    properties: [
      "borderTopWidth",
      "borderRightWidth",
      "borderBottomWidth",
      "borderLeftWidth",
    ],
  },
  {
    id: "border-color",
    input:
      "border-solid border-2 border-[#ff0000] border-t-[#000000] border-[#0000ff]",
    properties: [
      "borderTopColor",
      "borderRightColor",
      "borderBottomColor",
      "borderLeftColor",
    ],
  },
  {
    id: "radius",
    input: "rounded-lg rounded-tl-none rounded-xl",
    properties: [
      "borderTopLeftRadius",
      "borderTopRightRadius",
      "borderBottomRightRadius",
      "borderBottomLeftRadius",
    ],
  },
  {
    id: "important-side",
    input: "p-4 !pl-0 p-8",
    properties: ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"],
  },
  {
    id: "important-whole",
    input: "p-4 pl-0 !p-8",
    properties: ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"],
  },
  {
    id: "later-side-positive",
    input: "p-8 pl-0",
    properties: ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"],
  },
] as const;
type RecordStyle = Record<string, string | number | undefined>;
const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const declarations = (s: RecordStyle) =>
  Object.entries(s)
    .map(([k, v]) => kebab(k) + ":" + v)
    .join(";");
export const data = {
  root: specs.map((s) => ({ id: s.id, styles: dot(s.input) })),
  state: dotMap(
    "p-2 md:p-3 dark:p-4 hover:p-4 hover:pl-0 hover:p-8 md:hover:p-10 dark:hover:p-12",
    { breakpoint: "md", dark: true },
  ),
  variants: dotVariants({
    base: "rotate-45 opacity-50",
    variants: { selected: { true: "scale-110" } },
    compoundVariants: [
      { conditions: { selected: true }, dot: "translate-x-2" },
    ],
  })({ selected: true }),
  specs,
};
declare global {
  interface Window {
    compositionProof: typeof data;
  }
}
if (typeof document !== "undefined") {
  for (const s of specs) {
    const row = document.createElement("section");
    row.dataset.case = s.id;
    const current = document.createElement("button");
    current.id = s.id;
    current.type = "button";
    current.textContent = s.id;
    const control = document.createElement("button");
    control.id = s.id + "-control";
    control.type = "button";
    control.textContent = s.id + " native CSS";
    current.className = dotCSS(s.input).className;
    control.style.cssText = s.input
      .split(/\s+/)
      .map((token) => declarations(dot(token)))
      .join(";");
    row.append(current, control);
    document.body.append(row);
  }
  const contexts = [
    ["hover", "p-4 pl-0 p-8", "hover:p-4 hover:pl-0 hover:p-8"],
    ["responsive", "m-4 ml-0 m-8", "md:m-4 md:ml-0 md:m-8"],
    [
      "dark",
      "rounded-lg rounded-tl-none rounded-xl",
      "dark:rounded-lg dark:rounded-tl-none dark:rounded-xl",
    ],
  ];
  for (const [id, flat, input] of contexts) {
    const node = document.createElement("button"),
      ref = document.createElement("button");
    node.id = id;
    ref.id = id + "-control";
    node.textContent = id;
    ref.textContent = id + " native CSS";
    node.className = dotCSS(input).className;
    ref.style.cssText = flat
      .split(/\s+/)
      .map((t) => declarations(dot(t)))
      .join(";");
    const row = document.createElement("section");
    row.style.height = "200px";
    row.append(node, ref);
    document.body.append(row);
  }
  const ring =
    "ring-2 ring-red-500 shadow-sm md:shadow-lg dark:ring-green-500 hover:ring-4 focus:ring-blue-500";
  const gradient =
    "bg-gradient-to-r from-[#ff0000] to-[#0000ff] dark:via-[#ffffff] hover:from-[#00ff00] focus:to-[#000000]";
  for (const [id, input, expected] of [
    ["concurrent-ring", ring, "ring-4 ring-blue-500 shadow-lg"],
    [
      "concurrent-gradient",
      gradient,
      "bg-gradient-to-r from-[#00ff00] via-[#ffffff] to-[#000000]",
    ],
  ]) {
    const node = document.createElement("button"),
      ref = document.createElement("button");
    node.id = id;
    ref.id = id + "-control";
    node.textContent = id;
    ref.textContent = id + " native CSS";
    node.className = dotCSS(input).className;
    ref.style.cssText = declarations(dot(expected));
    const row = document.createElement("section");
    row.style.height = "200px";
    row.append(node, ref);
    document.body.append(row);
  }
  window.compositionProof = data;
}

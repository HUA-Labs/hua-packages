import { expect, it } from "vitest";
import { compileDotWebStyles } from "../web-styles";

it.each([
  ["md:border-t-4 lg:border-8", "border-top-width", "border-width"],
  ["md:border-4 lg:border-t-8", "border-width", "border-top-width"],
])("retains compiler order for %s", (input, first, last) => {
  const options = { variantMode: "style-map-inline" as const };
  const source = `lg:rounded-md ${input}`;
  const ordinary = compileDotWebStyles(source, options);
  const projected = compileDotWebStyles(source, {
    ...options,
    projectInlineBorder: true,
  });
  expect(
    projected.inlineBorderRules?.map(({ media, declarations }) => [
      media,
      declarations,
    ]),
  ).toEqual([
    [["(min-width: 768px)"], [[first, "4px"]]],
    [["(min-width: 1024px)"], [[last, "8px"]]],
  ]);
  expect(projected.css).toBe(ordinary.css);
  expect(projected.className).toBe(ordinary.className);
  expect(ordinary.inlineBorderRules).toBeUndefined();
});

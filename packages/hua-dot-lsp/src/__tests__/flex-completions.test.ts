import { describe, expect, it } from "vitest";
import { dot } from "@hua-labs/dot";
import { getCompletionByLabel } from "../completions.js";
import { flexCompletions } from "../flex-completions.js";

const extra = (prefix: string) =>
  flexCompletions(
    prefix,
    (label) => !!getCompletionByLabel(label),
    (token) => dot(token),
  );
describe("contextual flex suggestions", () => {
  it.each([
    ["grow-", "grow-3"],
    ["grow-3", "grow-3"],
    ["flex-shrink-7", "flex-shrink-7"],
    ["shrink-[0.5", "shrink-[0.5]"],
    ["basis-[120p", "basis-[120px]"],
    ["basis-[120px]", "basis-[120px]"],
    ["md:grow-3", "md:grow-3"],
  ])("completes %s", (prefix, label) => {
    expect(extra(prefix)?.map((item) => item.label)).toEqual([label]);
    expect(Object.keys(dot(label, { breakpoint: "md" }))).toHaveLength(1);
  });
  it("offers editable length and bounded unit choices", () => {
    expect(extra("basis-[")?.[0]).toMatchObject({
      label: "basis-[120px]",
      snippet: "basis-[${1:120}px]",
    });
    expect(extra("basis-[25")?.map((item) => item.label)).toEqual([
      "basis-[25px]",
      "basis-[25%]",
    ]);
  });
  it.each([
    "basis-30",
    "basis-[20em]",
    "grow-0.5",
    "grow-[-1]",
    "shrink-[1px]",
    "unknown:grow-3",
    "p-4",
  ])("does not invent %s", (prefix) => expect(extra(prefix) ?? []).toEqual([]));
  it.each(["grow-2", "shrink-10", "grow-[0.25]", "basis-20"])(
    "keeps %s in the catalog only",
    (label) => {
      expect(getCompletionByLabel(label)).toBeDefined();
      expect(extra(label)).toEqual([]);
    },
  );
});

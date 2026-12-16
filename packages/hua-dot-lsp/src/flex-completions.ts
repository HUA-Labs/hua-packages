import type { CompletionEntry } from "@hua-labs/dot/authoring";

type FlexEntry = CompletionEntry & { snippet?: string };

// Only complete the number in progress. Keep named basis steps in the catalog.
export function flexCompletions(
  prefix: string,
  known: (label: string) => boolean,
  resolve: (token: string) => object,
): FlexEntry[] | undefined {
  const match = /^((?:[^:\s]+:)?)(basis|(?:flex-)?(?:grow|shrink))-(.*)$/u.exec(
    prefix,
  );
  if (!match) return;
  const [, variant, name, value] = match;
  if (variant && !known(variant + "grow")) return;
  const basis = name === "basis";
  const property = basis
    ? "flexBasis"
    : name.endsWith("grow")
      ? "flexGrow"
      : "flexShrink";
  const candidates: string[] = [];
  if (value === "" || value === "[") {
    candidates.push(basis ? "[120px]" : value ? "[0.25]" : "3");
  } else if (!basis && /^\d+$/u.test(value)) {
    candidates.push(value);
  } else {
    const number = /^\[(\d+|\d*\.\d+)(px|p|%)?\]?$/u.exec(value);
    if (number && (basis || !number[2])) {
      const units = basis ? ["px", "%"] : [""];
      for (const unit of units) {
        const candidate = "[" + number[1] + unit + "]";
        if (candidate.startsWith(value)) candidates.push(candidate);
      }
    }
  }
  const entries: FlexEntry[] = [];
  for (const candidate of candidates) {
    const token = name + "-" + candidate;
    const label = variant + token;
    if (known(label)) continue;
    const style = resolve(token);
    const result = (style as Record<string, unknown>)[property];
    if (result == null || !Number.isFinite(parseFloat(String(result))))
      continue;
    entries.push({
      label,
      detail: property + ": " + result,
      ...(basis && (value === "" || value === "[")
        ? { snippet: variant + "basis-[${1:120}px]" }
        : {}),
    });
  }
  return entries;
}

/** Public results are recursively readonly; inputs remain caller-owned. */
export type DeepReadonly<T> = T extends object
  ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T;

/** Clone configuration/variant data without freezing or retaining caller aliases. */
export function snapshot<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Set) return new Set([...value].map(snapshot)) as T;
  if (Array.isArray(value)) return value.map(snapshot) as T;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, snapshot(item)]),
  ) as T;
}

const protectedValues = new WeakSet<object>();
/** Snapshot once into plain frozen data, preserving cache-hit identity. */
export function immutable<T>(value: T): DeepReadonly<T> {
  if (value === null || typeof value !== "object")
    return value as DeepReadonly<T>;
  if (protectedValues.has(value)) return value as DeepReadonly<T>;
  const copy = Array.isArray(value)
    ? value.map(immutable)
    : Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, immutable(item)]),
      );
  Object.freeze(copy);
  protectedValues.add(copy);
  return copy as DeepReadonly<T>;
}

/** Stable configuration namespace, independent of request/instance creation order. */
export function configNamespace(value: unknown): string {
  function canonical(v: unknown): string {
    if (v instanceof Set) return canonical([...v].sort());
    if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
    if (v && typeof v === "object")
      return `{${Object.keys(v)
        .sort()
        .map(
          (k) =>
            JSON.stringify(k) +
            ":" +
            canonical((v as Record<string, unknown>)[k]),
        )
        .join(",")}}`;
    return JSON.stringify(v) ?? "undefined";
  }
  // Two independently seeded 64-bit FNV streams; not a security/content-authentication digest.
  // Source consumers may use an older TypeScript target with a BigInt-capable runtime.
  let a = BigInt("14695981039346656037"),
    b = BigInt("7809847782465536322");
  const primeA = BigInt("1099511628211");
  const primeB = BigInt("14029467366897019727");
  for (const c of canonical(value)) {
    const n = BigInt(c.codePointAt(0)!);
    a = BigInt.asUintN(64, (a ^ n) * primeA);
    b = BigInt.asUintN(64, (b ^ n) * primeB);
  }
  return `i${a.toString(36)}${b.toString(36)}-`;
}

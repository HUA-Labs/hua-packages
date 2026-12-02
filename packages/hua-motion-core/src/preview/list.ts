import { useState } from "react";

/** For stable, unique React keys. Only items mounted in the same update share a delay sequence. */
export function useAppMotionList(
  keys: readonly string[],
): ReadonlyMap<string, number> {
  const [previous, setPrevious] = useState<ReadonlyMap<string, number>>(
    () => new Map(),
  );
  const current = new Map<string, number>();
  let added = 0;
  for (const key of keys) {
    if (current.has(key))
      throw new Error("App motion list keys must be unique");
    current.set(key, previous.get(key) ?? added++);
  }
  if (added || previous.size !== current.size) setPrevious(current);
  return current;
}

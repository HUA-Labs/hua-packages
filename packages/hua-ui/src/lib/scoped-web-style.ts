/** A deterministic React stylesheet resource key for scoped rules. */
export function scopedWebStyleId(prefix: string, css: string) {
  let left = 2166136261;
  let right = 5381;
  for (let index = 0; index < css.length; index++) {
    const character = css.charCodeAt(index);
    left = Math.imul(left ^ character, 16777619);
    right = Math.imul(right, 33) ^ character;
  }
  return `${prefix}-${(left >>> 0).toString(36)}-${(right >>> 0).toString(36)}`;
}

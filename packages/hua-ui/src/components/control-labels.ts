type Dictionary = Record<string, readonly [ko: string, en: string]>;

export type LabelOverrides<D extends Dictionary> = Partial<
  Record<keyof D, string>
>;

/** Keep Korean defaults. Formatting still receives the full caller locale. */
export function controlLabels<D extends Dictionary>(
  copy: D,
  locale: string,
  labels?: LabelOverrides<D>,
) {
  const language = isEnglish(locale) ? 1 : 0;
  return (key: keyof D & string) => labels?.[key] ?? copy[key][language];
}

export const isEnglish = (locale: string) => /^en(?:-|$)/i.test(locale);

type Dictionary = Record<string, readonly [ko: string, en: string]>;

export type LabelOverrides<D extends Dictionary> = Partial<
  Record<keyof D, string>
>;

/** Keep Korean defaults. Formatting still receives the full caller locale. */
export function dashboardLabels<D extends Dictionary>(
  copy: D,
  locale: string,
  labels?: LabelOverrides<D>,
) {
  const language = isEnglish(locale) ? 1 : 0;
  return (key: keyof D & string) => labels?.[key] ?? copy[key][language];
}

export const transactionLabels = {
  approved: ["승인", "Approved"],
  pending: ["대기", "Pending"],
  failed: ["실패", "Failed"],
  refunded: ["환불", "Refunded"],
  cancelled: ["취소", "Cancelled"],
  review: ["검토중", "In review"],
} as const;
export const isEnglish = (locale: string) => /^en(?:-|$)/i.test(locale);

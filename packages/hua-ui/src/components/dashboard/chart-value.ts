/** Localized suffix supplied by the consumer, including any leading space. */
export interface ChartUnit {
  unit?: string;
}
export function chartValue(
  value: number,
  locale: string | undefined,
  unit?: string,
) {
  return value.toLocaleString(locale) + (unit ?? "");
}

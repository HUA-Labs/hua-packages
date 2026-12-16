import { chartTone } from "./chart-style";

const palette = [94, 63, 42, 78, 52, 32];

/** Shared by circular and linear shares. Keep the original item for formatters. */
export function chartShares<T extends { value: number; color?: string }>(
  data: readonly T[],
  locale: string,
) {
  const valid = data.filter(
    (item) => Number.isFinite(item.value) && item.value >= 0,
  );
  const total = valid.reduce((sum, item) => sum + item.value, 0);
  const usable = total > 0 && Number.isFinite(total);
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const number = new Intl.NumberFormat(locale);
  let sum = 0;
  const shares = valid.map((item, index) => {
    const start = usable ? sum / total : 0;
    sum += item.value;
    const fraction = usable ? item.value / total : 0;
    return {
      item,
      start,
      end: usable ? sum / total : 0,
      fraction,
      percentage: percent.format(fraction),
      fill: item.color ?? chartTone(palette[index % palette.length]!),
    };
  });
  return { shares, total, usable, number };
}

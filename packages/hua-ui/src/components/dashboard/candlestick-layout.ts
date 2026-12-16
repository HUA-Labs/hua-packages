export interface CandlestickDatum {
  /** Display label. Supply rows in chronological order. */
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

/** One shared column per observation, including days with no volume. */
export function candleLayout(
  data: readonly CandlestickDatum[],
  width: number,
  height: number,
  showVolume: boolean,
  maxBarWidth: number,
) {
  if (!data.length) return { state: "empty" } as const;
  let low = Infinity,
    high = -Infinity,
    peak = 0,
    hasVolume = false;
  for (const d of data) {
    if (
      !d ||
      typeof d.date !== "string" ||
      !d.date.trim() ||
      ![d.open, d.high, d.low, d.close].every(Number.isFinite) ||
      d.low > Math.min(d.open, d.close) ||
      d.high < Math.max(d.open, d.close) ||
      (d.volume !== undefined && (!Number.isFinite(d.volume) || d.volume < 0))
    )
      return { state: "invalid" } as const;
    low = Math.min(low, d.low);
    high = Math.max(high, d.high);
    if (showVolume && d.volume !== undefined) {
      hasVolume = true;
      peak = Math.max(peak, d.volume);
    }
  }
  const step = width / data.length;
  const barWidth = Math.min(maxBarWidth, step * 0.64);
  const volumeHeight = hasVolume ? height * 0.2 : 0;
  const priceHeight = height - volumeHeight - (hasVolume ? 16 : 0);
  // Halve both operands only for ranges that would overflow a finite double.
  const scale = Number.isFinite(high - low) ? 1 : 0.5;
  const y = (v: number) =>
    high === low
      ? priceHeight / 2
      : 6 +
        (priceHeight - 12) *
          ((high * scale - v * scale) / (high * scale - low * scale));
  const columns = data.map((d, i) => {
    const open = y(d.open),
      close = y(d.close);
    return {
      x: (i + 0.5) * step,
      high: y(d.high),
      low: y(d.low),
      close,
      top: Math.min(open, close),
      body: Math.abs(open - close),
      volume: peak ? ((d.volume ?? 0) / peak) * volumeHeight : 0,
    };
  });
  return {
    state: "ready",
    low,
    high,
    priceHeight,
    hasVolume,
    barWidth,
    columns,
  } as const;
}

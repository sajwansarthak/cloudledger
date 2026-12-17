/**
 * Clean axis ticks (0, 500, 1,000…) for a value axis that must fit `max`.
 * The step is the smallest of 1, 2, 2.5 or 5 × 10^n that splits the range into
 * at most `count` intervals, so tick labels are always round numbers.
 */
export function niceTicks(max, count = 5) {
  if (!(max > 0)) return [0, 25, 50, 75, 100];
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough);
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

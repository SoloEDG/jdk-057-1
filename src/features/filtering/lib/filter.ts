import type { Filter, Spectrum } from "../../../shared/document";
import { frequencyAt } from "../../../shared/frequency";
export function filterSpectrum(row: Spectrum, filter: Filter) {
  const bins = row.bins.map((_, index) => {
    const start = Math.max(0, index - filter.smooth);
    const end = Math.min(row.bins.length, index + filter.smooth + 1);
    return row.bins.slice(start, end).reduce((sum, value) => sum + value, 0) / (end - start);
  });
  return bins.map((value, index) =>
    filter.notch && Math.abs(frequencyAt(row.receiver, index) - 1420.62) < 0.045
      ? 0
      : value / row.receiver.gain,
  );
}

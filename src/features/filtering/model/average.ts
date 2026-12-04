import type { Filter, Observation } from "../../../shared/document";
import { filterSpectrum } from "../lib/filter";
export function averageSpectrum(observation: Observation, filter: Filter) {
  const output = Array(observation.rows[0].bins.length).fill(0) as number[];
  for (const row of observation.rows)
    filterSpectrum(row, filter).forEach(
      (value, index) => (output[index] += value / observation.rows.length),
    );
  return output;
}

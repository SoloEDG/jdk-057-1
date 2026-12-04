import type { Candidate, Observation } from "../../../shared/document";
import { frequencyAt } from "../../../shared/frequency";
export function findCandidates(
  bins: number[],
  observation: Observation,
  threshold: number,
): Candidate[] {
  return bins.flatMap((strength, index) =>
    strength >= threshold &&
    strength >= (bins[index - 1] ?? -Infinity) &&
    strength > (bins[index + 1] ?? -Infinity)
      ? [{ frequency: frequencyAt(observation.receiver, index), strength, index }]
      : [],
  );
}

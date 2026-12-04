import type { Observation, Verdict } from "../../../shared/document";
import { angularDistance } from "../../scan";
import { radioSources } from "../../tuning";
export function judge(observation: Observation, frequency: number, verdict: Verdict) {
  const time = (observation.start + observation.end) / 2;
  const source = radioSources.find(
    (source) =>
      Math.abs(source.frequency + source.drift * time - frequency) < 0.055 &&
      (source.terrestrial || angularDistance(observation.pointing, source.pointing) < 15),
  );
  if (!source) return false;
  return (source.terrestrial ? "terrestrial" : "celestial") === verdict;
}

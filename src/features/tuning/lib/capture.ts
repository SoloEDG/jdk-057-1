import type { Observation, Pointing, Receiver, Spectrum } from "../../../shared/document";
import { binCount, frequencyAt } from "../../../shared/frequency";
import { angularDistance } from "../../scan";
import { noise, radioSources } from "../model/sources";
export function capture(pointing: Pointing, receiver: Receiver, start: number): Observation {
  const rows: Spectrum[] = Array.from({ length: 16 }, (_, row) => {
    const time = start + (row + 0.5) * 0.25;
    const bins = Array.from({ length: binCount }, (_, index) => {
      const frequency = frequencyAt(receiver, index);
      let intensity = 0.5 + noise(time, index) * 0.75;
      for (const source of radioSources) {
        const attenuation = source.terrestrial
          ? 1
          : Math.exp(-Math.pow(angularDistance(pointing, source.pointing) / 13, 2));
        const phase = source.period ? (time % source.period) / source.period : 0.15;
        const pulse = source.period ? 0.08 + 4 * Math.exp(-Math.pow((phase - 0.3) / 0.13, 2)) : 2;
        const width = Math.max(0.012, receiver.span / binCount);
        intensity +=
          pulse *
          attenuation *
          Math.exp(-Math.pow((frequency - source.frequency - source.drift * time) / width, 2));
      }
      return intensity * receiver.gain;
    });
    return { time, bins, pointing: { ...pointing }, receiver: { ...receiver } };
  });
  return {
    id: crypto.randomUUID(),
    start,
    end: start + 4,
    rows,
    pointing: { ...pointing },
    receiver: { ...receiver },
  };
}

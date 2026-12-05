import type { LogEntry, Observation } from "../../../shared/document";
import { dmRange } from "../../../shared/frequency";

export function downloadLog(entries: LogEntry[], observations: Observation[]) {
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    feasibleDmRanges: observations.map((observation) => ({
      observationId: observation.id,
      ...dmRange(observation.config),
      windowSeconds: observation.config.window,
      windows: observation.config.windows,
    })),
    missingBandEvidence: observations.map((observation) => ({
      observationId: observation.id,
      gaps: observation.config.gaps,
      missingChannels: observation.channels
        .map((channel, index) => ({ channel: index, frequency: channel.frequency }))
        .filter((_, index) => observation.channels[index].missing),
      dropouts: observation.channels.flatMap((channel, c) =>
        channel.values
          .map((value, w) => (value === null && !channel.missing ? { channel: c, window: w } : null))
          .filter((item): item is { channel: number; window: number } => item !== null),
      ),
    })),
    observations,
    entries,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = "dispersion-pulse-log.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

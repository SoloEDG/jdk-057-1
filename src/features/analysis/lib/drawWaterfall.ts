import type { Filter, Observation } from "../../../shared/document";
import { filterSpectrum } from "../../filtering";
export function drawWaterfall(
  canvas: HTMLCanvasElement,
  observations: Observation[],
  filter: Filter,
) {
  canvas.width = 960;
  canvas.height = 300;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#0c1528";
  context.fillRect(0, 0, 960, 300);
  const rows = observations.flatMap((observation) => observation.rows).slice(-80);
  rows.forEach((row, y) => {
    const bins = filterSpectrum(row, filter);
    bins.forEach((value, x) => {
      const strength = Math.min(1, value / 4);
      context.fillStyle = `rgb(${Math.round(13 + strength * 225)},${Math.round(28 + strength * 166)},${Math.round(51 + strength * 28)})`;
      context.fillRect(
        x * 7.5,
        (y * 300) / Math.max(1, rows.length),
        7.6,
        300 / Math.max(1, rows.length) + 0.2,
      );
    });
  });
}

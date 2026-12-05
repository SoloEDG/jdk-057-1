import type { Observation, PulseEvent } from "../../../shared/document";
import { dispersionDelay } from "../../../shared/frequency";
import type { ZMatrix } from "./normalize";

export const WATERFALL_WIDTH = 960;
export const WATERFALL_HEIGHT = 300;

/** z 分数映射到热力色：蓝底 → 青 → 琥珀亮带 */
function heatColor(z: number) {
  const strength = Math.max(0, Math.min(1, (z + 0.5) / 3.2));
  const r = Math.round(12 + strength * 228);
  const g = Math.round(22 + strength * 180);
  const b = Math.round(40 + (1 - strength) * 90);
  return `rgb(${r},${g},${b})`;
}

function drawHatch(context: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  context.fillStyle = "#0a1220";
  context.fillRect(x, y, w, h);
  context.strokeStyle = "#33415c";
  context.lineWidth = 1;
  context.beginPath();
  for (let offset = -h; offset < w; offset += 6) {
    context.moveTo(x + offset, y + h);
    context.lineTo(x + offset + h, y);
  }
  context.stroke();
}

/**
 * 绘制原始时间-频率立方体：
 * 纵轴为通道（低频在下），横轴为时间窗，缺测单元画斜纹而非补零。
 */
export function drawWaterfall(
  canvas: HTMLCanvasElement,
  observation: Observation | undefined,
  matrix: ZMatrix,
  selectedEvent?: PulseEvent,
) {
  canvas.width = WATERFALL_WIDTH;
  canvas.height = WATERFALL_HEIGHT;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#0c1528";
  context.fillRect(0, 0, WATERFALL_WIDTH, WATERFALL_HEIGHT);
  if (!observation) return;

  const channels = observation.channels.length;
  const windows = observation.times.length;
  const cellW = WATERFALL_WIDTH / windows;
  const cellH = WATERFALL_HEIGHT / channels;

  observation.channels.forEach((channel, c) => {
    // 低频画在底部
    const y = WATERFALL_HEIGHT - (c + 1) * cellH;
    for (let w = 0; w < windows; w++) {
      const x = w * cellW;
      const z = matrix[c]?.[w];
      if (z === null || z === undefined) {
        drawHatch(context, x, y, cellW + 0.4, cellH + 0.4);
      } else {
        context.fillStyle = heatColor(z);
        context.fillRect(x, y, cellW + 0.4, cellH + 0.4);
      }
    }
  });

  if (selectedEvent) {
    const best = selectedEvent.hypotheses[0];
    context.strokeStyle = "#ffd166";
    context.lineWidth = 1.6;
    const reference = observation.channels[0].frequency;
    observation.channels.forEach((channel, c) => {
      const delay = dispersionDelay(best.dm, channel.frequency, reference);
      const tRelative =
        (selectedEvent.time + delay - observation.start) /
        (observation.config.window * observation.config.windows);
      if (tRelative < -0.05 || tRelative > 1.05) return;
      const x = tRelative * WATERFALL_WIDTH;
      const y = WATERFALL_HEIGHT - (c + 0.5) * cellH;
      context.beginPath();
      context.arc(x, y, Math.max(1.6, cellH * 0.28), 0, Math.PI * 2);
      context.stroke();
    });
  }
}

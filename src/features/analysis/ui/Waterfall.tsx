import { useEffect, useRef } from "react";
import type { Observation, PulseEvent } from "../../../shared/document";
import { drawWaterfall } from "../lib/drawWaterfall";
import type { ZMatrix } from "../lib/normalize";

export function Waterfall({
  observation,
  matrix,
  selectedEvent,
}: {
  observation?: Observation;
  matrix: ZMatrix;
  selectedEvent?: PulseEvent;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    drawWaterfall(ref.current!, observation, matrix, selectedEvent);
  }, [observation, matrix, selectedEvent]);
  return (
    <figure>
      <canvas ref={ref} aria-label="时间频率立方体" />
      <figcaption>
        纵轴为频率通道（低频在下），横轴为时间窗；斜纹格为缺测，不参与证据计算。
        金色圆环为当前事件的色散对齐轨道。
      </figcaption>
    </figure>
  );
}

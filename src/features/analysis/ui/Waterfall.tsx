import { useEffect, useRef } from "react";
import type { Filter, Observation } from "../../../shared/document";
import { drawWaterfall } from "../lib/drawWaterfall";
export function Waterfall({
  observations,
  filter,
}: {
  observations: Observation[];
  filter: Filter;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => drawWaterfall(ref.current!, observations, filter), [observations, filter]);
  return <canvas ref={ref} aria-label="频谱瀑布图" />;
}

import { useEffect, useRef } from "react";
import type { Pointing } from "../../../shared/document";
import { drawSky } from "../lib/drawSky";
export function SkyCanvas({
  pointing,
  update,
}: {
  pointing: Pointing;
  update: (value: Pointing) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    ref.current!.width = 960;
    ref.current!.height = 390;
    drawSky(ref.current!.getContext("2d")!, pointing);
  }, [pointing]);
  return (
    <canvas
      ref={ref}
      aria-label="天区扫描图"
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        update({
          ra: Math.round(((event.clientX - box.left) / box.width) * 360),
          dec: Math.round(90 - ((event.clientY - box.top) / box.height) * 180),
        });
      }}
    />
  );
}

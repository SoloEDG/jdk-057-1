import type { Candidate, Observation, Verdict } from "../../../shared/document";
import { useEffect, useRef } from "react";
export function AnalysisPanel({
  observation,
  bins,
  candidates,
  claim,
  remaining,
}: {
  observation?: Observation;
  bins: number[];
  candidates: Candidate[];
  claim: (candidate: Candidate, verdict: Verdict) => void;
  remaining: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current!.getContext("2d")!;
    context.clearRect(0, 0, 640, 130);
    context.strokeStyle = "#efc76e";
    context.lineWidth = 2;
    context.beginPath();
    bins.forEach((value, index) => {
      const x = (index / Math.max(1, bins.length - 1)) * 640;
      const y = 122 - (Math.min(5, value) / 5) * 112;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
  }, [bins]);
  return (
    <section className="event-analysis">
      <h2>
        事件分析{" "}
        <span>{observation ? `${observation.start}–${observation.end} s` : "等待观测"}</span>
      </h2>
      <canvas ref={canvas} width="640" height="130" aria-label="平均频谱" />
      <div className="candidate-list">
        {candidates.length ? (
          candidates.map((candidate) => (
            <div key={candidate.index}>
              <span className="mono">{candidate.frequency.toFixed(4)} MHz</span>
              <span>强度 {candidate.strength.toFixed(2)}</span>
              <button disabled={remaining < 8} onClick={() => claim(candidate, "celestial")}>
                判为天体
              </button>
              <button disabled={remaining < 8} onClick={() => claim(candidate, "terrestrial")}>
                判为地面
              </button>
            </div>
          ))
        ) : (
          <p>没有超过门槛的局部峰。调整指向，连续观测检查变化。</p>
        )}
      </div>
    </section>
  );
}

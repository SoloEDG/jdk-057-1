import type { Observation, Verdict } from "../../../shared/document";
import { angularDistance, pulsarSources } from "../../tuning";

export type JudgeResult = {
  correct: boolean;
  reason: string;
  matchedSource?: string;
  truthDm?: number;
  truthPeriod?: number;
};

/** 周期匹配：允许网格误差，以及次谐波（半周期）/倍频混淆 */
function periodMatches(truth: number, claimed: number) {
  if (truth === 0) return claimed === 0;
  if (claimed === 0) return false;
  const ratio = claimed / truth;
  const direct = Math.abs(ratio - 1) <= 0.3;
  const harmonic = Math.abs(ratio - 0.5) <= 0.15 || Math.abs(ratio - 2) <= 0.3;
  return direct || harmonic;
}

/**
 * 用合成源的真实参数核对玩家的确认。
 * DM 为主判据（≤15%），周期为辅助判据（容忍网格误差与谐波混淆）。
 */
export function judge(
  observation: Observation,
  dm: number,
  period: number,
  verdict: Verdict,
): JudgeResult {
  const bandLow = observation.config.receiver.center - observation.config.receiver.span / 2;
  const bandHigh = observation.config.receiver.center + observation.config.receiver.span / 2;
  const matched = pulsarSources
    .filter(
      (source) =>
        angularDistance(observation.pointing, source.pointing) < 16 &&
        source.f0 >= bandLow - 60 &&
        source.f0 <= bandHigh + 60,
    )
    .map((source) => {
      const dmError = Math.abs(source.dm - dm) / source.dm;
      return { source, dmError, score: dmError };
    })
    .sort((a, b) => a.score - b.score)[0];

  if (!matched) {
    return verdict === "terrestrial"
      ? { correct: true, reason: "该亮带来自零色散地面干扰，判为地面正确。" }
      : { correct: false, reason: "该天区没有可匹配的天体脉冲，亮带更符合地面干扰。" };
  }

  const dmOk = matched.dmError <= 0.15;
  const periodOk = periodMatches(matched.source.period, period);

  if (verdict === "terrestrial") {
    return {
      correct: false,
      reason: `指向覆盖 ${matched.source.name}，其真实 DM=${matched.source.dm}、周期=${matched.source.period}s，并非地面干扰。`,
      matchedSource: matched.source.id,
      truthDm: matched.source.dm,
      truthPeriod: matched.source.period,
    };
  }
  if (dmOk && periodOk) {
    return {
      correct: true,
      reason: `DM 与周期均落在 ${matched.source.name} 的容差内，确认正确。`,
      matchedSource: matched.source.id,
      truthDm: matched.source.dm,
      truthPeriod: matched.source.period,
    };
  }
  const problems = [
    dmOk ? null : `DM 偏差 ${(matched.dmError * 100).toFixed(0)}%（真值 ${matched.source.dm}）`,
    periodOk ? null : `周期对不上（真值 ${matched.source.period}s）`,
  ].filter(Boolean);
  return {
    correct: false,
    reason: `方向上有 ${matched.source.name}，但${problems.join("，且")}。`,
    matchedSource: matched.source.id,
    truthDm: matched.source.dm,
    truthPeriod: matched.source.period,
  };
}

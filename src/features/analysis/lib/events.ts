import type {
  ChannelSupport,
  Observation,
  PulseEvent,
  WindowContribution,
} from "../../../shared/document";
import { dispersionDelay } from "../../../shared/frequency";
import { normalize, type ZMatrix } from "./normalize";
import {
  buildShiftModel,
  expectedWindows,
  rawSmearWindows,
  scoreEpoch,
  searchHypotheses,
  type RawHypothesis,
} from "./dedisperse";

const AMBIGUOUS_MARGIN = 5.0;
const WEAK_Z = 3.0;
/** 可确认的最低证据：多重检验校正后要求更强的显著性与全部留一折通过 */
const CONFIRMED_Z = 5.5;
/** 真实天体的最小 DM；低于此值的对齐基本是噪声或地面泄漏 */
const MIN_CELESTIAL_DM = 50;

/** 把同一条脉冲轨道上的竞争性 (DM, 周期) 假设归为一次事件 */
export function buildEvents(
  observation: Observation,
  matrix: ZMatrix,
  hypotheses: RawHypothesis[],
): PulseEvent[] {
  const significant = hypotheses
    .filter((hypothesis) => hypothesis.evidence >= WEAK_Z)
    .map((hypothesis) => {
      const zeroDmEvidence = scoreEpoch(
        observation,
        matrix,
        0,
        hypothesis.period,
        hypothesis.t0,
      );
      return {
        hypothesis,
        zeroDmRatio: hypothesis.evidence > 0 ? zeroDmEvidence / hypothesis.evidence : 0,
      };
    })
    .sort((a, b) => b.hypothesis.evidence - a.hypothesis.evidence);
  // 零色散 RFI 与需色散校正的天体分开成事件，避免互相污染竞争假设
  const celestial = significant.filter((item) => item.zeroDmRatio < 0.72);
  const rfi = significant.filter((item) => item.zeroDmRatio >= 0.72);
  const events: PulseEvent[] = [];
  const used = new Set<string>();

  const buildFrom = (pool: typeof significant, isTerrestrial: boolean) => {
    pool.forEach((entry) => {
      const leader = entry.hypothesis;
      if (used.has(leader.id)) return;
      const rivalEntries = pool.filter((item) => {
        const hypothesis = item.hypothesis;
        if (used.has(hypothesis.id)) return false;
        // 同一发射的不同 DM 解释，对齐历元接近；超过 2 个窗视为不同次发射
        return Math.abs(hypothesis.t0 - leader.t0) <= observation.config.window * 2;
      });
      const rivals = rivalEntries.map((item) => item.hypothesis);
      rivals.forEach((hypothesis) => used.add(hypothesis.id));
      const best = rivals[0];
      const runnerUp = rivals[1];
      const zeroDmRatio = entry.zeroDmRatio;
      // 两个最强解释证据接近、且都通过留一核对：中段缺测下 DM/周期无法区分
      const ambiguous =
        !isTerrestrial &&
        !!runnerUp &&
        runnerUp.holdout.passed &&
        best.holdout.passed &&
        best.evidence - runnerUp.evidence <= AMBIGUOUS_MARGIN &&
        runnerUp.evidence >= CONFIRMED_Z;
      const support = buildSupport(observation, matrix, best);
      const overlappingChannels = support.filter((channel) =>
        channel.windows.some((window) => window.overlapsNeighbor),
      ).length;
      const availableChannels = support.filter((channel) => !channel.missing);
      const positiveChannels = availableChannels.filter((channel) => channel.totalZ > 1.2);
      const bandCoverage = availableChannels.length
        ? positiveChannels.length / availableChannels.length
        : 0;
      // 可确认需同时满足：非地面、DM 达天体量级、留一全通过、达到多重检验校正后的证据门槛
      const strongEnough =
        best.evidence >= CONFIRMED_Z && best.dm >= MIN_CELESTIAL_DM;
      const status: PulseEvent["status"] = isTerrestrial
        ? "weak"
        : ambiguous
          ? "ambiguous"
          : best.holdout.passed && strongEnough
            ? "confirmed"
            : "weak";
      events.push({
        id: `${observation.id}:${Math.round(best.t0 * 1000)}-${isTerrestrial ? "rfi" : "sky"}`,
        time: best.t0,
        frequency: observation.channels[0].frequency,
        strength: Math.round(best.evidence * 100) / 100,
        evidence: best.evidence,
        hypotheses: rivals.map(({ id, dm, period, pulseIndex, evidence, holdout, dispersionConsistent, margin }) => ({
          id,
          dm,
          period,
          pulseIndex,
          evidence,
          holdout,
          dispersionConsistent,
          margin,
        })),
        support,
        overlappingChannels,
        bandCoverage: Math.round(bandCoverage * 100) / 100,
        zeroDmRatio: Math.round(zeroDmRatio * 100) / 100,
        terrestrial: isTerrestrial,
        status,
      });
    });
  };

  buildFrom(celestial, false);
  buildFrom(rfi, true);

  return events.sort((a, b) => b.evidence - a.evidence).slice(0, 8);
}

/** 逐通道、逐原始窗的贡献分解：保留整条通道响应 */
function buildSupport(
  observation: Observation,
  matrix: ZMatrix,
  best: RawHypothesis,
): ChannelSupport[] {
  const masks = expectedWindows(observation, best.dm, best.period, best.t0);
  const model = buildShiftModel(observation, best.dm);
  const periodUnits = best.period / observation.config.window;
  const w0 =
    (best.t0 - observation.times[0]) / observation.config.window - 0.5;
  return observation.channels.map((channel, c) => {
    // 真实（未缩放）色散展宽决定拖尾是否跨过相邻脉冲
    const overlapTolerance = 0.5 + rawSmearWindows(observation, best.dm, c);
    const windows: WindowContribution[] = channel.values.map((value, w) => {
      const delay = dispersionDelay(best.dm, channel.frequency, observation.channels[0].frequency);
      const z = matrix[c][w];
      const onTrack = masks[c][w];
      // 相邻脉冲拖尾交叠：周期源，且真实展宽已超过脉冲间距
      const overlapsNeighbor =
        best.period > 0 &&
        onTrack &&
        countTrackOverlaps(w, w0 + model.shifts[c], periodUnits, overlapTolerance) > 1;
      return {
        window: w,
        time: observation.times[w],
        delay,
        signal: value,
        z,
        missing: value === null,
        overlapsNeighbor,
      };
    });
    const valid = windows.filter((window) => window.z !== null && masks[c][window.window]);
    const totalZ = valid.length
      ? valid.reduce((sum, window) => sum + (window.z ?? 0), 0) / Math.sqrt(valid.length)
      : 0;
    return {
      channel: c,
      frequency: channel.frequency,
      width: channel.width,
      missing: channel.missing,
      totalZ: Math.round(totalZ * 100) / 100,
      windows,
    };
  });
}

/** 该窗内落入多少个相邻脉冲的容差范围（窗单位） */
function countTrackOverlaps(
  w: number,
  center: number,
  periodUnits: number,
  tolerance: number,
) {
  let count = 0;
  const kMin = Math.floor((w - tolerance - center) / periodUnits) - 1;
  const kMax = Math.ceil((w + tolerance - center) / periodUnits) + 1;
  for (let k = kMin; k <= kMax; k++) {
    if (Math.abs(w - (center + k * periodUnits)) <= tolerance) count++;
  }
  return count;
}

/** 分析入口：归一化 → 网格搜索 → 事件分组 */
export function analyzeObservation(observation: Observation, smooth: number) {
  const matrix = normalize(observation, smooth);
  const hypotheses = searchHypotheses(observation, matrix);
  const events = buildEvents(observation, matrix, hypotheses);
  return { matrix, hypotheses, events };
}

import type { HoldoutResult, Hypothesis, Observation } from "../../../shared/document";
import {
  channelCenter,
  channelSmearing,
  dispersionDelay,
  dmRange,
  dmStep,
} from "../../../shared/frequency";
import type { ZMatrix } from "./normalize";

export type Score = {
  z: number;
  t0: number;
  n: number;
  perChannel: number[];
};

type ShiftModel = {
  shifts: number[];
  tolerance: number[];
};

/**
 * 通道色散展宽直接采用真实公式（8.3 μs · DM · Δf/f³）。
 * 选用细通道（默认 128）时展宽为 1-3 个积分窗；玩家若改用粗通道，
 * 低频展宽会自然增大并可能跨过相邻脉冲，由跨脉冲标记如实呈现。
 */
const RESOLUTION_FACTOR = 1;

export function buildShiftModel(observation: Observation, dm: number): ShiftModel {
  const reference = observation.channels[0].frequency;
  const window = observation.config.window;
  const shifts = observation.channels.map((channel) => {
    const delay = dispersionDelay(dm, channel.frequency, reference);
    return delay / window;
  });
  const tolerance = observation.channels.map((channel) => {
    const smear = channelSmearing(dm, channel.frequency, channel.width) / RESOLUTION_FACTOR;
    return 0.5 + Math.max(smear / window, 0.25);
  });
  return { shifts, tolerance };
}

/** 真实（未缩放）的通道色散展宽，单位为积分窗数，用于跨脉冲拖尾判定 */
export function rawSmearWindows(
  observation: Observation,
  dm: number,
  channelIndex: number,
) {
  const channel = observation.channels[channelIndex];
  return channelSmearing(dm, channel.frequency, channel.width) / observation.config.window;
}

/** 候选模板：哪些窗落在该 (dm, period, t0) 的脉冲轨道上（供事件详情复用） */
export function expectedWindows(
  observation: Observation,
  dm: number,
  period: number,
  t0: number,
) {
  const model = buildShiftModel(observation, dm);
  const periodUnits = period / observation.config.window;
  const w0 = (t0 - observation.times[0]) / observation.config.window - 0.5;
  const masks: boolean[][] = observation.channels.map(() =>
    observation.times.map(() => false),
  );
  observation.channels.forEach((_, c) => {
    const center = w0 + model.shifts[c];
    const tol = model.tolerance[c];
    if (periodUnits === 0) {
      const first = Math.max(0, Math.ceil(center - tol));
      const last = Math.min(observation.config.windows - 1, Math.floor(center + tol));
      for (let w = first; w <= last; w++) masks[c][w] = true;
    } else {
      const kMin = Math.floor((-tol - center) / periodUnits) - 1;
      const kMax = Math.ceil((observation.config.windows - 1 + tol - center) / periodUnits) + 1;
      for (let k = kMin; k <= kMax; k++) {
        const pulse = center + k * periodUnits;
        const first = Math.max(0, Math.ceil(pulse - tol));
        const last = Math.min(observation.config.windows - 1, Math.floor(pulse + tol));
        for (let w = first; w <= last; w++) masks[c][w] = true;
      }
    }
  });
  return masks;
}

/** 预计算每通道的有效（非缺测）掩码，打分内层循环不再做 null 检查 */
type Prepared = {
  values: Float64Array[];
  validMask: Uint8Array[];
  allowedChannels: number[];
};

function prepare(matrix: ZMatrix, allowed: Set<number>): Prepared {
  return {
    values: matrix.map((row) => Float64Array.from(row.map((cell) => cell ?? 0))),
    validMask: matrix.map((row) => Uint8Array.from(row.map((cell) => (cell === null ? 0 : 1)))),
    allowedChannels: matrix.map((_, c) => c).filter((c) => allowed.has(c)),
  };
}

function collectTargets(
  windows: number,
  center: number,
  tol: number,
  periodUnits: number,
): number[] {
  const found: number[] = [];
  if (periodUnits === 0) {
    const first = Math.ceil(center - tol);
    const last = Math.floor(center + tol);
    for (let w = Math.max(0, first); w <= Math.min(windows - 1, last); w++) found.push(w);
    return found;
  }
  const kMin = Math.floor((-tol - center) / periodUnits) - 1;
  const kMax = Math.ceil((windows - 1 + tol - center) / periodUnits) + 1;
  for (let k = kMin; k <= kMax; k++) {
    const pulse = center + k * periodUnits;
    const first = Math.ceil(pulse - tol);
    const last = Math.floor(pulse + tol);
    for (let w = Math.max(0, first); w <= Math.min(windows - 1, last); w++) {
      if (found.length === 0 || found[found.length - 1] !== w) found.push(w);
    }
  }
  return found;
}

/** 固定 dm 与周期，在给定通道集合上扫描参考时刻取最佳对齐 */
/** 固定 (dm, period, w0) 在给定通道集合上的单历元评分 */
function scoreSingleEpoch(
  observation: Observation,
  prepared: Prepared,
  model: ShiftModel,
  periodUnits: number,
  w0: number,
): Score {
  const windows = observation.config.windows;
  const perChannel = new Float64Array(observation.channels.length);
  let sum = 0;
  let n = 0;
  for (const c of prepared.allowedChannels) {
    const row = prepared.values[c];
    const targets = collectTargets(windows, w0 + model.shifts[c], model.tolerance[c], periodUnits);
    let channelSum = 0;
    let channelN = 0;
    for (let i = 0; i < targets.length; i++) {
      const w = targets[i];
      if (prepared.validMask[c][w]) {
        const cell = row[w];
        sum += cell;
        channelSum += cell;
        n++;
        channelN++;
      }
    }
    if (channelN) perChannel[c] = channelSum / Math.sqrt(channelN);
  }
  return {
    z: n ? sum / Math.sqrt(n) : 0,
    t0: observation.times[0] + (w0 + 0.5) * observation.config.window,
    n,
    perChannel: Array.from(perChannel),
  };
}

function scoreHypothesis(
  observation: Observation,
  prepared: Prepared,
  model: ShiftModel,
  periodUnits: number,
  _allowed: Set<number>,
): Score {
  const windows = observation.config.windows;
  const phaseCount =
    periodUnits === 0 ? windows : Math.max(1, Math.min(windows, Math.ceil(periodUnits)));
  let best: Score | null = null;
  for (let w0 = 0; w0 < phaseCount; w0++) {
    const score = scoreSingleEpoch(observation, prepared, model, periodUnits, w0);
    if (!best || score.z > best.z) best = score;
  }
  return best!;
}

/** 周期网格：覆盖观测时长内能分辨的重复周期，0 表示单脉冲 */
function periodGrid(observation: Observation) {
  const span = observation.config.window * observation.config.windows;
  const grid = [0];
  // 步长 1.12 倍：保证网格点与真实周期偏差 <6%，落在判定容差内
  for (let p = 0.008; p <= span / 2.4; p *= 1.12) {
    grid.push(Math.round(p * 1000) / 1000);
  }
  return grid;
}

export type RawHypothesis = Hypothesis & { t0: number; perChannel: number[] };

/**
 * 网格搜索：在允许的色散范围内，逐 DM 找最佳周期与历元，
 * 再做留一频段核对。返回按证据排序的可行假设。
 */
export function searchHypotheses(
  observation: Observation,
  matrix: ZMatrix,
): RawHypothesis[] {
  const range = dmRange(observation.config);
  const step = dmStep(observation.config);
  const periods = periodGrid(observation);
  const allowed = new Set(
    observation.channels
      .map((_, index) => index)
      .filter((index) => !observation.channels[index].missing),
  );
  const prepared = prepare(matrix, allowed);
  const raw: RawHypothesis[] = [];
  for (let dm = range.min; dm <= range.max + 1e-9; dm = Math.round((dm + step) * 100) / 100) {
    const model = buildShiftModel(observation, dm);
    let bestForDm: { t0: number; period: number; evidence: number; perChannel: number[] } | null =
      null;
    for (const period of periods) {
      const periodUnits = period / observation.config.window;
      const score = scoreHypothesis(observation, prepared, model, periodUnits, allowed);
      if (!bestForDm || score.z > bestForDm.evidence) {
        bestForDm = {
          t0: score.t0,
          period,
          evidence: score.z,
          perChannel: score.perChannel,
        };
      }
    }
    if (!bestForDm) continue;
    const holdout = leaveOneOutCheck(
      observation,
      prepared,
      model,
      bestForDm.period / observation.config.window,
      allowed,
    );
    const dispersionConsistent = dispersionConsistencyCheck(
      observation,
      prepared,
      Math.round(dm * 100) / 100,
      bestForDm.period,
      allowed,
    );
    raw.push({
      id: `dm${Math.round(dm * 100)}-p${bestForDm.period}`,
      dm: Math.round(dm * 100) / 100,
      period: bestForDm.period,
      pulseIndex: 0,
      evidence: Math.round(bestForDm.evidence * 100) / 100,
      t0: bestForDm.t0,
      perChannel: bestForDm.perChannel,
      holdout,
      dispersionConsistent,
      margin: 0,
    });
  }
  raw.sort((a, b) => b.evidence - a.evidence);
  const top = raw[0]?.evidence ?? 0;
  raw.forEach((hypothesis) => {
    hypothesis.margin = Math.round((top - hypothesis.evidence) * 100) / 100;
  });
  return raw;
}

/**
 * 色散一致性检验：把可用通道按频率平分为高、低两半，各自独立对齐，
 * 真实色散信号两半的最佳历元差应接近 DM 在两个代表频率间预测的延迟；
 * 零色散突发两半历元几乎相同。仅对单脉冲（period=0）有效：
 * 周期源存在相位折叠歧义，改由留一频段核对把关。
 */
function dispersionConsistencyCheck(
  observation: Observation,
  prepared: Prepared,
  dm: number,
  period: number,
  allowed: Set<number>,
): boolean {
  if (period > 0) return true;
  const available = [...allowed].sort((a, b) => a - b);
  if (available.length < 8) return true;
  const half = Math.floor(available.length / 2);
  const lowSet = new Set(available.slice(0, half));
  const highSet = new Set(available.slice(half));
  const model = buildShiftModel(observation, dm);
  const lowFit = scoreHypothesis(observation, prepared, model, 0, lowSet);
  const highFit = scoreHypothesis(observation, prepared, model, 0, highSet);
  const lowChannels = [...lowSet].map((c) => observation.channels[c]);
  const highChannels = [...highSet].map((c) => observation.channels[c]);
  const lowFreq = lowChannels.reduce((s, c) => s + c.frequency, 0) / lowChannels.length;
  const highFreq = highChannels.reduce((s, c) => s + c.frequency, 0) / highChannels.length;
  const predictedDelay = dispersionDelay(dm, lowFreq, highFreq);
  const measuredDelay = lowFit.t0 - highFit.t0;
  const tolerance = Math.max(observation.config.window * 3, Math.abs(predictedDelay) * 0.4);
  return Math.abs(measuredDelay - predictedDelay) <= tolerance;
}

/**
 * 留出频段核对：可用通道按频率折成 3 段，轮流留出一段，
 * 用其余通道重新对齐，再检查留出段预测窗内是否确有亮信号。
 */
function leaveOneOutCheck(
  observation: Observation,
  prepared: Prepared,
  model: ShiftModel,
  periodUnits: number,
  allowed: Set<number>,
): HoldoutResult {
  const available = [...allowed].sort((a, b) => a - b);
  const folds: number[][] = [[], [], []];
  available.forEach((channelIndex, order) => folds[order % 3].push(channelIndex));
  const windows = observation.config.windows;
  const checks = folds.map((foldChannels, fold) => {
    if (foldChannels.length === 0) {
      return { fold, predictedZ: 0, pass: false, channels: [] };
    }
    const training = new Set(available.filter((index) => !foldChannels.includes(index)));
    const fit = scoreHypothesis(observation, prepared, model, periodUnits, training);
    const w0 = (fit.t0 - observation.times[0]) / observation.config.window - 0.5;
    let sum = 0;
    let n = 0;
    for (const c of foldChannels) {
      const row = prepared.values[c];
      const targets = collectTargets(
        windows,
        w0 + model.shifts[c],
        model.tolerance[c],
        periodUnits,
      );
      for (const w of targets) {
        if (prepared.validMask[c][w]) {
          sum += row[w];
          n++;
        }
      }
    }
    const predictedZ = n ? sum / Math.sqrt(n) : 0;
    return {
      fold,
      predictedZ: Math.round(predictedZ * 100) / 100,
      pass: predictedZ >= 1.8,
      channels: foldChannels,
    };
  });
  const total = checks.filter((check) => check.channels.length > 0).length;
  const passCount = checks.filter((check) => check.pass).length;
  return { checks, passCount, total, passed: total > 0 && passCount === total };
}

/** 在指定历元与 (dm, period) 下的对齐证据（供 RFI 判别等复用） */
export function scoreEpoch(
  observation: Observation,
  matrix: ZMatrix,
  dm: number,
  period: number,
  t0: number,
  allowed?: Set<number>,
): number {
  const useAllowed =
    allowed ??
    new Set(
      observation.channels
        .map((_, index) => index)
        .filter((index) => !observation.channels[index].missing),
    );
  const prepared = prepare(matrix, useAllowed);
  const model = buildShiftModel(observation, dm);
  const periodUnits = period / observation.config.window;
  const w0 = (t0 - observation.times[0]) / observation.config.window - 0.5;
  return scoreSingleEpoch(observation, prepared, model, periodUnits, w0).z;
}

/** 零色散轨道评分：用于地面 RFI 对照（全部通道同一时刻亮起） */
export function zeroDispersionScore(observation: Observation, matrix: ZMatrix) {
  const allowed = new Set(
    observation.channels
      .map((_, index) => index)
      .filter((index) => !observation.channels[index].missing),
  );
  const prepared = prepare(matrix, allowed);
  return scoreHypothesis(observation, prepared, buildShiftModel(observation, 0), 0, allowed);
}

export function referenceFrequency(observation: Observation) {
  return channelCenter(observation.config.receiver, observation.config.channels, 0);
}

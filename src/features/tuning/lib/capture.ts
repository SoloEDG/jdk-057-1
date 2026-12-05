import type {
  Channel,
  Observation,
  Pointing,
  SurveyConfig,
} from "../../../shared/document";
import { channelCenter, channelWidth, dispersionDelay, isGapChannel, channelSmearing } from "../../../shared/frequency";
import {
  angularDistance,
  hashSeed,
  mulberry32,
  pulsarSources,
  terrestrialBurstEpisodes,
  terrestrialBurstLevel,
  terrestrialCarriers,
} from "../model/sources";

/** Abramowitz 近似误差函数 */
function erf(x: number) {
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y =
    1 -
    (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}

/** 高斯过程在 [a,b] 上的积分占比：脉冲中心 c、总宽度 σ_eff */
function gaussianIntegral(a: number, b: number, center: number, sigma: number) {
  if (sigma <= 0) return center >= a && center < b ? 1 : 0;
  return (
    0.5 * (erf((b - center) / (Math.SQRT2 * sigma)) - erf((a - center) / (Math.SQRT2 * sigma)))
  );
}

/** 一个积分块内的地面宽带突发窗：少数几簇、每簇 1-3 窗，所有通道同步（零色散） */
function burstWindows(seed: number, windows: number) {
  const random = mulberry32(seed);
  const set = new Set<number>();
  for (let episode = 0; episode < terrestrialBurstEpisodes; episode++) {
    const anchor = Math.floor(random() * windows);
    const length = 1 + Math.floor(random() * 3);
    for (let k = 0; k < length; k++) set.add(Math.min(windows - 1, anchor + k));
  }
  return set;
}

function buildChannel(
  config: SurveyConfig,
  pointing: Pointing,
  start: number,
  index: number,
  seed: number,
  blockSeed: number,
): Channel {
  const { receiver, window, windows, noiseError } = config;
  const frequency = channelCenter(receiver, config.channels, index);
  const width = channelWidth(receiver, config.channels);
  const missing = isGapChannel(config, index);
  const random = mulberry32(seed ^ (index * 40503));
  // 通道级噪声基底略有差异（10%），让误差估计有真实感
  const baseSigma = 1 + (random() - 0.5) * 0.2;
  const bursts = burstWindows(blockSeed, windows);

  const values: (number | null)[] = [];
  const errors: (number | null)[] = [];

  for (let w = 0; w < windows; w++) {
    const a = start + w * window;
    const b = a + window;
    const sigma = baseSigma * (1 + noiseError * (random() - 0.5));
    errors.push(missing ? null : sigma);
    if (missing) {
      values.push(null);
      continue;
    }

    let signal = 0;
    // 地面窄带载波：零色散、全天区、近恒定
    for (const carrier of terrestrialCarriers) {
      const response = Math.exp(-Math.pow((frequency - carrier.frequency) / carrier.width, 2));
      signal += carrier.level * response;
    }
    // 地面宽带突发：零色散，多个通道同一时刻同步亮起
    if (bursts.has(w)) {
      const burstRandom = mulberry32(blockSeed ^ (w * 97 + index * 7));
      signal += terrestrialBurstLevel * (0.55 + burstRandom() * 0.7);
    }
    // 天体脉冲：按真实色散延迟到达，通道内保留完整拖尾
    for (const source of pulsarSources) {
      const attenuation = Math.exp(
        -Math.pow(angularDistance(pointing, source.pointing) / 14, 2),
      );
      if (attenuation < 0.04) continue;
      const spectral = Math.pow(frequency / source.f0, source.spectralIndex);
      const delay = dispersionDelay(source.dm, frequency, source.f0);
      const smear = channelSmearing(source.dm, frequency, width);
      const sigmaEff = Math.hypot(source.sigma, smear);
      // 脉冲历元：首次发射后按周期重复（孤发只有一次）
      const epoch = start + source.epochOffset + dispersionDelay(source.dm, source.f0, source.f0);
      if (source.period === 0) {
        const center = epoch + delay;
        signal +=
          source.brightness *
          attenuation *
          spectral *
          gaussianIntegral(a, b, center, sigmaEff);
      } else {
        const first = Math.floor((a - epoch - delay) / source.period) - 1;
        const last = Math.ceil((b - epoch - delay) / source.period) + 1;
        let summed = 0;
        for (let k = first; k <= last; k++) {
          const center = epoch + k * source.period + delay;
          summed += gaussianIntegral(a, b, center, sigmaEff);
        }
        signal += source.brightness * attenuation * spectral * summed;
      }
    }

    // 噪声：基底 + 高斯涨落；5% 随机丢点模拟额外缺测
    const dropout = random() < 0.05;
    if (dropout) values.push(null);
    else values.push(signal + 0.5 + random() * 0.7 + gaussian(random) * sigma);
  }

  return { frequency, width, values, errors, missing };
}

/** Box–Muller 高斯样本（消费一个均匀随机源） */
function gaussian(random: () => number) {
  const u = Math.max(1e-9, random());
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function capture(
  pointing: Pointing,
  config: SurveyConfig,
  start: number,
): Observation {
  const seed = hashSeed(start, pointing);
  const channels: Channel[] = Array.from({ length: config.channels }, (_, index) =>
    buildChannel(config, pointing, start, index, seed, seed ^ 0x9e3779b9),
  );
  const times = Array.from(
    { length: config.windows },
    (_, w) => start + (w + 0.5) * config.window,
  );
  return {
    id: crypto.randomUUID(),
    start,
    end: start + config.window * config.windows,
    config: { ...config, receiver: { ...config.receiver }, gaps: config.gaps.map((g) => ({ ...g })) },
    pointing: { ...pointing },
    channels,
    times,
  };
}


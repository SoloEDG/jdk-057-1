import type { Pointing } from "../../../shared/document";

export type PulsarSource = {
  id: string;
  name: string;
  pointing: Pointing;
  /** 参考频率 MHz（脉冲到达时刻以此为基准） */
  f0: number;
  /** 色散量 pc/cm³ */
  dm: number;
  /** 脉冲周期 s，0 表示单发 */
  period: number;
  /** 固有脉冲宽度（高斯 σ，秒） */
  sigma: number;
  brightness: number;
  spectralIndex: number;
  /** 首次发射相对积分块起点的偏移 s */
  epochOffset: number;
};

export type CarrierSource = { frequency: number; width: number; level: number };

/** 可发现的天体脉冲真相（地面 RFI 不在此列） */
export const pulsarSources: PulsarSource[] = [
  {
    id: "psr-a",
    name: "北弧脉冲星 A",
    pointing: { ra: 192, dec: 24 },
    f0: 1200,
    dm: 90,
    period: 0.05,
    sigma: 0.0008,
    brightness: 2.9,
    spectralIndex: -1.4,
    epochOffset: 0.02,
  },
  {
    id: "psr-b",
    name: "西带脉冲星 B",
    pointing: { ra: 85, dec: -12 },
    f0: 980,
    dm: 150,
    period: 0.08,
    sigma: 0.0011,
    brightness: 2.5,
    spectralIndex: -1.8,
    epochOffset: 0.03,
  },
  {
    id: "frb-c",
    name: "孤发快速暴 C",
    pointing: { ra: 270, dec: 52 },
    f0: 760,
    dm: 220,
    period: 0,
    sigma: 0.0012,
    brightness: 3.6,
    spectralIndex: -2.1,
    epochOffset: 0.2,
  },
];

/** 地面窄带载波，全天区可见、零色散、近恒定（归一化后自然消失） */
export const terrestrialCarriers: CarrierSource[] = [
  { frequency: 1200.6, width: 2.2, level: 1.7 },
  { frequency: 742.1, width: 1.6, level: 1.3 },
];

/** 地面宽带突发：零色散，每个积分块只出现少数几簇、每簇 1-2 窗 */
export const terrestrialBurstLevel = 2.6;
export const terrestrialBurstEpisodes = 3;

/** 可复现的伪随机数 */
export function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(start: number, pointing: Pointing) {
  return (
    Math.round(start * 1000) * 73856093 +
    Math.round(pointing.ra * 10) * 19349663 +
    Math.round(pointing.dec * 10) * 83492791
  );
}

export function angularDistance(first: Pointing, last: Pointing) {
  const radians = Math.PI / 180;
  const cosine =
    Math.sin(first.dec * radians) * Math.sin(last.dec * radians) +
    Math.cos(first.dec * radians) *
      Math.cos(last.dec * radians) *
      Math.cos((first.ra - last.ra) * radians);
  return Math.acos(Math.max(-1, Math.min(1, cosine))) / radians;
}

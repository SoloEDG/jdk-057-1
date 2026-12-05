import type { Gap, Receiver, SurveyConfig } from "./document";

/**
 * 冷等离子体色散定律：Δt(ms) = 4.15 · DM · (f_lo^-2 - f_hi^-2)，频率以 GHz 计。
 * DM 单位 pc/cm³，返回秒。
 */
export function dispersionDelay(dm: number, frequency: number, reference: number) {
  const loGHz = frequency / 1000;
  const refGHz = reference / 1000;
  return (4.15 * dm * (1 / (loGHz * loGHz) - 1 / (refGHz * refGHz))) / 1000;
}

export function channelEdge(receiver: Receiver, channels: number, index: number) {
  return receiver.center - receiver.span / 2 + (index / channels) * receiver.span;
}

export function channelCenter(receiver: Receiver, channels: number, index: number) {
  return channelEdge(receiver, channels, index) + receiver.span / channels / 2;
}

export function channelWidth(receiver: Receiver, channels: number) {
  return receiver.span / channels;
}

export function isGapChannel(config: SurveyConfig, index: number) {
  const low = channelEdge(config.receiver, config.channels, index);
  const high = channelEdge(config.receiver, config.channels, index + 1);
  return config.gaps.some((gap) => high > gap.low && low < gap.high);
}

export function inAnyGap(frequency: number, gaps: Gap[]) {
  return gaps.some((gap) => frequency >= gap.low && frequency <= gap.high);
}

/** 有限通道宽度造成的色散拖尾 σ 近似（秒）：8.3 μs · DM · Δf(MHz)/f(GHz)³ */
export function channelSmearing(dm: number, frequency: number, width: number) {
  return 8.3 * dm * width / Math.pow(frequency / 1000, 3) / 1e6;
}

/** 玩家可搜索的色散范围（由数据跨度决定） */
export function dmRange(config: SurveyConfig) {
  const fHi = channelEdge(config.receiver, config.channels, config.channels);
  const fLo = config.receiver.center - config.receiver.span / 2;
  const maxDelay = config.window * config.windows;
  const loGHz = fLo / 1000;
  const hiGHz = fHi / 1000;
  const dmMax = maxDelay / ((4.15 / 1000) * (1 / (loGHz * loGHz) - 1 / (hiGHz * hiGHz)));
  return { min: 0, max: Math.round(dmMax * 10) / 10 };
}

/** 以 DM 步进做网格搜索时的建议步长（约为最大 DM 的 1/30，保证 ≤12% 容差） */
export function dmStep(config: SurveyConfig) {
  const { max } = dmRange(config);
  return Math.max(0.2, Math.round((max / 30) * 10) / 10);
}

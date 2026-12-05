import type { Gap, SurveyConfig } from "../../../shared/document";

export const defaultConfig: SurveyConfig = {
  receiver: { center: 1000, span: 800, gain: 1 },
  channels: 128,
  window: 0.008,
  windows: 500,
  noiseError: 0.15,
  gaps: [{ low: 920, high: 980 }],
  threshold: 2,
  smooth: 0,
};

export const centerOptions = [
  { label: "600 MHz 低频巡天", center: 600 },
  { label: "1000 MHz 宽带巡天", center: 1000 },
  { label: "1300 MHz 高频巡天", center: 1300 },
];

export const spanOptions = [400, 600, 800];
export const channelOptions = [64, 96, 128];
export const windowOptions = [
  { label: "4 ms（时间分辨率高，积分块短）", value: 0.004 },
  { label: "8 ms（推荐）", value: 0.008 },
  { label: "16 ms（单块覆盖时间长）", value: 0.016 },
];

/** 缺测频段预设：空、单段缺失、中间挖空（制造色散/周期简并） */
export const gapPresets: { name: string; gaps: Gap[] }[] = [
  { name: "全段可用", gaps: [] },
  { name: "单段缺测", gaps: [{ low: 920, high: 980 }] },
  { name: "中段挖空", gaps: [{ low: 880, high: 1120 }] },
];

/** 把缺测段裁剪到当前接收频段内，并去除空段 */
export function sanitizeGaps(config: SurveyConfig): Gap[] {
  const low = config.receiver.center - config.receiver.span / 2;
  const high = config.receiver.center + config.receiver.span / 2;
  return config.gaps
    .map((gap) => ({
      low: Math.max(low, Math.min(gap.low, gap.high)),
      high: Math.min(high, Math.max(gap.low, gap.high)),
    }))
    .filter((gap) => gap.high - gap.low > 1);
}

export type Pointing = { ra: number; dec: number };

export type Receiver = { center: number; span: number; gain: number };

/** 观测配置：各通道宽度、时间积分窗、缺测频段、噪声误差都可由玩家设定 */
export type SurveyConfig = {
  receiver: Receiver;
  channels: number;
  /** 每个时间窗的积分长度，秒 */
  window: number;
  /** 时间窗数量 */
  windows: number;
  /** 噪声相对误差（0-1），影响每格的置信度与误差棒 */
  noiseError: number;
  /** 缺测频段，单位 MHz（闭合区间） */
  gaps: Gap[];
  /** 归一化后的候选判定门槛（z 分数） */
  threshold: number;
  /** 时间维箱式平滑半径（窗） */
  smooth: number;
};

export type Gap = { low: number; high: number };

/**
 * 单个频率通道的完整响应：保留整条曲线，绝不折叠。
 * values/windows 对应原始时间窗；缺测窗值为 null。
 */
export type Channel = {
  /** 通道中心频率 MHz */
  frequency: number;
  /** 通道宽度 MHz */
  width: number;
  /** 原始强度（缺测为 null） */
  values: (number | null)[];
  /** 每窗的噪声 1σ 估计 */
  errors: (number | null)[];
  /** 整条通道是否落在缺测频段内 */
  missing: boolean;
};

export type Observation = {
  id: string;
  start: number;
  end: number;
  config: SurveyConfig;
  pointing: Pointing;
  channels: Channel[];
  /** 每个时间窗的中心时刻 */
  times: number[];
};

/** 一次候选发射（可含多个相互竞争的色散/周期假设） */
export type PulseEvent = {
  id: string;
  /** 事件参考时刻（最高频通道对齐时刻，秒） */
  time: number;
  /** 事件参考频率 MHz */
  frequency: number;
  strength: number;
  /** 归一化证据（z 分数） */
  evidence: number;
  hypotheses: Hypothesis[];
  /** 各通道对最优假设的逐窗贡献，用于事件详情 */
  support: ChannelSupport[];
  /** 与相邻脉冲发生拖尾交叠的通道数 */
  overlappingChannels: number;
  /** 最优假设下，贡献为正的可用通道占比（地面宽带突发接近 1） */
  bandCoverage: number;
  /** 同一历元零色散证据 / 当前证据：越接近 1 越像地面干扰 */
  zeroDmRatio: number;
  /** 零色散且跨频段全覆盖：判定为地面宽带干扰 */
  terrestrial: boolean;
  status: EventStatus;
};

export type EventStatus = "confirmed" | "ambiguous" | "weak";

export type Hypothesis = {
  id: string;
  dm: number;
  period: number;
  /** 0 表示单脉冲 */
  pulseIndex: number;
  evidence: number;
  /** 留一频段核对结果 */
  holdout: HoldoutResult;
  /** 色散一致性：高频段与低频段独立对齐得到的延迟是否符合 DM 预测 */
  dispersionConsistent: boolean;
  /** 与当前最优假设的证据差 */
  margin: number;
};

export type FoldCheck = {
  fold: number;
  /** 训练段折回留出段后，留出窗的实际 z 分数 */
  predictedZ: number;
  pass: boolean;
  /** 留出段覆盖的通道索引 */
  channels: number[];
};

export type HoldoutResult = {
  checks: FoldCheck[];
  passCount: number;
  total: number;
  passed: boolean;
};

/** 单个原始时间窗对某次事件的信号贡献 */
export type WindowContribution = {
  window: number;
  time: number;
  /** 折回参考时刻后的延迟（秒） */
  delay: number;
  signal: number | null;
  z: number | null;
  missing: boolean;
  /** 是否与相邻脉冲的拖尾交叠 */
  overlapsNeighbor: boolean;
};

export type ChannelSupport = {
  channel: number;
  frequency: number;
  width: number;
  missing: boolean;
  /** 通道级合计贡献（信噪比） */
  totalZ: number;
  windows: WindowContribution[];
};

export type Verdict = "celestial" | "terrestrial";

export type LogEntry = {
  id: string;
  time: number;
  text: string;
  result?: "correct" | "wrong" | "info" | "ambiguous";
  observationId?: string;
  eventId?: string;
  /** 结构化数据：可行色散范围、缺测证据等，随日志一起下载 */
  data?: Record<string, unknown>;
};

export const budgetSeconds = 120;

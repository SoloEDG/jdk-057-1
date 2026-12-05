import type { Gap, SurveyConfig } from "../../../shared/document";
import {
  centerOptions,
  channelOptions,
  gapPresets,
  spanOptions,
  windowOptions,
} from "../model/defaults";

export function SurveyPanel({
  config,
  update,
  remaining,
}: {
  config: SurveyConfig;
  update: (next: SurveyConfig) => void;
  remaining: number;
}) {
  const blockSeconds = Math.round(config.window * config.windows);
  const set = (patch: Partial<SurveyConfig>) => update({ ...config, ...patch });
  const setGap = (index: number, patch: Partial<Gap>) => {
    const gaps = config.gaps.map((gap, i) => (i === index ? { ...gap, ...patch } : gap));
    set({ gaps });
  };
  const addGap = () =>
    set({
      gaps: [
        ...config.gaps,
        {
          low: config.receiver.center - 40,
          high: config.receiver.center + 40,
        },
      ],
    });

  return (
    <section>
      <h2>
        原始时频观测 <span>{blockSeconds} s / 积分块</span>
      </h2>
      <label>
        巡天频段中心
        <select
          aria-label="巡天频段中心"
          value={config.receiver.center}
          onChange={(event) =>
            set({ receiver: { ...config.receiver, center: +event.target.value } })
          }
        >
          {centerOptions.map((option) => (
            <option key={option.center} value={option.center}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        接收带宽 MHz
        <select
          aria-label="接收带宽"
          value={config.receiver.span}
          onChange={(event) =>
            set({ receiver: { ...config.receiver, span: +event.target.value } })
          }
        >
          {spanOptions.map((span) => (
            <option key={span} value={span}>
              {span} MHz
            </option>
          ))}
        </select>
      </label>
      <label>
        通道数（每通道宽度 {(config.receiver.span / config.channels).toFixed(2)} MHz）
        <select
          aria-label="通道数"
          value={config.channels}
          onChange={(event) => set({ channels: +event.target.value })}
        >
          {channelOptions.map((count) => (
            <option key={count} value={count}>
              {count} 通道
            </option>
          ))}
        </select>
      </label>
      <p>通道越宽，低频色散展宽越大，可能把短脉冲抹平或拖入相邻脉冲；搜寻弱脉冲建议用 128 通道。</p>
      <label>
        时间积分窗
        <select
          aria-label="时间积分窗"
          value={config.window}
          onChange={(event) => set({ window: +event.target.value })}
        >
          {windowOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        每块时间窗数 <output>{config.windows}</output>
        <input
          aria-label="每块时间窗数"
          type="range"
          min="200"
          max="600"
          step="50"
          value={config.windows}
          onChange={(event) => set({ windows: +event.target.value })}
        />
      </label>
      <label>
        噪声相对误差 <output>{Math.round(config.noiseError * 100)}%</output>
        <input
          aria-label="噪声相对误差"
          type="range"
          min="0"
          max="0.5"
          step="0.01"
          value={config.noiseError}
          onChange={(event) => set({ noiseError: +event.target.value })}
        />
      </label>
      <div className="gap-editor">
        <div className="section-heading">
          <h2>缺测频段</h2>
          <button className="subtle" onClick={addGap} aria-label="新增缺测频段">
            + 新增
          </button>
        </div>
        <div className="segmented">
          {gapPresets.map((preset) => (
            <button
              key={preset.name}
              aria-pressed={
                preset.gaps.length === config.gaps.length &&
                preset.gaps.every(
                  (gap, i) =>
                    config.gaps[i] &&
                    config.gaps[i].low === gap.low &&
                    config.gaps[i].high === gap.high,
                )
              }
              onClick={() => set({ gaps: preset.gaps.map((gap) => ({ ...gap })) })}
            >
              {preset.name}
            </button>
          ))}
        </div>
        {config.gaps.map((gap, index) => (
          <div className="gap-row" key={index}>
            <input
              aria-label={`缺测频段 ${index + 1} 下限`}
              type="number"
              value={gap.low}
              onChange={(event) => setGap(index, { low: +event.target.value })}
            />
            <span>–</span>
            <input
              aria-label={`缺测频段 ${index + 1} 上限`}
              type="number"
              value={gap.high}
              onChange={(event) => setGap(index, { high: +event.target.value })}
            />
            <button
              className="subtle"
              aria-label={`删除缺测频段 ${index + 1}`}
              onClick={() =>
                set({ gaps: config.gaps.filter((_, i) => i !== index) })
              }
            >
              删除
            </button>
          </div>
        ))}
        {config.gaps.length === 0 && <p>当前没有缺测频段，全部通道均可参与对齐。</p>}
      </div>
      <label>
        候选门槛 z <output>{config.threshold.toFixed(1)}</output>
        <input
          aria-label="候选门槛"
          type="range"
          min="1.2"
          max="3.5"
          step="0.1"
          value={config.threshold}
          onChange={(event) => set({ threshold: +event.target.value })}
        />
      </label>
      <label>
        时间平滑半径（窗） <output>{config.smooth}</output>
        <input
          aria-label="时间平滑半径"
          type="range"
          min="0"
          max="3"
          step="1"
          value={config.smooth}
          onChange={(event) => set({ smooth: +event.target.value })}
        />
      </label>
      <p className="warning" hidden={remaining >= blockSeconds}>
        剩余时段不足一个完整积分块（{blockSeconds} s）。
      </p>
    </section>
  );
}

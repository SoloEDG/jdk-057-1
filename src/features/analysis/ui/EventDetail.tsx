import type { Observation, PulseEvent } from "../../../shared/document";

function statusLabel(event: PulseEvent) {
  if (event.status === "confirmed") return { text: "留一核对通过 · 可确认", className: "success" };
  if (event.status === "ambiguous")
    return { text: "多组 DM/周期均可解释 · 无法区分（不消耗确定识别）", className: "warning" };
  return { text: "留出频段未复核出预测信号 · 证据弱", className: "warning" };
}

export function EventDetail({
  event,
  observation,
}: {
  event: PulseEvent;
  observation: Observation;
}) {
  const status = statusLabel(event);
  return (
    <div className="event-detail">
      <div className="event-head">
        <div>
          <strong className="mono">事件 T+{event.time.toFixed(3)} s</strong>
          <p className={status.className}>{status.text}</p>
        </div>
        <dl>
          <div>
            <dt>综合证据 z</dt>
            <dd>{event.evidence.toFixed(2)}</dd>
          </div>
          <div>
            <dt>拖尾跨脉冲通道</dt>
            <dd>{event.overlappingChannels} / {observation.channels.length}</dd>
          </div>
        </dl>
      </div>

      <h3>竞争假设与留一频段核对</h3>
      <ul className="hypothesis-list">
        {event.hypotheses.map((hypothesis, index) => (
          <li key={hypothesis.id} className={index === 0 ? "leading" : ""}>
            <div className="hypo-grid">
              <span className="mono">DM {hypothesis.dm} pc/cm³</span>
              <span className="mono">
                周期 {hypothesis.period === 0 ? "单脉冲" : `${hypothesis.period} s`}
              </span>
              <span>证据 z {hypothesis.evidence.toFixed(2)}</span>
              <span>差距 {hypothesis.margin.toFixed(2)}</span>
            </div>
            <div className="holdout">
              {hypothesis.holdout.checks.map((check) => (
                <span
                  key={check.fold}
                  className={`fold ${check.channels.length === 0 ? "empty" : check.pass ? "pass" : "fail"}`}
                  title={
                    check.channels.length === 0
                      ? "该折全部落在缺测频段，无证据可核对"
                      : `留出段预测窗实测 z=${check.predictedZ}`
                  }
                >
                  折{check.fold + 1}
                  {check.channels.length === 0
                    ? " 缺测"
                    : check.pass
                      ? ` ✓ ${check.predictedZ.toFixed(2)}`
                      : ` ✗ ${check.predictedZ.toFixed(2)}`}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <h3>各原始时间窗的信号贡献（保留整条通道响应）</h3>
      <div className="support-table" role="table">
        <div role="row" className="support-row support-header">
          <span role="columnheader">通道 MHz</span>
          <span role="columnheader">窗响应（时间 →）</span>
          <span role="columnheader">合计 z</span>
        </div>
        {event.support.map((channel) => (
          <div role="row" className="support-row" key={channel.channel}>
            <span role="cell" className="mono support-freq">
              {channel.frequency.toFixed(1)}
              <small>宽 {channel.width.toFixed(2)}</small>
            </span>
            <span role="cell" className="support-cells">
              {channel.windows.map((window) => {
                const z = window.z;
                const intensity = z === null ? 0 : Math.max(0, Math.min(1, (z + 0.5) / 3));
                return (
                  <span
                    key={window.window}
                    className={`support-cell ${window.missing ? "missing" : ""} ${
                      window.overlapsNeighbor ? "overlap" : ""
                    }`}
                    style={{ opacity: z === null ? 0.35 : 0.25 + intensity * 0.75 }}
                    title={
                      window.missing
                        ? `窗 ${window.window}：缺测`
                        : `窗 ${window.window} · t=${window.time.toFixed(3)}s · 延迟 ${window.delay.toFixed(3)}s · z=${z?.toFixed(2)}${
                            window.overlapsNeighbor ? " · 与相邻脉冲拖尾交叠" : ""
                          }`
                    }
                  />
                );
              })}
            </span>
            <span role="cell" className={`mono support-z ${channel.missing ? "missing" : ""}`}>
              {channel.missing ? "缺测" : channel.totalZ.toFixed(2)}
            </span>
          </div>
        ))}
      </div>
      <p>
        橙色描边的窗表示该通道色散拖尾已跨过相邻两次脉冲；这些窗不能单独作为对齐证据，
        须由其他通道的独立窗共同支持。
      </p>
    </div>
  );
}

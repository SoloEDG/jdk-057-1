import type { Observation, PulseEvent, Verdict } from "../../../shared/document";
import { EventDetail } from "./EventDetail";

const statusText: Record<PulseEvent["status"], string> = {
  confirmed: "可确认",
  ambiguous: "无法区分",
  weak: "证据弱",
};

function eventBadge(event: PulseEvent) {
  if (event.terrestrial)
    return { text: `零色散可解释 ${Math.round(event.zeroDmRatio * 100)}% · 地面干扰`, className: "status-rfi" };
  return { text: statusText[event.status], className: `status-${event.status}` };
}

export function AnalysisPanel({
  observation,
  events,
  selectedEventId,
  selectEvent,
  claim,
  claimCost,
  remaining,
  claimedKeys,
}: {
  observation?: Observation;
  events: PulseEvent[];
  selectedEventId?: string;
  selectEvent: (id: string) => void;
  claim: (event: PulseEvent, verdict: Verdict) => void;
  claimCost: number;
  remaining: number;
  claimedKeys: Set<string>;
}) {
  const selectedEvent = events.find((event) => event.id === selectedEventId);
  return (
    <section className="event-analysis">
      <h2>
        色散对齐分析{" "}
        <span>{observation ? `${observation.start.toFixed(1)}–${observation.end.toFixed(1)} s` : "等待观测"}</span>
      </h2>
      {!observation ? (
        <p>先在左侧配置通道宽度、积分窗与缺测频段，再进行一次积分观测。</p>
      ) : events.length === 0 ? (
        <p>没有超过门槛的对齐亮带。降低候选门槛、调整指向，或换用更宽的频段。</p>
      ) : (
        <>
          <div className="candidate-list">
            {events.map((event) => {
              const key = `${observation.id}/${event.id}`;
              const claimed = claimedKeys.has(key);
              const badge = eventBadge(event);
              const decisive = event.status === "confirmed" && !event.terrestrial;
              return (
                <div key={event.id} className={selectedEventId === event.id ? "selected" : ""}>
                  <button className="event-name" onClick={() => selectEvent(event.id)}>
                    <span className="mono">T+{event.time.toFixed(3)} s</span>
                    <span className={`status ${badge.className}`}>{badge.text}</span>
                    <span>DM {event.hypotheses[0].dm}</span>
                    <span>z {event.evidence.toFixed(2)}</span>
                    <span>覆盖 {Math.round(event.bandCoverage * 100)}%</span>
                  </button>
                  <div className="event-actions">
                    <button
                      disabled={!decisive || remaining < claimCost || claimed}
                      title={
                        claimed
                          ? "该事件已完成确定识别"
                          : event.terrestrial
                            ? "零色散全频段同步是地面干扰特征，应标记为地面干扰"
                            : decisive
                              ? `确认占用 ${claimCost} s 观测时段`
                              : "留一核对未给出唯一解释，暂不能确定识别（不消耗时段）"
                      }
                      className="primary"
                      onClick={() => claim(event, "celestial")}
                    >
                      {claimed ? "已识别" : "确认天体脉冲"}
                    </button>
                    <button
                      disabled={remaining < claimCost || claimed}
                      title={`标记为零色散地面干扰，占用 ${claimCost} s`}
                      onClick={() => claim(event, "terrestrial")}
                    >
                      标记地面干扰
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {selectedEvent && (
            <EventDetail event={selectedEvent} observation={observation} />
          )}
          {!selectedEvent && (
            <p>点击事件查看它从各原始窗获得的信号贡献与留一核对细节。</p>
          )}
        </>
      )}
    </section>
  );
}

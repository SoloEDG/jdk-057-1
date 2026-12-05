import type { LogEntry, Observation } from "../../../shared/document";
import { downloadLog } from "../lib/download";

export function LogPanel({
  entries,
  observations,
  review,
}: {
  entries: LogEntry[];
  observations: Observation[];
  review: (observationId: string) => void;
}) {
  return (
    <section className="observation-log">
      <h2>
        观测日志
        <button onClick={() => downloadLog(entries, observations)}>下载日志与原始立方体</button>
      </h2>
      <ol>
        {entries
          .slice()
          .reverse()
          .map((entry) => (
            <li key={entry.id} className={entry.result ?? ""}>
              <span className="mono">T+{entry.time.toFixed(1)}s</span>
              <span>{entry.text}</span>
              {entry.observationId && (
                <button onClick={() => review(entry.observationId!)}>复看原始观测</button>
              )}
            </li>
          ))}
      </ol>
      <p>下载内容包含完整通道响应、可行色散范围、缺测频段与零星丢点证据。</p>
    </section>
  );
}

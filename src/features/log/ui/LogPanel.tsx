import type { LogEntry, Observation } from "../../../shared/document";
import { downloadLog } from "../lib/download";
export function LogPanel({
  entries,
  review,
}: {
  entries: LogEntry[];
  review: (observation: Observation) => void;
}) {
  return (
    <section className="observation-log">
      <h2>
        观测日志 <button onClick={() => downloadLog(entries)}>下载日志</button>
      </h2>
      <ol>
        {entries
          .slice()
          .reverse()
          .map((entry) => (
            <li key={entry.id} className={entry.result ?? ""}>
              <span className="mono">T+{entry.time}s</span>
              <span>{entry.text}</span>
              {entry.observation && (
                <button onClick={() => review(entry.observation!)}>复看原始观测</button>
              )}
            </li>
          ))}
      </ol>
    </section>
  );
}

import type { LogEntry } from "../../../shared/document";
export function appendLog(
  entries: LogEntry[],
  text: string,
  time: number,
  extra: Partial<LogEntry> = {},
) {
  return [...entries, { ...extra, id: crypto.randomUUID(), text, time }];
}

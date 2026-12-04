import type { LogEntry } from "../../../shared/document";
export function downloadLog(entries: LogEntry[]) {
  const blob = new Blob([JSON.stringify({ version: 1, entries }, null, 2)], {
    type: "application/json",
  });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = "radio-observation-log.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

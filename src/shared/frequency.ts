import type { Receiver } from "./document";
export const binCount = 128;
export function frequencyAt(receiver: Receiver, index: number) {
  return receiver.center - receiver.span / 2 + ((index + 0.5) / binCount) * receiver.span;
}
export function indexAt(receiver: Receiver, frequency: number) {
  return Math.max(
    0,
    Math.min(
      binCount - 1,
      Math.floor(((frequency - receiver.center + receiver.span / 2) / receiver.span) * binCount),
    ),
  );
}

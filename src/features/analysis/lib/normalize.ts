import type { Channel, Observation } from "../../../shared/document";

export type ZCell = number | null;
export type ZMatrix = ZCell[][]; // [channel][window]

function mean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values: number[], average: number) {
  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) / values.length;
  return Math.sqrt(variance) || 1;
}

/** 平滑半径内的时间维箱式平均（仅在非缺测窗之间进行） */
function smoothRow(row: ZCell[], radius: number): ZCell[] {
  if (radius === 0) return row;
  return row.map((_, index) => {
    const slice: number[] = [];
    for (let k = Math.max(0, index - radius); k <= Math.min(row.length - 1, index + radius); k++) {
      const value = row[k];
      if (value !== null) slice.push(value);
    }
    return slice.length ? mean(slice) : null;
  });
}

/**
 * 用每条通道自身的原始窗数据估计噪声基底与 σ，再转成 z 分数。
 * 整条缺测通道与零星丢点都保留 null，绝不插值伪造证据。
 */
export function normalize(observation: Observation, smoothRadius = 0): ZMatrix {
  return observation.channels.map((channel: Channel) => {
    const present = channel.values.filter((value): value is number => value !== null);
    if (channel.missing || present.length < 3) {
      return channel.values.map(() => null);
    }
    const baseline = mean(present);
    const sigma = standardDeviation(present, baseline);
    const row = channel.values.map((value) =>
      value === null ? null : (value - baseline) / sigma,
    );
    return smoothRow(row, smoothRadius);
  });
}

/** 非缺测单元计数 */
export function validCells(matrix: ZMatrix) {
  let count = 0;
  for (const row of matrix) for (const cell of row) if (cell !== null) count++;
  return count;
}

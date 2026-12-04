import type { Pointing } from "../../../shared/document";
export type RadioSource = {
  pointing: Pointing;
  frequency: number;
  drift: number;
  period: number;
  terrestrial: boolean;
};
export const radioSources: RadioSource[] = [
  {
    pointing: { ra: 192, dec: 24 },
    frequency: 1420.34,
    drift: 0.00035,
    period: 8,
    terrestrial: false,
  },
  {
    pointing: { ra: 85, dec: -12 },
    frequency: 1419.68,
    drift: -0.0002,
    period: 5.5,
    terrestrial: false,
  },
  { pointing: { ra: 0, dec: 0 }, frequency: 1420.62, drift: 0, period: 0, terrestrial: true },
];
export function noise(time: number, index: number) {
  const hash = Math.sin(time * 127.31 + index * 311.17) * 43758.5453;
  return hash - Math.floor(hash);
}

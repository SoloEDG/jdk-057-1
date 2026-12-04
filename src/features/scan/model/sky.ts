import type { Pointing } from "../../../shared/document";
export const scanFields: { name: string; pointing: Pointing }[] = [
  { name: "北弧目标区", pointing: { ra: 192, dec: 24 } },
  { name: "西带目标区", pointing: { ra: 85, dec: -12 } },
  { name: "空白参考区", pointing: { ra: 270, dec: 52 } },
];
export function angularDistance(first: Pointing, last: Pointing) {
  const radians = Math.PI / 180;
  const cosine =
    Math.sin(first.dec * radians) * Math.sin(last.dec * radians) +
    Math.cos(first.dec * radians) *
      Math.cos(last.dec * radians) *
      Math.cos((first.ra - last.ra) * radians);
  return Math.acos(Math.max(-1, Math.min(1, cosine))) / radians;
}

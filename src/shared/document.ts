export type Pointing = { ra: number; dec: number };
export type Receiver = { center: number; span: number; gain: number };
export type Filter = { smooth: number; notch: boolean; threshold: number };
export type Spectrum = { time: number; bins: number[]; pointing: Pointing; receiver: Receiver };
export type Observation = {
  id: string;
  start: number;
  end: number;
  rows: Spectrum[];
  pointing: Pointing;
  receiver: Receiver;
};
export type Candidate = { frequency: number; strength: number; index: number };
export type Verdict = "celestial" | "terrestrial";
export type LogEntry = {
  id: string;
  time: number;
  text: string;
  result?: "correct" | "wrong";
  observation?: Observation;
};
export const budgetSeconds = 120;

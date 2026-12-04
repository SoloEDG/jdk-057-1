import { useMemo, useState } from "react";
import type {
  Candidate,
  Filter,
  LogEntry,
  Observation,
  Pointing,
  Receiver,
  Verdict,
} from "../shared/document";
import { budgetSeconds } from "../shared/document";
import { capture } from "../features/tuning";
import { averageSpectrum } from "../features/filtering";
import { findCandidates, judge } from "../features/analysis";
import { appendLog } from "../features/log";
export function useObservatory() {
  const [pointing, setPointing] = useState<Pointing>({ ra: 192, dec: 24 });
  const [receiver, setReceiver] = useState<Receiver>({ center: 1420, span: 2, gain: 1 });
  const [filter, setFilter] = useState<Filter>({ smooth: 0, notch: false, threshold: 1.4 });
  const [elapsed, setElapsed] = useState(0);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [selected, setSelected] = useState<Observation>();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [claims, setClaims] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const bins = useMemo(
    () => (selected ? averageSpectrum(selected, filter) : []),
    [selected, filter],
  );
  const candidates = selected ? findCandidates(bins, selected, filter.threshold) : [];
  function observe() {
    if (elapsed + 4 > budgetSeconds) return;
    const observation = capture(pointing, receiver, elapsed);
    setElapsed((value) => value + 4);
    setObservations((previous) => [...previous, observation]);
    setSelected(observation);
    setEntries((previous) =>
      appendLog(
        previous,
        `积分 4 s · RA ${pointing.ra}° / DEC ${pointing.dec}° · ${receiver.center.toFixed(2)} MHz`,
        observation.end,
        { observation },
      ),
    );
  }
  function claim(candidate: Candidate, verdict: Verdict) {
    if (!selected || elapsed + 8 > budgetSeconds) return;
    const key = selected.id + "/" + candidate.index;
    if (claims.includes(key)) return;
    const correct = judge(selected, candidate.frequency, verdict);
    setClaims((previous) => [...previous, key]);
    setElapsed((value) => value + 8);
    setScore((value) => value + (correct ? 10 : -5));
    setEntries((previous) =>
      appendLog(
        previous,
        `${candidate.frequency.toFixed(4)} MHz 判为${verdict === "celestial" ? "天体" : "地面"}，${correct ? "验证正确 +10" : "判断有误 -5"}，复核占用 8 s`,
        elapsed + 8,
        { result: correct ? "correct" : "wrong", observation: selected },
      ),
    );
  }
  return {
    pointing,
    setPointing,
    receiver,
    setReceiver,
    filter,
    setFilter,
    elapsed,
    observations,
    selected,
    setSelected,
    entries,
    score,
    bins,
    candidates,
    observe,
    claim,
    remaining: budgetSeconds - elapsed,
  };
}

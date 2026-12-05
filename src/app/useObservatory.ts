import { useMemo, useState } from "react";
import type {
  LogEntry,
  Observation,
  Pointing,
  PulseEvent,
  SurveyConfig,
  Verdict,
} from "../shared/document";
import { budgetSeconds } from "../shared/document";
import { dmRange } from "../shared/frequency";
import { capture } from "../features/tuning";
import { analyzeObservation, judge } from "../features/analysis";
import { appendLog } from "../features/log";
import { defaultConfig, sanitizeGaps } from "../features/survey";

const claimCost = 8;

export type Analysis = {
  events: PulseEvent[];
  matrix: ReturnType<typeof analyzeObservation>["matrix"];
};

export function useObservatory() {
  const [pointing, setPointing] = useState<Pointing>({ ra: 192, dec: 24 });
  const [config, setConfig] = useState<SurveyConfig>(defaultConfig);
  const [elapsed, setElapsed] = useState(0);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [selectedEventId, setSelectedEventId] = useState<string>();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [claimedKeys, setClaimedKeys] = useState<Set<string>>(new Set());
  const [score, setScore] = useState(0);

  const selected = observations.find((observation) => observation.id === selectedId);
  const blockSeconds = Math.max(1, Math.round(config.window * config.windows));

  const analysis: Analysis | undefined = useMemo(() => {
    if (!selected) return undefined;
    const result = analyzeObservation(selected, selected.config.smooth);
    return { events: result.events, matrix: result.matrix };
  }, [selected]);

  const events = useMemo(
    () =>
      (analysis?.events ?? []).filter((event) => event.evidence >= selected?.config.threshold!),
    [analysis, selected],
  );

  function updateConfig(next: SurveyConfig) {
    setConfig({ ...next, gaps: sanitizeGaps(next) });
  }

  function observe() {
    const safeConfig = { ...config, gaps: sanitizeGaps(config) };
    const cost = Math.max(1, Math.round(safeConfig.window * safeConfig.windows));
    if (elapsed + cost > budgetSeconds) return;
    const observation = capture(pointing, safeConfig, elapsed);
    const range = dmRange(safeConfig);
    setElapsed((value) => value + cost);
    setObservations((previous) => [...previous, observation]);
    setSelectedId(observation.id);
    setSelectedEventId(undefined);
    setEntries((previous) =>
      appendLog(
        previous,
        `积分 ${cost} s · RA ${pointing.ra}° / DEC ${pointing.dec}° · ${safeConfig.channels} 通道 × ${safeConfig.windows} 窗（${safeConfig.window * 1000} ms）· 缺测 ${safeConfig.gaps.length} 段`,
        elapsed + cost,
        {
          result: "info",
          observationId: observation.id,
          data: {
            feasibleDm: range,
            gaps: safeConfig.gaps,
            noiseError: safeConfig.noiseError,
            observationId: observation.id,
          },
        },
      ),
    );
  }

  function review(observationId: string) {
    setSelectedId(observationId);
    setSelectedEventId(undefined);
  }

  function claim(event: PulseEvent, verdict: Verdict) {
    if (!selected || elapsed + claimCost > budgetSeconds) return;
    const key = `${selected.id}/${event.id}`;
    if (claimedKeys.has(key)) return;
    // 无法区分或地面干扰事件不允许消耗天体确定识别：面板按钮已禁用，这里再兜底
    if (verdict === "celestial" && (event.status !== "confirmed" || event.terrestrial)) return;

    const best = event.hypotheses[0];
    const result = judge(selected, best.dm, best.period, verdict);
    setClaimedKeys((previous) => new Set(previous).add(key));
    setElapsed((value) => value + claimCost);
    setScore((value) => value + (result.correct ? 10 : -5));
    setEntries((previous) =>
      appendLog(
        previous,
        `${verdict === "celestial" ? "确认天体脉冲" : "标记地面干扰"} · DM ${best.dm} / 周期 ${
          best.period === 0 ? "单发" : `${best.period}s`
        } · ${result.reason} ${result.correct ? "+10" : "-5"}，复核占用 ${claimCost} s`,
        elapsed + claimCost,
        {
          result: result.correct ? "correct" : "wrong",
          observationId: selected.id,
          eventId: event.id,
          data: {
            dm: best.dm,
            period: best.period,
            verdict,
            feasibleDm: dmRange(selected.config),
            holdout: best.holdout,
            truth: {
              matchedSource: result.matchedSource,
              truthDm: result.truthDm,
              truthPeriod: result.truthPeriod,
            },
          },
        },
      ),
    );
  }

  return {
    pointing,
    setPointing,
    config,
    updateConfig,
    elapsed,
    blockSeconds,
    observations,
    selected,
    selectedId,
    selectedEventId,
    setSelectedEventId,
    entries,
    claimedKeys,
    score,
    events,
    matrix: analysis?.matrix ?? [],
    observe,
    review,
    claim,
    claimCost,
    remaining: budgetSeconds - elapsed,
  };
}

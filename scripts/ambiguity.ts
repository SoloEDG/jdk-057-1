import { capture } from "../src/features/tuning";
import { analyzeObservation } from "../src/features/analysis";
import { defaultConfig } from "../src/features/survey/model/defaults";
import type { SurveyConfig } from "../src/shared/document";

if (!globalThis.crypto) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).crypto = { randomUUID: () => "t" };
}

const gapScenarios: { name: string; gaps: { low: number; high: number }[] }[] = [
  { name: "无缺测", gaps: [] },
  { name: "中段小缺口", gaps: [{ low: 920, high: 980 }] },
  { name: "中段宽挖空", gaps: [{ low: 850, high: 1150 }] },
  { name: "双缺口", gaps: [{ low: 800, high: 880 }, { low: 1050, high: 1130 }] },
];

for (const scenario of gapScenarios) {
  const config: SurveyConfig = {
    ...defaultConfig,
    gaps: scenario.gaps,
    receiver: { ...defaultConfig.receiver },
  };
  const observation = capture({ ra: 192, dec: 24 }, config, 0);
  const missing = observation.channels.filter((c) => c.missing).length;
  const { events } = analyzeObservation(observation, 0);
  const ambiguous = events.filter((e) => e.status === "ambiguous");
  console.log(`\n【${scenario.name}】缺测通道 ${missing}/${observation.channels.length}，无法区分事件 ${ambiguous.length}`);
  for (const event of ambiguous) {
    console.log(`  T+${event.time.toFixed(3)} 竞争假设：`);
    for (const h of event.hypotheses.slice(0, 4)) {
      console.log(
        `    DM=${h.dm} 周期=${h.period} z=${h.evidence} 留一=${h.holdout.passCount}/${h.holdout.total} 差距=${h.margin}`,
      );
    }
  }
  // 展示所有事件的状态分布
  console.log("  状态分布:", events.map((e) => `${e.status}(${e.hypotheses[0].dm})`).join(", "));
}

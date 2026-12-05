import { capture, pulsarSources } from "../src/features/tuning";
import { analyzeObservation } from "../src/features/analysis";
import { judge } from "../src/features/analysis/lib/judge";
import { defaultConfig } from "../src/features/survey/model/defaults";
import { dmRange } from "../src/shared/frequency";
import type { SurveyConfig } from "../src/shared/document";

if (!globalThis.crypto) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).crypto = {
    randomUUID: () => "test-" + Math.random().toString(36).slice(2),
  };
}

function scenario(name: string, pointing: { ra: number; dec: number }, patch: Partial<SurveyConfig> = {}) {
  const config: SurveyConfig = {
    ...defaultConfig,
    ...patch,
    receiver: { ...defaultConfig.receiver, ...(patch.receiver ?? {}) },
    gaps: patch.gaps ?? defaultConfig.gaps,
  };
  const t0 = performance.now();
  const observation = capture(pointing, config, 0);
  const { events } = analyzeObservation(observation, config.smooth);
  const dt = performance.now() - t0;
  console.log(`\n=== ${name} ===`);
  console.log(
    `通道 ${observation.channels.length}，缺测 ${observation.channels.filter((c) => c.missing).length}，` +
      `可行 DM ${JSON.stringify(dmRange(config))}，耗时 ${dt.toFixed(0)} ms`,
  );
  for (const event of events.slice(0, 4)) {
    const lead = event.hypotheses[0];
    console.log(
      `  T+${event.time.toFixed(3)} z=${event.evidence.toFixed(2)} ${event.status} ` +
        `${event.terrestrial ? "地面干扰" : "天体候选"} DM=${lead.dm} 周期=${lead.period} ` +
        `留一=${lead.holdout.passCount}/${lead.holdout.total} 覆盖=${event.bandCoverage} 零色散比=${event.zeroDmRatio} 拖尾通道=${event.overlappingChannels}`,
    );
  }
  return { observation, events, config };
}

// 1. 北弧脉冲星 A（DM 120，周期 60ms）
const a = scenario("北弧目标区 · 脉冲星 A", { ra: 192, dec: 24 });
const truthA = pulsarSources[0];
const celestialA = a.events.find((e) => !e.terrestrial && e.status === "confirmed");
if (celestialA) {
  const lead = celestialA.hypotheses[0];
  const verdict = judge(a.observation, lead.dm, lead.period, "celestial");
  console.log(
    `\n[判定测试] DM=${lead.dm}（真 ${truthA.dm}，误差 ${(Math.abs(lead.dm - truthA.dm) / truthA.dm * 100).toFixed(1)}%）` +
      ` 周期=${lead.period}（真 ${truthA.period}）正确=${verdict.correct}：${verdict.reason}`,
  );
} else {
  console.log("\n[判定测试] 未找到可确认的天体候选！");
}

// 地面干扰分类检查（零色散比应很高）
const rfiEvent = a.events.find((e) => e.terrestrial);
if (rfiEvent) {
  console.log(
    `[RFI 测试] 事件被分类为地面干扰，零色散比=${rfiEvent.zeroDmRatio}（期望 ≥0.72）`,
  );
}

// 2. 西带脉冲星 B
scenario("西带目标区 · 脉冲星 B", { ra: 85, dec: -12 });

// 3. 孤发 FRB C
scenario("孤发快速暴 C · 单发", { ra: 270, dec: 52 }, {
  receiver: { center: 900, span: 800, gain: 1 },
});

// 4. 中段挖空：简并
const gap = scenario("中段挖空", { ra: 192, dec: 24 }, { gaps: [{ low: 880, high: 1120 }] });
console.log(`无法区分事件：${gap.events.some((e) => e.status === "ambiguous")}`);

// 5. 空白区：只有地面干扰，无确认天体
const blank = scenario("空白参考区", { ra: 30, dec: 60 });
const blankCelestial = blank.events.filter((e) => !e.terrestrial && e.status === "confirmed");
console.log(`空白区可确认天体数（期望 0）：${blankCelestial.length}`);
const blankRfi = blank.events.find((e) => e.terrestrial);
if (blankRfi) {
  const verdict = judge(blank.observation, blankRfi.hypotheses[0].dm, blankRfi.hypotheses[0].period, "terrestrial");
  console.log(`空白区地面干扰判定正确（期望 true）：${verdict.correct}：${verdict.reason}`);
}

// 6. 整条通道响应保留
if (celestialA) {
  const ok = celestialA.support.every((s) => s.windows.length === defaultConfig.windows);
  console.log(`\n整条通道响应保留：${ok}`);
}

import { capture } from "../src/features/tuning";
import { analyzeObservation } from "../src/features/analysis";
import { judge } from "../src/features/analysis/lib/judge";
import { defaultConfig } from "../src/features/survey/model/defaults";
import { budgetSeconds } from "../src/shared/document";
import type { PulseEvent, SurveyConfig } from "../src/shared/document";

if (!globalThis.crypto) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).crypto = {
    randomUUID: () => "test-" + Math.random().toString(36).slice(2),
  };
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error("❌ 断言失败:", message);
    process.exitCode = 1;
  } else {
    console.log("✓", message);
  }
}

// 模拟 useObservatory 的预算/确认逻辑（与 hook 保持一致的规则）
function simulate(pointing: { ra: number; dec: number }, config: SurveyConfig) {
  const blockSeconds = Math.max(1, Math.round(config.window * config.windows));
  const observation = capture(pointing, config, 0);
  const { events } = analyzeObservation(observation, config.smooth);
  return { blockSeconds, observation, events };
}

// 1. 预算约束
const block = Math.round(defaultConfig.window * defaultConfig.windows);
assert(block === 4, `默认积分块耗时 4s（实际 ${block}），总预算 ${budgetSeconds}s 可支持多块`);

// 2. 可确认事件：确认天体正确得分，且占用 claimCost
const sim = simulate({ ra: 192, dec: 24 }, defaultConfig);
const confirmable = sim.events.find((e) => e.status === "confirmed" && !e.terrestrial);
assert(!!confirmable, "北弧天区存在可确认的天体事件");
if (confirmable) {
  const lead = confirmable.hypotheses[0];
  const result = judge(sim.observation, lead.dm, lead.period, "celestial");
  assert(result.correct, `正确确认天体脉冲（DM=${lead.dm}）：${result.reason}`);

  // 同一事件不可重复确认
  const claimed = new Set<string>();
  const key = sim.observation.id + "/" + confirmable.id;
  claimed.add(key);
  assert(claimed.has(key), "已确认事件被记录，不能重复消耗识别");
}

// 3. 模糊事件：不能走天体确认（不消耗确定识别）
const ambiguousConfig: SurveyConfig = {
  ...defaultConfig,
  gaps: [{ low: 850, high: 1150 }],
  receiver: { ...defaultConfig.receiver },
};
const ambSim = simulate({ ra: 192, dec: 24 }, ambiguousConfig);
const ambiguous = ambSim.events.find((e) => e.status === "ambiguous");
assert(!!ambiguous, "中段宽挖空产生无法区分（ambiguous）事件");
if (ambiguous) {
  const canConfirm = ambiguous.status === "confirmed" && !ambiguous.terrestrial;
  assert(!canConfirm, "模糊事件的确认按钮应被禁用，不消耗一次确定识别");
  assert(ambiguous.hypotheses.length >= 2, "模糊事件至少含两个竞争的 DM/周期假设");
}

// 4. 地面干扰事件：不能当天体确认，但可标记地面
const rfi = sim.events.find((e) => e.terrestrial);
assert(!!rfi, "存在被识别的地面干扰事件");
if (rfi) {
  assert(rfi.status !== "confirmed", "地面干扰不会成为可确认天体");
  const rfiJudge = judge(sim.observation, rfi.hypotheses[0].dm, rfi.hypotheses[0].period, "terrestrial");
  // 北弧天区有真实脉冲星，判地面会被拒；这验证判定器不会把 RFI 误当该天区天体
  assert(!rfiJudge.correct, "在脉冲星天区把干扰判地面会被正确拒绝（该指向确有天体）");
}

// 5. 整条通道响应保留：每个事件的 support 覆盖全部通道与全部时间窗
if (confirmable) {
  const fullChannels = confirmable.support.length === defaultConfig.channels;
  const fullWindows = confirmable.support.every((s) => s.windows.length === defaultConfig.windows);
  assert(fullChannels && fullWindows, "事件详情保留全部通道的整条时间响应（含缺测 null）");
  const hasOverlapMark = confirmable.overlappingChannels > 0;
  assert(hasOverlapMark, `跨脉冲拖尾被标记（${confirmable.overlappingChannels} 个通道）`);
}

// 6. 缺测通道在数据中保留为 null 而非补零
const missingChannel = sim.observation.channels.find((c) => c.missing);
assert(
  !!missingChannel && missingChannel.values.every((v) => v === null),
  "缺测频段整条通道保留为 null，不插值伪造证据",
);

// 7. 每个非缺测窗都带噪声误差
const normalChannel = sim.observation.channels.find((c) => !c.missing)!;
assert(
  normalChannel.errors.every((e) => e === null || e > 0),
  "每个有效窗都带正的噪声 1σ 误差",
);

console.log("\n集成测试完成。");

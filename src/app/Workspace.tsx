import { useObservatory } from "./useObservatory";
import { SkyCanvas, ScanPanel } from "../features/scan";
import { TuningPanel } from "../features/tuning";
import { FilterPanel } from "../features/filtering";
import { AnalysisPanel, Waterfall } from "../features/analysis";
import { LogPanel } from "../features/log";
export function Workspace() {
  const radio = useObservatory();
  const selectedReceiver = radio.selected?.receiver;
  const visible = radio.observations.filter(
    (observation) =>
      observation.receiver.center === selectedReceiver?.center &&
      observation.receiver.span === selectedReceiver?.span,
  );
  return (
    <div className="radio-app">
      <header>
        <div>
          <span className="eyebrow">DEEP FIELD / RADIO SEARCH</span>
          <h1>
            深空来信 <span>射电信号搜寻游戏</span>
          </h1>
        </div>
        <div className="radio-budget">
          <strong data-testid="remaining">{radio.remaining} s</strong>
          <span>剩余观测时段</span>
          <span>得分 {radio.score}</span>
        </div>
      </header>
      <main className="radio-layout">
        <aside>
          <ScanPanel
            pointing={radio.pointing}
            update={radio.setPointing}
            observe={radio.observe}
            remaining={radio.remaining}
          />
          <TuningPanel receiver={radio.receiver} update={radio.setReceiver} />
          <FilterPanel filter={radio.filter} update={radio.setFilter} />
        </aside>
        <div className="radio-center">
          <section className="sky-panel">
            <h2>
              天区扫描 <span>点击星图选择指向</span>
            </h2>
            <SkyCanvas pointing={radio.pointing} update={radio.setPointing} />
          </section>
          <section className="waterfall-panel">
            <h2>
              连续观测{" "}
              <span>
                {selectedReceiver
                  ? `${(selectedReceiver.center - selectedReceiver.span / 2).toFixed(2)}–${(selectedReceiver.center + selectedReceiver.span / 2).toFixed(2)} MHz`
                  : "频谱瀑布"}
              </span>
            </h2>
            <Waterfall observations={visible} filter={radio.filter} />
            <p>向下为观测先后；保留同带宽历史，指向变化可由日志核对。</p>
          </section>
          <AnalysisPanel
            observation={radio.selected}
            bins={radio.bins}
            candidates={radio.candidates}
            claim={radio.claim}
            remaining={radio.remaining}
          />
        </div>
        <aside>
          <LogPanel entries={radio.entries} review={radio.setSelected} />
          <section>
            <h2>观测任务</h2>
            <p>先连续观测，再改变指向和过滤条件。天体脉冲随时间变化，地面载波会出现在多个天区。</p>
            <p>本地合成信号。每次积分消耗 4 秒，判断复核消耗 8 秒。</p>
          </section>
        </aside>
      </main>
    </div>
  );
}

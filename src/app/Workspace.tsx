import { useObservatory } from "./useObservatory";
import { SkyCanvas, ScanPanel } from "../features/scan";
import { SurveyPanel } from "../features/survey";
import { AnalysisPanel, Waterfall } from "../features/analysis";
import { LogPanel } from "../features/log";

export function Workspace() {
  const radio = useObservatory();
  const selectedEvent = radio.events.find((event) => event.id === radio.selectedEventId);

  return (
    <div className="radio-app">
      <header>
        <div>
          <span className="eyebrow">WIDE-BAND / DISPERSION SEARCH</span>
          <h1>
            深空来信 <span>星际色散短脉冲搜寻</span>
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
            blockSeconds={radio.blockSeconds}
          />
          <SurveyPanel config={radio.config} update={radio.updateConfig} remaining={radio.remaining} />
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
              原始时间-频率立方体
              <span>
                {radio.selected
                  ? `${(
                      radio.selected.config.receiver.center -
                      radio.selected.config.receiver.span / 2
                    ).toFixed(0)}–${(
                      radio.selected.config.receiver.center +
                      radio.selected.config.receiver.span / 2
                    ).toFixed(0)} MHz · ${radio.selected.channels.length} 通道`
                  : "等待积分观测"}
              </span>
            </h2>
            <Waterfall
              observation={radio.selected}
              matrix={radio.matrix}
              selectedEvent={selectedEvent}
            />
          </section>
          <AnalysisPanel
            observation={radio.selected}
            events={radio.events}
            selectedEventId={radio.selectedEventId}
            selectEvent={radio.setSelectedEventId}
            claim={radio.claim}
            claimCost={radio.claimCost}
            remaining={radio.remaining}
            claimedKeys={radio.claimedKeys}
          />
        </div>
        <aside>
          <LogPanel
            entries={radio.entries}
            observations={radio.observations}
            review={radio.review}
          />
          <section>
            <h2>搜寻任务</h2>
            <p>
              星际色散让低频通道晚到。在允许的 DM 范围内调整对齐，把各通道亮带对回同一次发射；
              低频拖尾可能跨过相邻脉冲，中段缺测会让两种 DM/周期组合同时成立。
            </p>
            <p>
              只有留一频段核对通过且解释唯一时才能确认；无法区分的事件不会消耗确定识别。
              每次积分按块耗时，确认复核占用 {radio.claimCost} 秒。
            </p>
          </section>
        </aside>
      </main>
    </div>
  );
}

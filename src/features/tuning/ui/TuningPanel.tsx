import type { Receiver } from "../../../shared/document";
export function TuningPanel({
  receiver,
  update,
}: {
  receiver: Receiver;
  update: (receiver: Receiver) => void;
}) {
  return (
    <section>
      <h2>
        频段调谐 <span>MHz</span>
      </h2>
      <label>
        中心频率 <output>{receiver.center.toFixed(2)}</output>
        <input
          aria-label="中心频率"
          type="range"
          min="1419"
          max="1421"
          step=".01"
          value={receiver.center}
          onChange={(event) => update({ ...receiver, center: +event.target.value })}
        />
      </label>
      <label>
        接收带宽
        <select
          aria-label="接收带宽"
          value={receiver.span}
          onChange={(event) => update({ ...receiver, span: +event.target.value })}
        >
          <option value="2">2.0 MHz</option>
          <option value="1">1.0 MHz</option>
          <option value=".5">0.5 MHz</option>
        </select>
      </label>
      <label>
        增益 <output>{receiver.gain.toFixed(1)}×</output>
        <input
          aria-label="接收增益"
          type="range"
          min=".5"
          max="2"
          step=".1"
          value={receiver.gain}
          onChange={(event) => update({ ...receiver, gain: +event.target.value })}
        />
      </label>
    </section>
  );
}

import type { Pointing } from "../../../shared/document";
import { scanFields } from "../model/sky";
export function ScanPanel({
  pointing,
  update,
  observe,
  remaining,
  blockSeconds,
}: {
  pointing: Pointing;
  update: (pointing: Pointing) => void;
  observe: () => void;
  remaining: number;
  blockSeconds: number;
}) {
  return (
    <section>
      <h2>天区扫描</h2>
      <div className="field-buttons">
        {scanFields.map((field) => (
          <button key={field.name} onClick={() => update({ ...field.pointing })}>
            {field.name}
          </button>
        ))}
      </div>
      <label>
        赤经 <output>{pointing.ra.toFixed(0)}°</output>
        <input
          aria-label="赤经"
          type="range"
          min="0"
          max="360"
          value={pointing.ra}
          onChange={(event) => update({ ...pointing, ra: +event.target.value })}
        />
      </label>
      <label>
        赤纬 <output>{pointing.dec.toFixed(0)}°</output>
        <input
          aria-label="赤纬"
          type="range"
          min="-90"
          max="90"
          value={pointing.dec}
          onChange={(event) => update({ ...pointing, dec: +event.target.value })}
        />
      </label>
      <button className="primary full" disabled={remaining < blockSeconds} onClick={observe}>
        积分观测 {blockSeconds} s
      </button>
    </section>
  );
}

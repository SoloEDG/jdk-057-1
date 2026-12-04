import type { Filter } from "../../../shared/document";
export function FilterPanel({
  filter,
  update,
}: {
  filter: Filter;
  update: (filter: Filter) => void;
}) {
  return (
    <section>
      <h2>信号过滤</h2>
      <label>
        平滑半径 <output>{filter.smooth} 个频格</output>
        <input
          aria-label="平滑半径"
          type="range"
          min="0"
          max="3"
          step="1"
          value={filter.smooth}
          onChange={(event) => update({ ...filter, smooth: +event.target.value })}
        />
      </label>
      <label>
        候选门槛 <output>{filter.threshold.toFixed(1)}</output>
        <input
          aria-label="候选门槛"
          type="range"
          min="1"
          max="3"
          step=".1"
          value={filter.threshold}
          onChange={(event) => update({ ...filter, threshold: +event.target.value })}
        />
      </label>
      <label className="check">
        <input
          aria-label="剔除已知地面载波"
          type="checkbox"
          checked={filter.notch}
          onChange={(event) => update({ ...filter, notch: event.target.checked })}
        />
        剔除 1420.62 MHz 已知载波
      </label>
    </section>
  );
}

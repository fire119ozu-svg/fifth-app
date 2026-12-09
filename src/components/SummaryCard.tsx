import { SMALL_QUANTITY_RATIO, classifyMultiple, formatMultiple } from '../domain/calc';

export function SummaryCard({ total, count, errors }: { total: number; count: number; errors: number }) {
  const info = classifyMultiple(total);
  const pct = Math.min(total, 1.2) / 1.2;
  return (
    <section className={`summary summary--${info.level}`} aria-label="合計倍数">
      <div className="summary__head">
        <span className="summary__label">合計倍数（{count}品目）</span>
        <span className="summary__badge">{info.title}</span>
      </div>
      <div className="summary__value" aria-live="polite">
        {formatMultiple(total)}
        <span className="summary__unit">倍</span>
      </div>
      <div className="meter" aria-hidden="true">
        <div className="meter__fill" style={{ width: `${pct * 100}%` }} />
        <div className="meter__mark" style={{ left: `${(SMALL_QUANTITY_RATIO / 1.2) * 100}%` }}><span>0.2</span></div>
        <div className="meter__mark" style={{ left: `${(1 / 1.2) * 100}%` }}><span>1.0</span></div>
      </div>
      <p className="summary__desc">{info.description}</p>
      {errors > 0 && <p className="summary__warn">⚠ 計算できない行が{errors}件あります（合計に含まれていません）</p>}
      <p className="summary__note">※目安です。少量危険物の扱いは自治体の火災予防条例で異なる場合があります。</p>
    </section>
  );
}

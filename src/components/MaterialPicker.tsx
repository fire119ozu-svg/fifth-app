import { useMemo, useState } from 'react';
import { HAZARD_CLASSES, classLabel } from '../data/hazardousMaterials';
import type { HazardClassId, HazardMaterial } from '../domain/types';
import { formatQuantity } from '../domain/calc';

interface Props {
  materials: HazardMaterial[];
  selectedId?: string;
  onSelect: (m: HazardMaterial) => void;
}

/** 類で絞り込み＋キーワード検索（品名・物品例） */
export function MaterialPicker({ materials, selectedId, onSelect }: Props) {
  const [cls, setCls] = useState<HazardClassId | 0>(() => materials.find((m) => m.id === selectedId)?.classId ?? 4);
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return materials.filter((m) => {
      if (kw) {
        const hay = [m.name, ...(m.examples ?? []), m.note ?? '', classLabel(m.classId)].join(' ').toLowerCase();
        return hay.includes(kw);
      }
      return cls === 0 || m.classId === cls;
    });
  }, [materials, cls, q]);

  return (
    <div className="picker">
      <input
        className="input"
        type="search"
        placeholder="品名・物品名で検索（例：灯油、アセトン）"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="品目を検索"
      />
      {!q && (
        <div className="chips" role="tablist" aria-label="類で絞り込み">
          {HAZARD_CLASSES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={cls === c.id}
              className={`chip ${cls === c.id ? 'chip--active' : ''}`}
              onClick={() => setCls(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      {!q && cls !== 0 && <p className="picker__caption">{HAZARD_CLASSES.find((c) => c.id === cls)?.property}</p>}
      <ul className="picker__list">
        {list.length === 0 && <li className="empty">該当する品目がありません。「品目」タブからカスタム品目を追加できます。</li>}
        {list.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              className={`picker__item ${m.id === selectedId ? 'picker__item--selected' : ''}`}
              onClick={() => onSelect(m)}
            >
              <span className="picker__name">
                {q && <span className="tag">{classLabel(m.classId)}</span>}
                {m.name}
                {m.custom && <span className="tag tag--custom">カスタム</span>}
              </span>
              <span className="picker__qty">
                {formatQuantity(m.designatedQuantity)}
                {m.unit}
              </span>
              {m.examples && m.examples.length > 0 && <span className="picker__examples">例：{m.examples.join('、')}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

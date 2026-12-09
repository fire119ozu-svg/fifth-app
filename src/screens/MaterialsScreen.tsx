import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { HAZARD_CLASSES, classLabel } from '../data/hazardousMaterials';
import { formatQuantity } from '../domain/calc';
import type { BaseUnit, HazardClassId, HazardMaterial } from '../domain/types';
import { useMaterials } from '../hooks/useData';
import { barcodeRepository } from '../repositories/barcodeRepository';
import { materialRepository } from '../repositories/materialRepository';
import { NumberField } from '../components/NumberField';
import { Sheet } from '../components/Sheet';
import { useFeedback } from '../components/feedback';

function CustomMaterialEditor({ editing, onClose }: { editing?: HazardMaterial; onClose: () => void }) {
  const { toast } = useFeedback();
  const [classId, setClassId] = useState<HazardClassId>(editing?.classId ?? 4);
  const [name, setName] = useState(editing?.name ?? '');
  const [qty, setQty] = useState<number | undefined>(editing?.designatedQuantity);
  const [unit, setUnit] = useState<BaseUnit>(editing?.unit ?? 'L');
  const [examples, setExamples] = useState(editing?.examples?.join('、') ?? '');
  const valid = name.trim() !== '' && qty !== undefined && qty > 0;

  const save = async () => {
    if (!valid) return;
    await materialRepository.saveCustom({
      id: editing?.id,
      classId,
      name: name.trim(),
      designatedQuantity: qty!,
      unit,
      examples: examples.split(/[、,，]/).map((s) => s.trim()).filter(Boolean),
    });
    toast('カスタム品目を保存しました', 'success');
    onClose();
  };

  return (
    <Sheet
      title={editing ? 'カスタム品目を編集' : 'カスタム品目を追加'}
      onClose={onClose}
      footer={<button type="button" className="btn btn--primary btn--block btn--lg" disabled={!valid} onClick={save}>保存</button>}
    >
      <div className="field">
        <label htmlFor="cm-class" className="field__label">類</label>
        <select id="cm-class" className="input" value={classId} onChange={(e) => {
          const c = Number(e.target.value) as HazardClassId;
          setClassId(c);
          setUnit(c === 4 ? 'L' : 'kg');
        }}>
          {HAZARD_CLASSES.map((c) => <option key={c.id} value={c.id}>{c.label} {c.property}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="cm-name" className="field__label">品名</label>
        <input id="cm-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="例：自社塗料A（第2石油類 非水溶性）" />
      </div>
      <div className="grid-2">
        <NumberField id="cm-qty" label="指定数量" value={qty} onChange={setQty} placeholder="例：1000" />
        <div className="field">
          <label htmlFor="cm-unit" className="field__label">単位</label>
          <select id="cm-unit" className="input" value={unit} onChange={(e) => setUnit(e.target.value as BaseUnit)}>
            <option value="L">L</option>
            <option value="kg">kg</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="cm-ex" className="field__label">物品例（任意・読点区切り）</label>
        <input id="cm-ex" className="input" value={examples} onChange={(e) => setExamples(e.target.value)} />
      </div>
    </Sheet>
  );
}

export function MaterialsScreen() {
  const { custom, byId } = useMaterials();
  const barcodes = useLiveQuery(() => barcodeRepository.list(), [], []);
  const { confirm, toast } = useFeedback();
  const [editor, setEditor] = useState<{ editing?: HazardMaterial } | null>(null);
  const [openClass, setOpenClass] = useState<HazardClassId | null>(4);

  const removeCustom = async (m: HazardMaterial) => {
    const used = await materialRepository.usageCount(m.id);
    const ok = await confirm({
      title: `「${m.name}」を削除しますか？`,
      message: used > 0 ? `保管リスト・バーコードで${used}件使用中です。使用中の行は登録時の指定数量で計算され続けます。` : undefined,
      confirmLabel: '削除',
      danger: true,
    });
    if (ok) {
      await materialRepository.deleteCustom(m.id);
      toast('削除しました');
    }
  };

  const removeBarcode = async (code: string) => {
    if (await confirm({ title: 'バーコード登録を削除しますか？', message: code, confirmLabel: '削除', danger: true })) {
      await barcodeRepository.remove(code);
      toast('削除しました');
    }
  };

  return (
    <div className="screen">
      <section>
        <div className="section-head">
          <h2 className="section-title">カスタム品目</h2>
          <button type="button" className="btn btn--primary" onClick={() => setEditor({})}>＋ 追加</button>
        </div>
        {custom.length === 0 ? (
          <p className="muted">社内品目など、マスタにない品目を追加できます。</p>
        ) : (
          <ul className="simple-list">
            {custom.map((m) => (
              <li key={m.id} className="simple-list__item">
                <button type="button" className="simple-list__main" onClick={() => setEditor({ editing: m })}>
                  <span className="tag">{classLabel(m.classId)}</span> {m.name}
                  <span className="muted"> {formatQuantity(m.designatedQuantity)}{m.unit}</span>
                </button>
                <button type="button" className="icon-btn icon-btn--danger" aria-label={`${m.name}を削除`} onClick={() => removeCustom(m)}>🗑</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="section-title">登録済みバーコード（{barcodes.length}）</h2>
        {barcodes.length === 0 ? (
          <p className="muted">スキャン画面で登録したバーコードがここに表示されます。</p>
        ) : (
          <ul className="simple-list">
            {barcodes.map((b) => {
              const m = byId.get(b.materialId);
              return (
                <li key={b.code} className="simple-list__item">
                  <div className="simple-list__main">
                    <div>{b.productName}</div>
                    <div className="muted small">
                      {b.code} ／ {m ? `${classLabel(m.classId)} ${m.name}` : '（品目不明）'}
                      {b.capacity ? ` ／ ${formatQuantity(b.capacity)}${b.capacityUnit ?? ''}` : ''}
                    </div>
                  </div>
                  <button type="button" className="icon-btn icon-btn--danger" aria-label={`${b.code}を削除`} onClick={() => removeBarcode(b.code)}>🗑</button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="section-title">品目マスタ（指定数量一覧）</h2>
        {HAZARD_CLASSES.map((c) => {
          const list = [...byId.values()].filter((m) => m.classId === c.id && !m.custom);
          const open = openClass === c.id;
          return (
            <div key={c.id} className="accordion">
              <button type="button" className="accordion__head" aria-expanded={open} onClick={() => setOpenClass(open ? null : c.id)}>
                <span><strong>{c.label}</strong> {c.property}</span>
                <span aria-hidden>{open ? '▲' : '▼'}</span>
              </button>
              {open && (
                <table className="master-table">
                  <tbody>
                    {list.map((m) => (
                      <tr key={m.id}>
                        <td>
                          {m.name}
                          {m.examples && <div className="muted small">例：{m.examples.join('、')}</div>}
                          {m.note && <div className="muted small">{m.note}</div>}
                        </td>
                        <td className="num">{formatQuantity(m.designatedQuantity)}{m.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          );
        })}
      </section>

      {editor && <CustomMaterialEditor editing={editor.editing} onClose={() => setEditor(null)} />}
    </div>
  );
}


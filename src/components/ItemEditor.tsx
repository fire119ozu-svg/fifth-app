import { useMemo, useState } from 'react';
import { classLabel } from '../data/hazardousMaterials';
import { calcMultiple, classifyMultiple, conversionErrorMessage, formatMultiple, formatQuantity } from '../domain/calc';
import type { HazardMaterial, InventoryItem, QuantityUnit } from '../domain/types';
import { UNIT_OPTIONS, unitDimension } from '../domain/units';
import { useMaterials } from '../hooks/useData';
import { barcodeRepository } from '../repositories/barcodeRepository';
import { inventoryRepository } from '../repositories/inventoryRepository';
import { MaterialPicker } from './MaterialPicker';
import { NumberField, Stepper } from './NumberField';
import { Sheet } from './Sheet';
import { useFeedback } from './feedback';

export interface ItemDraft {
  materialId?: string;
  productName?: string;
  unitQuantity?: number;
  unit?: QuantityUnit;
  count?: number;
  density?: number;
  barcode?: string;
}

interface Props {
  siteId: string;
  /** 編集時は既存アイテム */
  editing?: InventoryItem;
  draft?: ItemDraft;
  /** バーコードの紐付けもローカル登録するか（スキャンからの新規登録時） */
  registerBarcode?: boolean;
  title?: string;
  onClose: () => void;
  onSaved?: () => void;
}

export function ItemEditor({ siteId, editing, draft, registerBarcode, title, onClose, onSaved }: Props) {
  const { all, byId } = useMaterials();
  const { toast } = useFeedback();
  const init = editing ?? draft ?? {};
  const [materialId, setMaterialId] = useState<string | undefined>(init.materialId);
  const [picking, setPicking] = useState(!init.materialId);
  const [productName, setProductName] = useState(init.productName ?? '');
  const [unitQuantity, setUnitQuantity] = useState<number | undefined>(init.unitQuantity);
  const [unit, setUnit] = useState<QuantityUnit | undefined>(init.unit);
  const [count, setCount] = useState(init.count ?? 1);
  const [density, setDensity] = useState<number | undefined>(init.density);
  const [saveMapping, setSaveMapping] = useState(!!registerBarcode);
  const [saving, setSaving] = useState(false);

  const material: HazardMaterial | undefined = materialId ? byId.get(materialId) : undefined;
  const effectiveUnit: QuantityUnit = unit ?? (material?.unit === 'kg' ? 'kg' : 'L');
  const needsDensity = !!material && unitDimension(effectiveUnit) !== material.unit;

  const preview = useMemo(() => {
    if (!material || unitQuantity === undefined) return null;
    return calcMultiple(material, unitQuantity * count, effectiveUnit, needsDensity ? density : undefined);
  }, [material, unitQuantity, count, effectiveUnit, density, needsDensity]);

  const canSave = !!material && preview?.ok === true && unitQuantity! > 0 && !saving;

  const selectMaterial = (m: HazardMaterial) => {
    setMaterialId(m.id);
    setPicking(false);
    if (!unit) setUnit(m.unit);
  };

  const save = async () => {
    if (!material || unitQuantity === undefined || !canSave) return;
    setSaving(true);
    try {
      const payload = {
        siteId,
        materialId: material.id,
        productName: productName.trim() || undefined,
        unitQuantity,
        unit: effectiveUnit,
        count,
        density: needsDensity ? density : undefined,
        barcode: init.barcode,
      };
      if (editing) await inventoryRepository.update(editing.id, payload, material);
      else await inventoryRepository.add(payload, material);
      if (saveMapping && init.barcode) {
        await barcodeRepository.save({
          code: init.barcode,
          materialId: material.id,
          productName: productName.trim() || material.name,
          capacity: unitQuantity,
          capacityUnit: effectiveUnit,
          density: needsDensity ? density : undefined,
          source: 'user',
        });
      }
      toast(editing ? '更新しました' : 'リストに追加しました', 'success');
      onSaved?.();
      onClose();
    } catch (e) {
      toast(`保存に失敗しました：${(e as Error).message}`, 'error');
      setSaving(false);
    }
  };

  const level = preview?.ok ? classifyMultiple(preview.multiple).level : undefined;

  return (
    <Sheet
      title={title ?? (editing ? '数量を変更' : '品目を追加')}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn--primary btn--block btn--lg" disabled={!canSave} onClick={save}>
          {editing ? '変更を保存' : 'リストに追加'}
        </button>
      }
    >
      {init.barcode && (
        <p className="barcode-chip">
          <span aria-hidden>▥</span> {init.barcode}
        </p>
      )}

      <div className="field">
        <span className="field__label">危険物の品名</span>
        {material && !picking ? (
          <button type="button" className="selected-material" onClick={() => setPicking(true)}>
            <span className="tag">{classLabel(material.classId)}</span>
            <span className="selected-material__name">{material.name}</span>
            <span className="selected-material__qty">
              指定数量 {formatQuantity(material.designatedQuantity)}
              {material.unit}
            </span>
            <span className="selected-material__change">変更</span>
          </button>
        ) : (
          <MaterialPicker materials={all} selectedId={materialId} onSelect={selectMaterial} />
        )}
      </div>

      {material && !picking && (
        <>
          <div className="field">
            <label htmlFor="pname" className="field__label">製品名・メモ（任意）</label>
            <input id="pname" className="input" value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="例：灯油 18L缶" />
          </div>

          <div className="grid-2">
            <NumberField id="uq" label="1容器あたりの量" value={unitQuantity} onChange={setUnitQuantity} placeholder="例：18" />
            <div className="field">
              <label htmlFor="unit" className="field__label">単位</label>
              <select id="unit" className="input" value={effectiveUnit} onChange={(e) => setUnit(e.target.value as QuantityUnit)}>
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>

          <Stepper id="count" label="容器数" value={count} onChange={setCount} />

          {needsDensity && (
            <NumberField
              id="density"
              label={`比重（${effectiveUnit} → ${material.unit} の換算に必要）`}
              value={density}
              onChange={setDensity}
              placeholder="例：0.8"
              hint="SDSの比重（密度 g/cm³）を入力してください"
            />
          )}

          <div className={`preview ${level ? `preview--${level}` : ''}`} aria-live="polite">
            {preview?.ok ? (
              <>
                <div className="preview__row">
                  <span>合計量</span>
                  <strong>
                    {formatQuantity(preview.baseQuantity)} {material.unit}
                    {preview.converted && '（比重換算）'}
                  </strong>
                </div>
                <div className="preview__row preview__row--big">
                  <span>倍数</span>
                  <strong>{formatMultiple(preview.multiple)} 倍</strong>
                </div>
                <p className="preview__formula">
                  {formatQuantity(preview.baseQuantity)} ÷ {formatQuantity(material.designatedQuantity)} = {formatMultiple(preview.multiple)}
                </p>
              </>
            ) : preview ? (
              <p className="field__error">{conversionErrorMessage[preview.reason]}</p>
            ) : (
              <p className="muted">数量を入力すると倍数を計算します</p>
            )}
          </div>

          {init.barcode && (
            <label className="check">
              <input type="checkbox" checked={saveMapping} onChange={(e) => setSaveMapping(e.target.checked)} />
              <span>このバーコードを品目・容量と紐付けて端末に登録する</span>
            </label>
          )}
        </>
      )}
    </Sheet>
  );
}

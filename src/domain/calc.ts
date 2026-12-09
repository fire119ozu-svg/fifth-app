import type { BaseUnit, HazardMaterial, QuantityUnit } from './types';
import { UNITS } from './units';

/** 浮動小数点誤差（0.1+0.2 等）で境界判定がぶれないよう丸める */
const EPS_DIGITS = 9;
const clean = (n: number) => Number(n.toFixed(EPS_DIGITS));

export type ConversionResult =
  | { ok: true; value: number; converted: boolean }
  | { ok: false; reason: 'invalid-quantity' | 'needs-density' | 'invalid-density' };

/**
 * 入力数量を指定数量の基準単位（L または kg）に換算する。
 * 体積⇔質量の換算には比重（kg/L ≒ g/mL）が必要。
 */
export function toBaseQuantity(
  quantity: number,
  unit: QuantityUnit,
  baseUnit: BaseUnit,
  density?: number,
): ConversionResult {
  if (!Number.isFinite(quantity) || quantity < 0) return { ok: false, reason: 'invalid-quantity' };
  const def = UNITS[unit];
  const inDimension = quantity * def.factor;
  if (def.dimension === baseUnit) return { ok: true, value: clean(inDimension), converted: false };
  if (density === undefined || density === null) return { ok: false, reason: 'needs-density' };
  if (!Number.isFinite(density) || density <= 0) return { ok: false, reason: 'invalid-density' };
  // L → kg: × 比重 / kg → L: ÷ 比重
  const value = def.dimension === 'L' ? inDimension * density : inDimension / density;
  return { ok: true, value: clean(value), converted: true };
}

export type MultipleResult =
  | { ok: true; baseQuantity: number; multiple: number; converted: boolean }
  | { ok: false; reason: 'invalid-quantity' | 'needs-density' | 'invalid-density' | 'invalid-designated' };

/** 倍数 = 数量 ÷ 指定数量 */
export function calcMultiple(
  material: Pick<HazardMaterial, 'designatedQuantity' | 'unit'>,
  totalQuantity: number,
  unit: QuantityUnit,
  density?: number,
): MultipleResult {
  if (!(material.designatedQuantity > 0)) return { ok: false, reason: 'invalid-designated' };
  const base = toBaseQuantity(totalQuantity, unit, material.unit, density);
  if (!base.ok) return base;
  return {
    ok: true,
    baseQuantity: base.value,
    multiple: clean(base.value / material.designatedQuantity),
    converted: base.converted,
  };
}

/** 倍数の合計 */
export function sumMultiples(multiples: number[]): number {
  return clean(multiples.reduce((a, b) => a + b, 0));
}

export type ThresholdLevel = 'designated' | 'small' | 'below';

export interface ThresholdInfo {
  level: ThresholdLevel;
  title: string;
  description: string;
}

/** 少量危険物の下限（指定数量の1/5） */
export const SMALL_QUANTITY_RATIO = 0.2;

/** 倍数に応じた目安。※最終判断は担当者・所轄消防/自治体条例で確認 */
export function classifyMultiple(total: number): ThresholdInfo {
  const t = clean(total);
  if (t >= 1) {
    return {
      level: 'designated',
      title: '指定数量以上',
      description: '消防法の許可を受けた製造所・貯蔵所・取扱所での貯蔵・取扱いが必要となる目安です。',
    };
  }
  if (t >= SMALL_QUANTITY_RATIO) {
    return {
      level: 'small',
      title: '少量危険物（指定数量の1/5以上）',
      description: '市町村の火災予防条例により届出・技術基準の対象となる目安です。',
    };
  }
  return {
    level: 'below',
    title: '指定数量の1/5未満',
    description: '上記の基準未満の目安です。条例で別の定めがある場合があります。',
  };
}

/** 表示用：境界をまたいで見えないよう切り捨てで丸める */
export function formatMultiple(n: number, digits = 3): string {
  const p = 10 ** digits;
  const v = Math.floor(clean(n) * p) / p;
  return v.toFixed(digits);
}

export function formatQuantity(n: number): string {
  if (!Number.isFinite(n)) return '-';
  return Number(n.toFixed(4)).toLocaleString('ja-JP', { maximumFractionDigits: 4 });
}

export const conversionErrorMessage: Record<string, string> = {
  'invalid-quantity': '数量を正しく入力してください',
  'needs-density': '単位の種類（体積/質量）が指定数量と異なるため、比重の入力が必要です',
  'invalid-density': '比重は0より大きい数値で入力してください',
  'invalid-designated': '指定数量が正しくありません',
};

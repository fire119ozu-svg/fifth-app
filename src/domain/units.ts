import type { BaseUnit, QuantityUnit } from './types';

interface UnitDef {
  dimension: BaseUnit;
  /** 基準単位（L または kg）への係数 */
  factor: number;
  label: string;
}

export const UNITS: Record<QuantityUnit, UnitDef> = {
  mL: { dimension: 'L', factor: 0.001, label: 'mL' },
  L: { dimension: 'L', factor: 1, label: 'L' },
  kL: { dimension: 'L', factor: 1000, label: 'kL' },
  g: { dimension: 'kg', factor: 0.001, label: 'g' },
  kg: { dimension: 'kg', factor: 1, label: 'kg' },
  t: { dimension: 'kg', factor: 1000, label: 't' },
};

export const UNIT_OPTIONS: QuantityUnit[] = ['mL', 'L', 'kL', 'g', 'kg', 't'];

export function unitDimension(unit: QuantityUnit): BaseUnit {
  return UNITS[unit].dimension;
}

export function isQuantityUnit(v: unknown): v is QuantityUnit {
  return typeof v === 'string' && v in UNITS;
}

/** 文字列から単位を推測（外部データの "500ml" "18L" "1kg" 等） */
export function parseCapacity(text: string): { value: number; unit: QuantityUnit } | null {
  const normalized = text
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/ｍｌ|ミリリットル/gi, 'ml')
    .replace(/ℓ|リットル/g, 'l')
    .replace(/キログラム/g, 'kg')
    .replace(/グラム/g, 'g');
  const m = normalized.match(/(\d+(?:\.\d+)?)\s*(ml|kl|l|kg|g|t)\b/i);
  if (!m) return null;
  const value = Number(m[1]);
  const u = m[2].toLowerCase();
  const map: Record<string, QuantityUnit> = { ml: 'mL', l: 'L', kl: 'kL', g: 'g', kg: 'kg', t: 't' };
  return Number.isFinite(value) && value > 0 ? { value, unit: map[u] } : null;
}

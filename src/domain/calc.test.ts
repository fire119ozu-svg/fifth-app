import { describe, expect, it } from 'vitest';
import { calcMultiple, classifyMultiple, formatMultiple, sumMultiples, toBaseQuantity } from './calc';
import { isValidGtin, normalizeBarcode } from './barcode';
import { parseCapacity } from './units';

const gasoline = { designatedQuantity: 200, unit: 'L' as const };
const sulfur = { designatedQuantity: 100, unit: 'kg' as const };

describe('toBaseQuantity', () => {
  it('同次元の単位換算', () => {
    expect(toBaseQuantity(500, 'mL', 'L')).toEqual({ ok: true, value: 0.5, converted: false });
    expect(toBaseQuantity(2, 'kL', 'L')).toEqual({ ok: true, value: 2000, converted: false });
    expect(toBaseQuantity(250, 'g', 'kg')).toEqual({ ok: true, value: 0.25, converted: false });
  });
  it('異次元は比重が必要', () => {
    expect(toBaseQuantity(10, 'kg', 'L')).toEqual({ ok: false, reason: 'needs-density' });
    expect(toBaseQuantity(10, 'kg', 'L', 0.8)).toEqual({ ok: true, value: 12.5, converted: true });
    expect(toBaseQuantity(10, 'L', 'kg', 1.4)).toEqual({ ok: true, value: 14, converted: true });
    expect(toBaseQuantity(10, 'L', 'kg', 0)).toEqual({ ok: false, reason: 'invalid-density' });
  });
  it('不正な数量', () => {
    expect(toBaseQuantity(-1, 'L', 'L').ok).toBe(false);
    expect(toBaseQuantity(NaN, 'L', 'L').ok).toBe(false);
  });
});

describe('calcMultiple / sum / classify', () => {
  it('倍数 = 数量 ÷ 指定数量', () => {
    const r = calcMultiple(gasoline, 18 * 4, 'L');
    expect(r.ok && r.multiple).toBe(0.36);
    const s = calcMultiple(sulfur, 50, 'kg');
    expect(s.ok && s.multiple).toBe(0.5);
  });
  it('合計と浮動小数点誤差', () => {
    expect(sumMultiples([0.1, 0.2, 0.7])).toBe(1);
    expect(classifyMultiple(sumMultiples([0.1, 0.1])).level).toBe('small');
    expect(classifyMultiple(0.1999).level).toBe('below');
    expect(classifyMultiple(1).level).toBe('designated');
  });
  it('表示は切り捨て', () => {
    expect(formatMultiple(0.99999)).toBe('0.999');
    expect(formatMultiple(1)).toBe('1.000');
  });
});

describe('barcode', () => {
  it('JANチェックディジット', () => {
    expect(isValidGtin('4901234567894')).toBe(true);
    expect(isValidGtin('4901234567890')).toBe(false);
    expect(isValidGtin('2000000000015')).toBe(true);
  });
  it('正規化', () => {
    expect(normalizeBarcode(' ４９０１ 234 ')).toBe('4901234');
  });
  it('容量パース', () => {
    expect(parseCapacity('ガソリン携行缶 20L')).toEqual({ value: 20, unit: 'L' });
    expect(parseCapacity('500ml')).toEqual({ value: 500, unit: 'mL' });
    expect(parseCapacity('１８ℓ')).toEqual({ value: 18, unit: 'L' });
    expect(parseCapacity('none')).toBeNull();
  });
});

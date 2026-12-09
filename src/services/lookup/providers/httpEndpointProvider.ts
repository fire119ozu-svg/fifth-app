import { isQuantityUnit, parseCapacity } from '../../../domain/units';
import { safeGetJson } from '../../net/safeGet';
import type { LookupProvider, LookupResult } from '../types';

/**
 * 汎用のバーコード検索エンドポイント（GET）。
 * URLテンプレートの {code} をバーコード番号に置換して取得する。
 *
 * 想定レスポンス（mapResponse で変更可能）:
 *   { "productName": "...", "capacity": 18, "unit": "L" }  または  { "name": "...", "size": "18L" }
 */
export class HttpEndpointProvider implements LookupProvider {
  readonly remote = true;
  constructor(
    readonly urlTemplate: string,
    readonly name = '外部検索',
    private readonly mapResponse: (code: string, data: unknown) => Omit<LookupResult, 'source' | 'providerName'> | null = defaultMap,
  ) {}

  async lookup(code: string): Promise<LookupResult | null> {
    // 送るのはバーコード番号のみ
    const url = this.urlTemplate.replace('{code}', encodeURIComponent(code));
    const res = await safeGetJson(url);
    if (!res.ok) {
      if (res.reason === 'http' && res.status === 404) return null;
      throw new LookupNetworkError(res.reason);
    }
    const mapped = this.mapResponse(code, res.data);
    return mapped ? { ...mapped, source: 'endpoint', providerName: this.name } : null;
  }
}

export class LookupNetworkError extends Error {
  constructor(readonly reason: string) {
    super(`lookup failed: ${reason}`);
  }
}

function defaultMap(code: string, data: unknown): Omit<LookupResult, 'source' | 'providerName'> | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const name = [d.productName, d.name, d.title].find((v) => typeof v === 'string' && v) as string | undefined;
  if (!name) return null;
  let capacity = typeof d.capacity === 'number' ? d.capacity : undefined;
  let capacityUnit = isQuantityUnit(d.unit) ? d.unit : undefined;
  if (capacity === undefined) {
    const parsed = parseCapacity([d.size, d.capacity, name].filter((v) => typeof v === 'string').join(' '));
    if (parsed) {
      capacity = parsed.value;
      capacityUnit = parsed.unit;
    }
  }
  return {
    code,
    productName: name,
    capacity,
    capacityUnit,
    materialId: typeof d.materialId === 'string' ? d.materialId : undefined,
  };
}

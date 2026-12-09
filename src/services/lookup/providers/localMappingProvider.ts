import { barcodeRepository } from '../../../repositories/barcodeRepository';
import type { LookupProvider, LookupResult } from '../types';

/** ユーザーが端末に登録した紐付け（最優先・オフライン可） */
export class LocalMappingProvider implements LookupProvider {
  readonly name = '端末に登録済み';
  readonly remote = false;

  async lookup(code: string): Promise<LookupResult | null> {
    const m = await barcodeRepository.get(code);
    if (!m) return null;
    return {
      code,
      productName: m.productName,
      capacity: m.capacity,
      capacityUnit: m.capacityUnit,
      materialId: m.materialId,
      density: m.density,
      source: 'local',
      providerName: this.name,
    };
  }
}

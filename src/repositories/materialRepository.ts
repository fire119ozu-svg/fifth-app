import { HAZARDOUS_MATERIALS } from '../data/hazardousMaterials';
import { db, newId } from '../db/database';
import type { HazardMaterial } from '../domain/types';

/** 組込みマスタ + カスタム品目を統合して提供する */
export const materialRepository = {
  builtin(): HazardMaterial[] {
    return HAZARDOUS_MATERIALS;
  },

  async listCustom(): Promise<HazardMaterial[]> {
    return db.customMaterials.orderBy('classId').toArray();
  },

  async listAll(): Promise<HazardMaterial[]> {
    return [...HAZARDOUS_MATERIALS, ...(await this.listCustom())];
  },

  async saveCustom(input: Omit<HazardMaterial, 'id' | 'custom'> & { id?: string }): Promise<HazardMaterial> {
    const m: HazardMaterial = { ...input, id: input.id ?? `custom-${newId()}`, custom: true };
    await db.customMaterials.put(m);
    return m;
  },

  async deleteCustom(id: string): Promise<void> {
    await db.customMaterials.delete(id);
  },

  async usageCount(id: string): Promise<number> {
    const [items, codes] = await Promise.all([
      db.items.where('materialId').equals(id).count(),
      db.barcodes.where('materialId').equals(id).count(),
    ]);
    return items + codes;
  },
};

export function indexMaterials(list: HazardMaterial[]): Map<string, HazardMaterial> {
  return new Map(list.map((m) => [m.id, m]));
}

import { db, newId } from '../db/database';
import type { HazardMaterial, InventoryItem } from '../domain/types';

export type NewInventoryItem = Omit<InventoryItem, 'id' | 'createdAt' | 'updatedAt' | 'materialSnapshot'>;

function snapshot(m: HazardMaterial): InventoryItem['materialSnapshot'] {
  return { classId: m.classId, name: m.name, designatedQuantity: m.designatedQuantity, unit: m.unit };
}

export const inventoryRepository = {
  async listBySite(siteId: string): Promise<InventoryItem[]> {
    const rows = await db.items.where('siteId').equals(siteId).toArray();
    return rows.sort((a, b) => a.createdAt - b.createdAt);
  },

  async add(input: NewInventoryItem, material: HazardMaterial): Promise<InventoryItem> {
    const now = Date.now();
    const item: InventoryItem = { ...input, id: newId(), materialSnapshot: snapshot(material), createdAt: now, updatedAt: now };
    await db.items.add(item);
    return item;
  },

  async update(id: string, patch: Partial<NewInventoryItem>, material?: HazardMaterial): Promise<void> {
    await db.items.update(id, {
      ...patch,
      ...(material ? { materialSnapshot: snapshot(material) } : {}),
      updatedAt: Date.now(),
    });
  },

  async remove(id: string): Promise<void> {
    await db.items.delete(id);
  },

  async clearSite(siteId: string): Promise<void> {
    await db.items.where('siteId').equals(siteId).delete();
  },
};

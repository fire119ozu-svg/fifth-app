import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { HAZARDOUS_MATERIALS } from '../data/hazardousMaterials';
import { db } from '../db/database';
import { calcMultiple, sumMultiples, type MultipleResult } from '../domain/calc';
import type { HazardMaterial, InventoryItem } from '../domain/types';
import { indexMaterials } from '../repositories/materialRepository';

/** 組込み + カスタム品目（ライブ更新） */
export function useMaterials() {
  const custom = useLiveQuery(() => db.customMaterials.toArray(), [], [] as HazardMaterial[]);
  return useMemo(() => {
    const all = [...HAZARDOUS_MATERIALS, ...custom.sort((a, b) => a.classId - b.classId || a.name.localeCompare(b.name, 'ja'))];
    return { all, custom, byId: indexMaterials(all) };
  }, [custom]);
}

export function useSites() {
  return useLiveQuery(() => db.sites.orderBy('createdAt').toArray(), []);
}

export interface ComputedItem {
  item: InventoryItem;
  material: Pick<HazardMaterial, 'classId' | 'name' | 'designatedQuantity' | 'unit'>;
  missingMaterial: boolean;
  totalQuantity: number;
  result: MultipleResult;
}

export function computeItem(item: InventoryItem, byId: Map<string, HazardMaterial>): ComputedItem {
  const m = byId.get(item.materialId);
  const material = m ?? item.materialSnapshot;
  const totalQuantity = item.unitQuantity * item.count;
  return { item, material, missingMaterial: !m, totalQuantity, result: calcMultiple(material, totalQuantity, item.unit, item.density) };
}

/** 現場の保管リストと合計倍数 */
export function useSiteInventory(siteId: string | undefined, byId: Map<string, HazardMaterial>) {
  const items = useLiveQuery(
    async () => (siteId ? (await db.items.where('siteId').equals(siteId).toArray()).sort((a, b) => a.createdAt - b.createdAt) : []),
    [siteId],
  );
  return useMemo(() => {
    if (!items) return undefined;
    const computed = items.map((i) => computeItem(i, byId));
    const total = sumMultiples(computed.map((c) => (c.result.ok ? c.result.multiple : 0)));
    const errors = computed.filter((c) => !c.result.ok).length;
    return { computed, total, errors };
  }, [items, byId]);
}

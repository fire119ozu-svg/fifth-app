import Dexie, { type Table } from 'dexie';
import type { BarcodeMapping, HazardMaterial, InventoryItem, Site } from '../domain/types';
import type { LookupResult } from '../services/lookup/types';

export interface LookupCacheEntry {
  code: string;
  /** null = 外部で見つからなかった（ネガティブキャッシュ） */
  result: LookupResult | null;
  provider: string;
  fetchedAt: number;
}

export interface RemoteMasterEntry {
  code: string;
  productName: string;
  capacity?: number;
  capacityUnit?: string;
  materialId?: string;
  density?: number;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

/**
 * 端末内データベース（IndexedDB）。
 * ここに保存されたデータは外部へ一切送信しない。
 */
export class AppDatabase extends Dexie {
  sites!: Table<Site, string>;
  items!: Table<InventoryItem, string>;
  customMaterials!: Table<HazardMaterial, string>;
  barcodes!: Table<BarcodeMapping, string>;
  lookupCache!: Table<LookupCacheEntry, string>;
  remoteMaster!: Table<RemoteMasterEntry, string>;
  meta!: Table<MetaEntry, string>;

  constructor(name = 'hazmat-calc') {
    super(name);
    this.version(1).stores({
      sites: 'id, createdAt',
      items: 'id, siteId, materialId, createdAt',
      customMaterials: 'id, classId',
      barcodes: 'code, materialId, updatedAt',
      lookupCache: 'code, fetchedAt',
      remoteMaster: 'code',
      meta: 'key',
    });
  }
}

export const db = new AppDatabase();

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

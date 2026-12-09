import { db } from '../db/database';
import type { BarcodeMapping, HazardMaterial, InventoryItem, Site } from '../domain/types';
import { isQuantityUnit } from '../domain/units';

export const BACKUP_APP_ID = 'hazmat-calc';
export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  schemaVersion: number;
  exportedAt: string;
  sites: Site[];
  items: InventoryItem[];
  customMaterials: HazardMaterial[];
  barcodes: BarcodeMapping[];
}

export async function exportBackup(): Promise<BackupFile> {
  const [sites, items, customMaterials, barcodes] = await Promise.all([
    db.sites.toArray(),
    db.items.toArray(),
    db.customMaterials.toArray(),
    db.barcodes.toArray(),
  ]);
  return {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    sites,
    items,
    customMaterials,
    barcodes,
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** インポートJSONの検証。不正な行は除外し、件数を報告する */
export function parseBackup(text: string): { data: BackupFile; skipped: number } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('JSONとして読み込めません。ファイルを確認してください。');
  }
  if (!isObj(raw) || raw.app !== BACKUP_APP_ID) throw new Error('このアプリのバックアップファイルではありません。');
  if (!isNum(raw.schemaVersion) || raw.schemaVersion > BACKUP_SCHEMA_VERSION) {
    throw new Error('新しいバージョンのアプリで作成されたファイルです。アプリを更新してください。');
  }
  let skipped = 0;
  const filter = <T>(arr: unknown, ok: (v: Record<string, unknown>) => boolean): T[] => {
    if (!Array.isArray(arr)) return [];
    return arr.filter((v) => {
      const good = isObj(v) && ok(v);
      if (!good) skipped++;
      return good;
    }) as T[];
  };
  const sites = filter<Site>(raw.sites, (v) => isStr(v.id) && typeof v.name === 'string' && isNum(v.createdAt));
  const items = filter<InventoryItem>(
    raw.items,
    (v) =>
      isStr(v.id) && isStr(v.siteId) && isStr(v.materialId) && isNum(v.unitQuantity) &&
      isNum(v.count) && isQuantityUnit(v.unit) && isObj(v.materialSnapshot),
  );
  const customMaterials = filter<HazardMaterial>(
    raw.customMaterials,
    (v) => isStr(v.id) && isStr(v.name) && isNum(v.classId) && isNum(v.designatedQuantity) && (v.unit === 'L' || v.unit === 'kg'),
  ).map((m) => ({ ...m, custom: true }));
  const barcodes = filter<BarcodeMapping>(raw.barcodes, (v) => isStr(v.code) && isStr(v.materialId) && typeof v.productName === 'string');
  return {
    data: { app: BACKUP_APP_ID, schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt: String(raw.exportedAt ?? ''), sites, items, customMaterials, barcodes },
    skipped,
  };
}

/** mode=replace: 既存データを置換 / merge: 同じIDは上書きし、その他は残す */
export async function importBackup(data: BackupFile, mode: 'replace' | 'merge'): Promise<void> {
  await db.transaction('rw', [db.sites, db.items, db.customMaterials, db.barcodes], async () => {
    if (mode === 'replace') {
      await Promise.all([db.sites.clear(), db.items.clear(), db.customMaterials.clear(), db.barcodes.clear()]);
    }
    await db.sites.bulkPut(data.sites);
    await db.items.bulkPut(data.items);
    await db.customMaterials.bulkPut(data.customMaterials);
    await db.barcodes.bulkPut(data.barcodes);
  });
}

/** 全データ削除（外部取得キャッシュも含む） */
export async function clearAllData(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()));
}

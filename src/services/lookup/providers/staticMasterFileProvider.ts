import { db, type RemoteMasterEntry } from '../../../db/database';
import { isQuantityUnit } from '../../../domain/units';
import { safeGetJson } from '../../net/safeGet';
import type { LookupProvider, LookupResult } from '../types';

/**
 * 静的なバーコードマスタJSONを丸ごと取得し、IndexedDBにキャッシュして参照する。
 * 一度取得すればオフラインでも参照可能。
 *
 * 形式: { "version": "...", "items": [{ "code": "...", "productName": "...", "capacity": 18, "unit": "L", "materialId": "c4-p2-n" }] }
 */
interface MasterFile {
  version?: string;
  items?: Array<Record<string, unknown>>;
}

const META_KEY = 'masterFile';
const REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;

export interface MasterFileMeta {
  url: string;
  version?: string;
  count: number;
  fetchedAt: number;
}

export class StaticMasterFileProvider implements LookupProvider {
  readonly remote = false; // 参照はローカルキャッシュ。取得は refresh() で行う
  constructor(
    readonly url: string,
    readonly name = 'バーコードマスタ',
  ) {}

  async meta(): Promise<MasterFileMeta | undefined> {
    return (await db.meta.get(META_KEY))?.value as MasterFileMeta | undefined;
  }

  async lookup(code: string): Promise<LookupResult | null> {
    const meta = await this.meta();
    if (!meta || meta.url !== this.url) {
      // 未取得なら初回取得を待つ（オフライン等で失敗しても続行）
      await this.refresh().catch(() => {});
    } else {
      // 取得済みで古ければバックグラウンドで更新
      void this.refreshIfStale().catch(() => {});
    }
    const e = await db.remoteMaster.get(code);
    if (!e) return null;
    return {
      code,
      productName: e.productName,
      capacity: e.capacity,
      capacityUnit: isQuantityUnit(e.capacityUnit) ? e.capacityUnit : undefined,
      materialId: e.materialId,
      density: e.density,
      source: 'master-file',
      providerName: this.name,
    };
  }

  async refreshIfStale(): Promise<void> {
    const m = await this.meta();
    if (!m || m.url !== this.url || Date.now() - m.fetchedAt > REFRESH_INTERVAL_MS) {
      await this.refresh();
    }
  }

  /** マスタファイルを取得してキャッシュを置き換える */
  async refresh(): Promise<{ ok: boolean; count?: number; message?: string }> {
    const res = await safeGetJson<MasterFile>(this.url);
    if (!res.ok) return { ok: false, message: res.reason };
    const items = Array.isArray(res.data?.items) ? res.data.items : [];
    const entries: RemoteMasterEntry[] = items
      .filter((v) => typeof v.code === 'string' && typeof v.productName === 'string')
      .map((v) => ({
        code: String(v.code),
        productName: String(v.productName),
        capacity: typeof v.capacity === 'number' ? v.capacity : undefined,
        capacityUnit: typeof v.unit === 'string' ? v.unit : undefined,
        materialId: typeof v.materialId === 'string' ? v.materialId : undefined,
        density: typeof v.density === 'number' ? v.density : undefined,
      }));
    await db.transaction('rw', db.remoteMaster, db.meta, async () => {
      await db.remoteMaster.clear();
      await db.remoteMaster.bulkPut(entries);
      const meta: MasterFileMeta = { url: this.url, version: res.data?.version, count: entries.length, fetchedAt: Date.now() };
      await db.meta.put({ key: META_KEY, value: meta });
    });
    return { ok: true, count: entries.length };
  }
}

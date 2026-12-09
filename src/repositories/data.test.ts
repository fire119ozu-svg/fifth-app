import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../db/database';
import { HAZARDOUS_MATERIALS } from '../data/hazardousMaterials';
import { exportBackup, importBackup, parseBackup, clearAllData } from './backupRepository';
import { inventoryRepository } from './inventoryRepository';
import { siteRepository } from './siteRepository';
import { barcodeRepository } from './barcodeRepository';
import { lookupBarcode } from '../services/lookup/lookupService';
import type { LookupProvider } from '../services/lookup/types';
import { LocalMappingProvider } from '../services/lookup/providers/localMappingProvider';

const kerosene = HAZARDOUS_MATERIALS.find((m) => m.id === 'c4-p2-n')!;

beforeEach(async () => {
  await clearAllData();
});

describe('backup', () => {
  it('エクスポート → 置換インポートで復元できる', async () => {
    const site = await siteRepository.create('倉庫A');
    await inventoryRepository.add({ siteId: site.id, materialId: kerosene.id, unitQuantity: 18, unit: 'L', count: 2 }, kerosene);
    const json = JSON.stringify(await exportBackup());
    await clearAllData();
    const { data, skipped } = parseBackup(json);
    expect(skipped).toBe(0);
    await importBackup(data, 'replace');
    expect(await db.sites.count()).toBe(1);
    const items = await inventoryRepository.listBySite(site.id);
    expect(items[0].unitQuantity).toBe(18);
  });

  it('不正なファイルを拒否・不正行を除外', () => {
    expect(() => parseBackup('not json')).toThrow();
    expect(() => parseBackup('{"app":"other"}')).toThrow();
    const r = parseBackup(JSON.stringify({ app: 'hazmat-calc', schemaVersion: 1, sites: [{ id: 'a', name: 'x', createdAt: 1 }, { bad: 1 }] }));
    expect(r.data.sites).toHaveLength(1);
    expect(r.skipped).toBe(1);
  });

  it('既定の現場は同時呼び出しでも1件だけ作成', async () => {
    await Promise.all([siteRepository.ensureDefault(), siteRepository.ensureDefault()]);
    expect(await db.sites.count()).toBe(1);
  });
});

describe('lookupBarcode', () => {
  it('ローカル登録を最優先し、外部は呼ばない', async () => {
    await barcodeRepository.save({ code: '4901234567894', materialId: kerosene.id, productName: '灯油', capacity: 18, capacityUnit: 'L', source: 'user' });
    const remote: LookupProvider = { name: 'remote', remote: true, lookup: vi.fn() };
    const r = await lookupBarcode('4901234567894', [new LocalMappingProvider(), remote]);
    expect(r.status).toBe('found');
    expect(remote.lookup).not.toHaveBeenCalled();
  });

  it('外部取得結果をキャッシュし、2回目は外部を呼ばない', async () => {
    const lookup = vi.fn(async (code: string) => ({ code, productName: 'X', source: 'endpoint' as const, providerName: 'remote' }));
    const remote: LookupProvider = { name: 'remote', remote: true, lookup };
    expect((await lookupBarcode('4901234567894', [remote])).status).toBe('found');
    const second = await lookupBarcode('4901234567894', [remote]);
    expect(second.status === 'found' && second.result.source).toBe('cache');
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it('数字以外のコード（QRの任意文字列等）は外部へ送らない', async () => {
    const remote: LookupProvider = { name: 'remote', remote: true, lookup: vi.fn() };
    const r = await lookupBarcode('https://example.com/secret', [remote]);
    expect(r.status).toBe('not-found');
    expect(remote.lookup).not.toHaveBeenCalled();
  });

  it('通信エラーでもクラッシュしない', async () => {
    const remote: LookupProvider = { name: 'remote', remote: true, lookup: async () => { throw new Error('net'); } };
    const r = await lookupBarcode('4901234567894', [remote]);
    expect(r).toEqual({ status: 'not-found', offlineSkipped: false, networkError: true });
  });
});

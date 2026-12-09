import { db, newId } from '../db/database';
import type { Site } from '../domain/types';

let ensuring: Promise<Site> | null = null;
const SELECTED_KEY = 'hazmat-calc:selectedSite';

export const siteRepository = {
  async list(): Promise<Site[]> {
    return db.sites.orderBy('createdAt').toArray();
  },

  async create(name: string): Promise<Site> {
    const site: Site = { id: newId(), name: name.trim() || '名称未設定', createdAt: Date.now() };
    await db.sites.add(site);
    return site;
  },

  async rename(id: string, name: string): Promise<void> {
    await db.sites.update(id, { name: name.trim() || '名称未設定' });
  },

  /** 現場と、その保管リストを削除 */
  async remove(id: string): Promise<void> {
    await db.transaction('rw', db.sites, db.items, async () => {
      await db.items.where('siteId').equals(id).delete();
      await db.sites.delete(id);
    });
  },

  /** 現場が1つもなければ既定の現場を作る */
  ensureDefault(): Promise<Site> {
    // 同時呼び出し（StrictMode の二重実行等）で重複作成しない
    ensuring ??= db
      .transaction('rw', db.sites, async () => {
        const first = await db.sites.orderBy('createdAt').first();
        return first ?? this.create('現場1');
      })
      .finally(() => {
        ensuring = null;
      });
    return ensuring;
  },

  getSelectedId(): string | null {
    try {
      return localStorage.getItem(SELECTED_KEY);
    } catch {
      return null;
    }
  },

  setSelectedId(id: string): void {
    try {
      localStorage.setItem(SELECTED_KEY, id);
    } catch {
      /* プライベートモード等で失敗しても動作継続 */
    }
  },
};

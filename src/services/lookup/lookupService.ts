import { db } from '../../db/database';
import { isNumericCode } from '../../domain/barcode';
import { isOnline } from '../net/safeGet';
import { lookupProviders } from './config';
import type { LookupProvider, LookupResult } from './types';

const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const NEGATIVE_TTL_MS = 24 * 60 * 60 * 1000;

export type LookupOutcome =
  | { status: 'found'; result: LookupResult }
  | { status: 'not-found'; offlineSkipped: boolean; networkError: boolean };

/**
 * バーコード検索。
 * 1) ローカル登録 → 2) キャッシュ済みマスタ → 3) 外部取得キャッシュ → 4) 外部エンドポイント（オンライン時のみ）
 * 外部取得の結果はIndexedDBにキャッシュし、オフラインでも再利用する。
 */
export async function lookupBarcode(code: string, providers: LookupProvider[] = lookupProviders): Promise<LookupOutcome> {
  for (const p of providers.filter((p) => !p.remote)) {
    try {
      const r = await p.lookup(code);
      if (r) return { status: 'found', result: r };
    } catch {
      /* ローカル参照の失敗は次へ */
    }
  }

  const remotes = providers.filter((p) => p.remote);
  if (remotes.length === 0) return { status: 'not-found', offlineSkipped: false, networkError: false };

  const cached = await db.lookupCache.get(code).catch(() => undefined);
  const online = isOnline();
  if (cached) {
    const age = Date.now() - cached.fetchedAt;
    if (cached.result && (age < CACHE_TTL_MS || !online)) {
      return { status: 'found', result: { ...cached.result, source: 'cache' } };
    }
    if (!cached.result && age < NEGATIVE_TTL_MS) {
      return { status: 'not-found', offlineSkipped: false, networkError: false };
    }
  }

  if (!online) return { status: 'not-found', offlineSkipped: true, networkError: false };
  // 外部へ送るのは数字のバーコード番号のみ（QR等の任意文字列は送らない）
  if (!isNumericCode(code)) return { status: 'not-found', offlineSkipped: false, networkError: false };

  let networkError = false;
  for (const p of remotes) {
    try {
      const r = await p.lookup(code);
      await db.lookupCache.put({ code, result: r, provider: p.name, fetchedAt: Date.now() }).catch(() => {});
      if (r) return { status: 'found', result: r };
    } catch {
      networkError = true;
    }
  }
  // 通信失敗時、古いキャッシュがあればそれを使う
  if (networkError && cached?.result) return { status: 'found', result: { ...cached.result, source: 'cache' } };
  return { status: 'not-found', offlineSkipped: false, networkError };
}

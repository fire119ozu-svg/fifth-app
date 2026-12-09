/**
 * 通信境界：アプリから外部への通信はすべてこの関数を経由させる。
 *
 * - GETのみ（ボディ送信不可）
 * - Cookie/認証情報を送らない（credentials: 'omit'）
 * - Referer を送らない
 * - https または同一オリジンのみ許可
 * - タイムアウト付き。失敗時は例外ではなく結果オブジェクトで返す（クラッシュ防止）
 *
 * 端末内データ（保管リスト・現場名・カスタム品目等）をここに渡してはならない。
 * URLに含めてよいのはバーコード番号のみ。
 */
export type SafeGetResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: 'offline' | 'timeout' | 'http' | 'network' | 'parse' | 'blocked'; status?: number };

export function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

function isAllowedUrl(url: URL): boolean {
  if (typeof location !== 'undefined' && url.origin === location.origin) return true;
  return url.protocol === 'https:';
}

export async function safeGetJson<T = unknown>(rawUrl: string, timeoutMs = 8000): Promise<SafeGetResult<T>> {
  if (!isOnline()) return { ok: false, reason: 'offline' };
  let url: URL;
  try {
    url = new URL(rawUrl, typeof location !== 'undefined' ? location.href : undefined);
  } catch {
    return { ok: false, reason: 'blocked' };
  }
  if (!isAllowedUrl(url)) return { ok: false, reason: 'blocked' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-cache',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, reason: 'http', status: res.status };
    try {
      return { ok: true, data: (await res.json()) as T };
    } catch {
      return { ok: false, reason: 'parse' };
    }
  } catch (e) {
    return { ok: false, reason: (e as Error)?.name === 'AbortError' ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}

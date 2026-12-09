import { HttpEndpointProvider } from './providers/httpEndpointProvider';
import { LocalMappingProvider } from './providers/localMappingProvider';
import { StaticMasterFileProvider } from './providers/staticMasterFileProvider';
import type { LookupProvider } from './types';

/**
 * データ取得元の登録。上から順に検索され、最初に見つかった結果を採用する。
 * 取得元の追加・差し替えはここだけを編集すればよい。
 */
const env = import.meta.env;

export const masterFileProvider = new StaticMasterFileProvider(
  (env.VITE_BARCODE_MASTER_URL as string | undefined) || `${import.meta.env.BASE_URL}barcode-master.json`,
);

export const lookupProviders: LookupProvider[] = [
  new LocalMappingProvider(),
  masterFileProvider,
  ...(env.VITE_BARCODE_LOOKUP_URL ? [new HttpEndpointProvider(env.VITE_BARCODE_LOOKUP_URL as string)] : []),
];

export const hasRemoteEndpoint = lookupProviders.some((p) => p.remote);

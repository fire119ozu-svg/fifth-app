import type { QuantityUnit } from '../../domain/types';

/** バーコード検索の結果（品名・容量の候補） */
export interface LookupResult {
  code: string;
  productName: string;
  capacity?: number;
  capacityUnit?: QuantityUnit;
  /** 品目マスタIDが判明している場合 */
  materialId?: string;
  density?: number;
  /** どこから得た情報か */
  source: 'local' | 'master-file' | 'endpoint' | 'cache';
  providerName: string;
}

/**
 * 外部データ取得元のインターフェース。
 * 新しい取得元（社内API・別のマスタファイル等）はこれを実装して config.ts に登録する。
 * lookup に渡されるのはバーコード番号のみ。
 */
export interface LookupProvider {
  readonly name: string;
  /** 外部通信を伴うか（オフライン時はスキップされる） */
  readonly remote: boolean;
  lookup(code: string): Promise<LookupResult | null>;
}

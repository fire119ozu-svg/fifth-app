/** 危険物の類（消防法 別表第一） */
export type HazardClassId = 1 | 2 | 3 | 4 | 5 | 6;

/** 指定数量の基準単位 */
export type BaseUnit = 'L' | 'kg';

/** 入力可能な単位 */
export type QuantityUnit = 'mL' | 'L' | 'kL' | 'g' | 'kg' | 't';

/** 危険物の品目（マスタ・カスタム共通） */
export interface HazardMaterial {
  id: string;
  classId: HazardClassId;
  /** 品名・性質区分（例：第1石油類（非水溶性）） */
  name: string;
  /** 指定数量 */
  designatedQuantity: number;
  /** 指定数量の単位 */
  unit: BaseUnit;
  /** 代表的な物品例 */
  examples?: string[];
  /** 補足 */
  note?: string;
  /** ユーザー追加のカスタム品目か */
  custom?: boolean;
}

/** 現場（保管場所） */
export interface Site {
  id: string;
  name: string;
  createdAt: number;
}

/** 保管リストの1行 */
export interface InventoryItem {
  id: string;
  siteId: string;
  materialId: string;
  /** マスタから消えた場合のフォールバック用スナップショット */
  materialSnapshot: Pick<HazardMaterial, 'classId' | 'name' | 'designatedQuantity' | 'unit'>;
  /** 製品名（任意） */
  productName?: string;
  /** 1容器あたりの量 */
  unitQuantity: number;
  unit: QuantityUnit;
  /** 容器数 */
  count: number;
  /** 比重（kg/L）。質量⇔体積の換算が必要な場合のみ */
  density?: number;
  barcode?: string;
  createdAt: number;
  updatedAt: number;
}

/** バーコード ⇔ 品目のローカル紐付け */
export interface BarcodeMapping {
  code: string;
  materialId: string;
  productName: string;
  capacity?: number;
  capacityUnit?: QuantityUnit;
  density?: number;
  /** 登録元 */
  source: 'user' | 'import';
  updatedAt: number;
}

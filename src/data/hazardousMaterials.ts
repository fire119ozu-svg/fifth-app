import type { HazardClassId, HazardMaterial } from '../domain/types';

/**
 * 初期マスタ：消防法 別表第一 / 危険物の規制に関する政令 別表第三 に基づく品名・指定数量。
 *
 * - 第1類・第2類・第3類・第5類の一部は、品名ではなく試験による「種別（第一種〜第三種）」で
 *   指定数量が決まります。実際の物品がどの種別に該当するかはSDS等で必ず確認してください。
 * - 品目の追加・差し替えはこのファイルを編集するか、アプリ内の「カスタム品目」から行えます。
 * - id は保管データから参照されるため、既存 id は変更しないでください。
 */

export interface HazardClassInfo {
  id: HazardClassId;
  label: string;
  property: string;
}

export const HAZARD_CLASSES: HazardClassInfo[] = [
  { id: 1, label: '第1類', property: '酸化性固体' },
  { id: 2, label: '第2類', property: '可燃性固体' },
  { id: 3, label: '第3類', property: '自然発火性物質及び禁水性物質' },
  { id: 4, label: '第4類', property: '引火性液体' },
  { id: 5, label: '第5類', property: '自己反応性物質' },
  { id: 6, label: '第6類', property: '酸化性液体' },
];

export const HAZARDOUS_MATERIALS: HazardMaterial[] = [
  // ── 第1類 酸化性固体 ──
  {
    id: 'c1-type1', classId: 1, name: '第一種酸化性固体', designatedQuantity: 50, unit: 'kg',
    examples: ['塩素酸カリウム', '過塩素酸カリウム', '過酸化ナトリウム', '亜塩素酸ナトリウム'],
    note: '塩素酸塩類・過塩素酸塩類・無機過酸化物・亜塩素酸塩類等で第一種に該当するもの',
  },
  {
    id: 'c1-type2', classId: 1, name: '第二種酸化性固体', designatedQuantity: 300, unit: 'kg',
    examples: ['硝酸カリウム', '臭素酸カリウム'],
    note: '硝酸塩類・臭素酸塩類等で第二種に該当するもの',
  },
  {
    id: 'c1-type3', classId: 1, name: '第三種酸化性固体', designatedQuantity: 1000, unit: 'kg',
    examples: ['硝酸アンモニウム（第三種該当品）', '過マンガン酸塩類（第三種該当品）'],
  },

  // ── 第2類 可燃性固体 ──
  { id: 'c2-phosphorus-sulfide', classId: 2, name: '硫化りん', designatedQuantity: 100, unit: 'kg', examples: ['三硫化四りん', '五硫化二りん'] },
  { id: 'c2-red-phosphorus', classId: 2, name: '赤りん', designatedQuantity: 100, unit: 'kg' },
  { id: 'c2-sulfur', classId: 2, name: '硫黄', designatedQuantity: 100, unit: 'kg' },
  { id: 'c2-type1', classId: 2, name: '第一種可燃性固体', designatedQuantity: 100, unit: 'kg', examples: ['金属粉・マグネシウム等で第一種に該当するもの'] },
  { id: 'c2-iron-powder', classId: 2, name: '鉄粉', designatedQuantity: 500, unit: 'kg' },
  { id: 'c2-type2', classId: 2, name: '第二種可燃性固体', designatedQuantity: 500, unit: 'kg', examples: ['アルミニウム粉', '亜鉛粉', 'マグネシウム（第二種該当品）'] },
  { id: 'c2-flammable-solid', classId: 2, name: '引火性固体', designatedQuantity: 1000, unit: 'kg', examples: ['固形アルコール', 'ゴムのり', 'ラッカーパテ'] },

  // ── 第3類 自然発火性物質及び禁水性物質 ──
  { id: 'c3-potassium', classId: 3, name: 'カリウム', designatedQuantity: 10, unit: 'kg' },
  { id: 'c3-sodium', classId: 3, name: 'ナトリウム', designatedQuantity: 10, unit: 'kg' },
  { id: 'c3-alkylaluminum', classId: 3, name: 'アルキルアルミニウム', designatedQuantity: 10, unit: 'kg' },
  { id: 'c3-alkyllithium', classId: 3, name: 'アルキルリチウム', designatedQuantity: 10, unit: 'kg' },
  { id: 'c3-yellow-phosphorus', classId: 3, name: '黄りん', designatedQuantity: 20, unit: 'kg' },
  { id: 'c3-type1', classId: 3, name: '第一種自然発火性物質及び禁水性物質', designatedQuantity: 10, unit: 'kg', examples: ['リチウム（第一種該当品）'] },
  { id: 'c3-type2', classId: 3, name: '第二種自然発火性物質及び禁水性物質', designatedQuantity: 50, unit: 'kg', examples: ['カルシウム', '水素化ナトリウム（第二種該当品）'] },
  { id: 'c3-type3', classId: 3, name: '第三種自然発火性物質及び禁水性物質', designatedQuantity: 300, unit: 'kg', examples: ['炭化カルシウム', 'りん化カルシウム', '炭化アルミニウム'] },

  // ── 第4類 引火性液体 ──
  { id: 'c4-special', classId: 4, name: '特殊引火物', designatedQuantity: 50, unit: 'L', examples: ['ジエチルエーテル', '二硫化炭素', 'アセトアルデヒド', '酸化プロピレン'] },
  { id: 'c4-p1-n', classId: 4, name: '第1石油類（非水溶性）', designatedQuantity: 200, unit: 'L', examples: ['ガソリン', 'ベンゼン', 'トルエン', '酢酸エチル', 'ヘキサン'] },
  { id: 'c4-p1-w', classId: 4, name: '第1石油類（水溶性）', designatedQuantity: 400, unit: 'L', examples: ['アセトン', 'ピリジン', 'アセトニトリル'] },
  { id: 'c4-alcohol', classId: 4, name: 'アルコール類', designatedQuantity: 400, unit: 'L', examples: ['メタノール', 'エタノール', 'イソプロピルアルコール'] },
  { id: 'c4-p2-n', classId: 4, name: '第2石油類（非水溶性）', designatedQuantity: 1000, unit: 'L', examples: ['灯油', '軽油', 'キシレン', 'クロロベンゼン'] },
  { id: 'c4-p2-w', classId: 4, name: '第2石油類（水溶性）', designatedQuantity: 2000, unit: 'L', examples: ['酢酸', 'プロピオン酸', 'アクリル酸'] },
  { id: 'c4-p3-n', classId: 4, name: '第3石油類（非水溶性）', designatedQuantity: 2000, unit: 'L', examples: ['重油', 'クレオソート油', 'アニリン'] },
  { id: 'c4-p3-w', classId: 4, name: '第3石油類（水溶性）', designatedQuantity: 4000, unit: 'L', examples: ['グリセリン', 'エチレングリコール'] },
  { id: 'c4-p4', classId: 4, name: '第4石油類', designatedQuantity: 6000, unit: 'L', examples: ['ギヤー油', 'シリンダー油', 'タービン油'] },
  { id: 'c4-animal-veg-oil', classId: 4, name: '動植物油類', designatedQuantity: 10000, unit: 'L', examples: ['アマニ油', 'ナタネ油', 'ヤシ油'] },

  // ── 第5類 自己反応性物質 ──
  {
    id: 'c5-type1', classId: 5, name: '第一種自己反応性物質', designatedQuantity: 10, unit: 'kg',
    examples: ['過酸化ベンゾイル（第一種該当品）', 'ニトログリセリン'],
  },
  {
    id: 'c5-type2', classId: 5, name: '第二種自己反応性物質', designatedQuantity: 100, unit: 'kg',
    examples: ['ピクリン酸（第二種該当品）', 'アゾビスイソブチロニトリル（第二種該当品）'],
  },

  // ── 第6類 酸化性液体 ──
  { id: 'c6-perchloric-acid', classId: 6, name: '過塩素酸', designatedQuantity: 300, unit: 'kg' },
  { id: 'c6-hydrogen-peroxide', classId: 6, name: '過酸化水素', designatedQuantity: 300, unit: 'kg', note: '濃度36重量%以上のもの' },
  { id: 'c6-nitric-acid', classId: 6, name: '硝酸', designatedQuantity: 300, unit: 'kg', note: '比重1.49以上のもの' },
  { id: 'c6-halogen', classId: 6, name: 'ハロゲン間化合物', designatedQuantity: 300, unit: 'kg', examples: ['三ふっ化臭素', '五ふっ化よう素'] },
];

export function classLabel(id: HazardClassId): string {
  return HAZARD_CLASSES.find((c) => c.id === id)?.label ?? `第${id}類`;
}

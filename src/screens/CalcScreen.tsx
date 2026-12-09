import { useState } from 'react';
import { classLabel } from '../data/hazardousMaterials';
import { conversionErrorMessage, formatMultiple, formatQuantity } from '../domain/calc';
import type { InventoryItem } from '../domain/types';
import { useMaterials, useSiteInventory } from '../hooks/useData';
import { inventoryRepository } from '../repositories/inventoryRepository';
import { Disclaimer } from '../components/Disclaimer';
import { ItemEditor } from '../components/ItemEditor';
import { SummaryCard } from '../components/SummaryCard';
import { useFeedback } from '../components/feedback';

export function CalcScreen({ siteId, siteName }: { siteId: string; siteName: string }) {
  const { byId } = useMaterials();
  const inv = useSiteInventory(siteId, byId);
  const { confirm, toast } = useFeedback();
  const [editor, setEditor] = useState<{ editing?: InventoryItem } | null>(null);

  const remove = async (item: InventoryItem, name: string) => {
    if (await confirm({ title: '削除しますか？', message: `「${name}」をリストから削除します。`, confirmLabel: '削除', danger: true })) {
      await inventoryRepository.remove(item.id);
      toast('削除しました');
    }
  };

  const clearSite = async () => {
    if (
      await confirm({
        title: 'この現場のリストを全て削除しますか？',
        message: `「${siteName}」の保管リスト（${inv?.computed.length ?? 0}件）を削除します。元に戻せません。`,
        confirmLabel: '全て削除',
        danger: true,
      })
    ) {
      await inventoryRepository.clearSite(siteId);
      toast('リストをクリアしました');
    }
  };

  if (!inv) return <div className="screen"><p className="muted">読み込み中…</p></div>;

  return (
    <div className="screen">
      <SummaryCard total={inv.total} count={inv.computed.length} errors={inv.errors} />

      <section aria-label="保管リスト">
        <h2 className="section-title">保管リスト</h2>
        {inv.computed.length === 0 ? (
          <div className="empty-state">
            <p>まだ品目がありません。</p>
            <p className="muted">下の「＋ 品目を追加」または「スキャン」タブから登録できます。</p>
          </div>
        ) : (
          <ul className="item-list">
            {inv.computed.map(({ item, material, missingMaterial, totalQuantity, result }) => {
              const name = item.productName || material.name;
              return (
                <li key={item.id} className="item">
                  <button type="button" className="item__main" onClick={() => setEditor({ editing: item })} aria-label={`${name} を編集`}>
                    <div className="item__top">
                      <span className="tag">{classLabel(material.classId)}</span>
                      <span className="item__material">{material.name}</span>
                    </div>
                    {item.productName && <div className="item__product">{item.productName}</div>}
                    <div className="item__detail">
                      {formatQuantity(item.unitQuantity)}
                      {item.unit} × {item.count} = {formatQuantity(totalQuantity)}
                      {item.unit}
                      <span className="muted">
                        {' '}／ 指定数量 {formatQuantity(material.designatedQuantity)}
                        {material.unit}
                      </span>
                    </div>
                    {missingMaterial && <div className="item__warn">⚠ 品目がマスタにありません（登録時の値で計算）</div>}
                    {!result.ok && <div className="item__warn">⚠ {conversionErrorMessage[result.reason]}</div>}
                  </button>
                  <div className="item__side">
                    <span className="item__multiple">{result.ok ? formatMultiple(result.multiple) : '—'}<small>倍</small></span>
                    <button type="button" className="icon-btn icon-btn--danger" onClick={() => remove(item, name)} aria-label={`${name} を削除`}>
                      🗑
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {inv.computed.length > 0 && (
          <button type="button" className="btn btn--text-danger" onClick={clearSite}>
            この現場のリストを全てクリア
          </button>
        )}
      </section>

      <Disclaimer compact />

      <div className="fab-area">
        <button type="button" className="btn btn--primary btn--lg btn--block fab" onClick={() => setEditor({})}>
          ＋ 品目を追加
        </button>
      </div>

      {editor && <ItemEditor siteId={siteId} editing={editor.editing} onClose={() => setEditor(null)} />}
    </div>
  );
}

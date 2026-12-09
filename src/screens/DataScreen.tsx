import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { db } from '../db/database';
import type { Site } from '../domain/types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { clearAllData, exportBackup, importBackup, parseBackup } from '../repositories/backupRepository';
import { siteRepository } from '../repositories/siteRepository';
import { hasRemoteEndpoint, masterFileProvider } from '../services/lookup/config';
import { Disclaimer } from '../components/Disclaimer';
import { useFeedback } from '../components/feedback';

interface Props {
  sites: Site[];
  selectedSiteId: string;
  onSelectSite: (id: string) => void;
}

export function DataScreen({ sites, selectedSiteId, onSelectSite }: Props) {
  const { confirm, toast } = useFeedback();
  const online = useOnlineStatus();
  const fileRef = useRef<HTMLInputElement>(null);
  const [newSite, setNewSite] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const masterMeta = useLiveQuery(() => masterFileProvider.meta(), []);
  const counts = useLiveQuery(async () => ({
    items: await db.items.count(),
    barcodes: await db.barcodes.count(),
    custom: await db.customMaterials.count(),
    cache: await db.lookupCache.count(),
  }), []);

  const addSite = async () => {
    const s = await siteRepository.create(newSite || `現場${sites.length + 1}`);
    setNewSite('');
    onSelectSite(s.id);
    toast(`「${s.name}」を追加しました`, 'success');
  };

  const renameSite = async (s: Site) => {
    const name = window.prompt('現場名を入力', s.name);
    if (name !== null) await siteRepository.rename(s.id, name);
  };

  const removeSite = async (s: Site) => {
    if (sites.length <= 1) {
      toast('最後の現場は削除できません', 'error');
      return;
    }
    const n = await db.items.where('siteId').equals(s.id).count();
    if (await confirm({ title: `現場「${s.name}」を削除しますか？`, message: `保管リスト${n}件も削除されます。元に戻せません。`, confirmLabel: '削除', danger: true })) {
      await siteRepository.remove(s.id);
      if (s.id === selectedSiteId) onSelectSite(sites.find((x) => x.id !== s.id)!.id);
      toast('削除しました');
    }
  };

  const doExport = async () => {
    try {
      const data = await exportBackup();
      const json = JSON.stringify(data, null, 2);
      const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
      const filename = `hazmat-backup-${stamp}.json`;
      const file = new File([json], filename, { type: 'application/json' });
      // iOS: 共有シートで「ファイルに保存」やAirDropが選べる（端末内の操作で、アプリが外部送信するものではない）
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: filename });
          return;
        } catch (e) {
          if ((e as Error).name === 'AbortError') return;
        }
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      toast(`エクスポートに失敗しました：${(e as Error).message}`, 'error');
    }
  };

  const doImport = async (file: File) => {
    try {
      const { data, skipped } = parseBackup(await file.text());
      const summary = `現場${data.sites.length}・保管${data.items.length}・カスタム品目${data.customMaterials.length}・バーコード${data.barcodes.length}件${skipped ? `（不正な${skipped}件は除外）` : ''}`;
      const replace = await confirm({
        title: '現在のデータを置き換えますか？',
        message: `${summary}\n\n「置き換え」：現在の端末データを削除して読み込みます。\nキャンセルすると「追加（統合）」の確認に進みます。`,
        confirmLabel: '置き換え',
        danger: true,
      });
      if (replace) {
        await importBackup(data, 'replace');
      } else {
        const merge = await confirm({ title: '現在のデータに追加（統合）しますか？', message: '同じIDのデータは上書きされます。', confirmLabel: '追加' });
        if (!merge) return;
        await importBackup(data, 'merge');
      }
      const first = await siteRepository.ensureDefault();
      if (!(await db.sites.get(selectedSiteId))) onSelectSite(first.id);
      toast('インポートしました', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doClearAll = async () => {
    const ok = await confirm({
      title: '全データを削除しますか？',
      message: '全ての現場・保管リスト・カスタム品目・バーコード登録・キャッシュを削除します。先にエクスポートでバックアップすることをおすすめします。',
      confirmLabel: '全データ削除',
      danger: true,
    });
    if (!ok) return;
    const ok2 = await confirm({ title: '本当に削除しますか？', message: 'この操作は元に戻せません。', confirmLabel: '削除する', danger: true });
    if (!ok2) return;
    await clearAllData();
    const s = await siteRepository.ensureDefault();
    onSelectSite(s.id);
    toast('全データを削除しました');
  };

  const refreshMaster = async () => {
    setRefreshing(true);
    const r = await masterFileProvider.refresh();
    setRefreshing(false);
    toast(r.ok ? `マスタを更新しました（${r.count}件）` : `更新できませんでした（${r.message === 'offline' ? 'オフライン' : '通信エラー'}）`, r.ok ? 'success' : 'error');
  };

  return (
    <div className="screen">
      <section>
        <h2 className="section-title">現場</h2>
        <ul className="simple-list">
          {sites.map((s) => (
            <li key={s.id} className="simple-list__item">
              <button type="button" className={`simple-list__main ${s.id === selectedSiteId ? 'is-current' : ''}`} onClick={() => onSelectSite(s.id)}>
                {s.id === selectedSiteId ? '● ' : '○ '}{s.name}
              </button>
              <button type="button" className="icon-btn" aria-label={`${s.name}の名前を変更`} onClick={() => renameSite(s)}>✎</button>
              <button type="button" className="icon-btn icon-btn--danger" aria-label={`${s.name}を削除`} onClick={() => removeSite(s)}>🗑</button>
            </li>
          ))}
        </ul>
        <div className="field__row">
          <input className="input" value={newSite} onChange={(e) => setNewSite(e.target.value)} placeholder="新しい現場名" aria-label="新しい現場名" />
          <button type="button" className="btn btn--primary" onClick={addSite}>追加</button>
        </div>
      </section>

      <section>
        <h2 className="section-title">バックアップ・端末間移行</h2>
        {counts && <p className="muted small">保管{counts.items}件・カスタム品目{counts.custom}件・バーコード{counts.barcodes}件</p>}
        <div className="stack">
          <button type="button" className="btn btn--ghost btn--lg btn--block" onClick={doExport}>JSONエクスポート</button>
          <button type="button" className="btn btn--ghost btn--lg btn--block" onClick={() => fileRef.current?.click()}>JSONインポート</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
        </div>
      </section>

      <section>
        <h2 className="section-title">外部データ（取得のみ）</h2>
        <p className="small">
          状態：{online ? <span className="ok">オンライン</span> : <span className="warn">オフライン</span>}
        </p>
        <p className="small muted">
          バーコードマスタ：{masterMeta ? `${masterMeta.count}件（${new Date(masterMeta.fetchedAt).toLocaleString('ja-JP')} 取得）` : '未取得'}
          <br />
          外部検索API：{hasRemoteEndpoint ? '設定あり' : '未設定'} ／ 取得キャッシュ：{counts?.cache ?? 0}件
        </p>
        <button type="button" className="btn btn--ghost btn--block" onClick={refreshMaster} disabled={refreshing || !online}>
          {refreshing ? '更新中…' : 'バーコードマスタを更新'}
        </button>
        <p className="small muted">
          🔒 保管数量・現場名・カスタム品目などの端末内データは外部へ送信しません。外部へはマスタの取得（GET）と、検索時のバーコード番号のみを使用します。
        </p>
      </section>

      <section>
        <h2 className="section-title danger-text">危険な操作</h2>
        <button type="button" className="btn btn--danger btn--block" onClick={doClearAll}>全データを削除</button>
      </section>

      <Disclaimer />
      <p className="muted small center">バージョン {__APP_VERSION__}</p>
    </div>
  );
}

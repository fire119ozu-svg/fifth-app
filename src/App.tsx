import { useEffect, useState } from 'react';
import { siteRepository } from './repositories/siteRepository';
import { useSites } from './hooks/useData';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { CalcScreen } from './screens/CalcScreen';
import { ScanScreen } from './screens/ScanScreen';
import { MaterialsScreen } from './screens/MaterialsScreen';
import { DataScreen } from './screens/DataScreen';
import { UpdateBanner } from './components/UpdateBanner';

type Tab = 'calc' | 'scan' | 'materials' | 'data';

const TABS: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'calc', label: '計算', icon: '🧮' },
  { id: 'scan', label: 'スキャン', icon: '▥' },
  { id: 'materials', label: '品目', icon: '📋' },
  { id: 'data', label: '現場・データ', icon: '⚙' },
];

export default function App() {
  const sites = useSites();
  const online = useOnlineStatus();
  const [tab, setTab] = useState<Tab>('calc');
  const [siteId, setSiteId] = useState<string | null>(() => siteRepository.getSelectedId());

  useEffect(() => {
    if (!sites) return;
    if (sites.length === 0) {
      void siteRepository.ensureDefault();
      return;
    }
    if (!siteId || !sites.some((s) => s.id === siteId)) setSiteId(sites[0].id);
  }, [sites, siteId]);

  useEffect(() => {
    if (siteId) siteRepository.setSelectedId(siteId);
  }, [siteId]);

  const site = sites?.find((s) => s.id === siteId);

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header__title">
          <h1>危険物 指定数量計算</h1>
          {!online && <span className="offline-pill" role="status">オフライン</span>}
        </div>
        {sites && site && (
          <label className="site-select">
            <span className="visually-hidden">現場を選択</span>
            <span aria-hidden>📍</span>
            <select value={site.id} onChange={(e) => setSiteId(e.target.value)}>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
        )}
      </header>
      <UpdateBanner />

      <main className="app-main">
        {!site ? (
          <p className="muted screen">読み込み中…</p>
        ) : tab === 'calc' ? (
          <CalcScreen siteId={site.id} siteName={site.name} />
        ) : tab === 'scan' ? (
          <ScanScreen siteId={site.id} siteName={site.name} />
        ) : tab === 'materials' ? (
          <MaterialsScreen />
        ) : (
          <DataScreen sites={sites!} selectedSiteId={site.id} onSelectSite={setSiteId} />
        )}
      </main>

      <nav className="tabbar" aria-label="メインメニュー">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tabbar__btn ${tab === t.id ? 'tabbar__btn--active' : ''}`}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            <span className="tabbar__icon" aria-hidden>{t.icon}</span>
            <span className="tabbar__label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

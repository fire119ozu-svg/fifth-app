import { useCallback, useEffect, useRef, useState } from 'react';
import { classLabel } from '../data/hazardousMaterials';
import { formatQuantity } from '../domain/calc';
import { isValidGtin, normalizeBarcode } from '../domain/barcode';
import { useMaterials } from '../hooks/useData';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { describeCameraError, type CameraErrorInfo } from '../scanner/cameraErrors';
import { startScanner, type ScannerHandle } from '../scanner/scanner';
import { lookupBarcode, type LookupOutcome } from '../services/lookup/lookupService';
import { ItemEditor, type ItemDraft } from '../components/ItemEditor';

type Phase =
  | { kind: 'idle' }
  | { kind: 'searching'; code: string }
  | { kind: 'result'; code: string; outcome: LookupOutcome };

export function ScanScreen({ siteId, siteName }: { siteId: string; siteName: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<ScannerHandle | null>(null);
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [torch, setTorch] = useState(false);
  const [camError, setCamError] = useState<CameraErrorInfo | null>(null);
  const [manual, setManual] = useState('');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [editor, setEditor] = useState<{ draft: ItemDraft; register: boolean } | null>(null);
  const online = useOnlineStatus();
  const { byId } = useMaterials();

  const stopCamera = useCallback(() => {
    handleRef.current?.stop();
    handleRef.current = null;
    setScanning(false);
    setTorch(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);
  // バックグラウンドに回ったらカメラを止める（iOSのバッテリー・権限挙動対策）
  useEffect(() => {
    const onVis = () => document.hidden && stopCamera();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [stopCamera]);

  const search = useCallback(async (raw: string) => {
    const code = normalizeBarcode(raw);
    if (!code) return;
    setPhase({ kind: 'searching', code });
    try {
      const outcome = await lookupBarcode(code);
      setPhase({ kind: 'result', code, outcome });
    } catch {
      setPhase({ kind: 'result', code, outcome: { status: 'not-found', offlineSkipped: false, networkError: true } });
    }
  }, []);

  const startCamera = async () => {
    if (!videoRef.current) return;
    setCamError(null);
    setStarting(true);
    try {
      handleRef.current = await startScanner(videoRef.current, (code) => {
        if ('vibrate' in navigator) navigator.vibrate?.(60);
        stopCamera();
        void search(code);
      });
      setScanning(true);
    } catch (e) {
      setCamError(describeCameraError(e));
      stopCamera();
    } finally {
      setStarting(false);
    }
  };

  // 結果が出たら見える位置へスクロール
  useEffect(() => {
    if (phase.kind !== 'idle') resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [phase]);

  const openEditor = (draft: ItemDraft, register: boolean) => setEditor({ draft, register });

  const manualCode = normalizeBarcode(manual);
  const manualLooksGtin = /^\d+$/.test(manualCode) && manualCode.length >= 8;

  return (
    <div className="screen">
      <p className="muted small">追加先の現場：<strong>{siteName}</strong></p>

      <div className={`camera ${scanning ? 'camera--on' : ''}`}>
        <video ref={videoRef} className="camera__video" playsInline muted />
        {scanning && <div className="camera__guide" aria-hidden />}
        {!scanning && (
          <div className="camera__placeholder">
            <span className="camera__icon" aria-hidden>📷</span>
            <p>バーコード（JAN/EAN/QR等）を枠内に合わせてください</p>
          </div>
        )}
      </div>

      <div className="row-actions">
        {scanning ? (
          <>
            <button type="button" className="btn btn--ghost btn--lg grow" onClick={stopCamera}>停止</button>
            {handleRef.current?.setTorch && (
              <button
                type="button"
                className="btn btn--ghost btn--lg"
                onClick={async () => {
                  await handleRef.current?.setTorch?.(!torch).catch(() => {});
                  setTorch(!torch);
                }}
              >
                {torch ? 'ライトOFF' : 'ライト'}
              </button>
            )}
          </>
        ) : (
          <button type="button" className="btn btn--primary btn--lg btn--block" onClick={startCamera} disabled={starting}>
            {starting ? '起動中…' : 'カメラを起動'}
          </button>
        )}
      </div>

      {camError && (
        <div className="alert alert--error" role="alert">
          <strong>{camError.title}</strong>
          <ol>
            {camError.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      )}

      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          stopCamera();
          void search(manual);
        }}
      >
        <label htmlFor="manual" className="field__label">バーコード番号を手入力・検索</label>
        <div className="field__row">
          <input
            id="manual"
            className="input"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="search"
            placeholder="例：4901234567894"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
          />
          <button type="submit" className="btn btn--primary" disabled={!manualCode}>検索</button>
        </div>
        {manualLooksGtin && !isValidGtin(manualCode) && <p className="field__hint">⚠ チェックディジットが一致しません（入力ミスの可能性）</p>}
        {!online && <p className="field__hint">オフライン：端末に登録済み・キャッシュ済みのデータのみ検索します</p>}
      </form>

      <div ref={resultRef} />
      {phase.kind === 'searching' && <div className="card"><p>「{phase.code}」を検索中…</p></div>}

      {phase.kind === 'result' && (
        <div className="card result" aria-live="polite">
          <p className="barcode-chip"><span aria-hidden>▥</span> {phase.code}</p>
          {phase.outcome.status === 'found' ? (
            (() => {
              const r = phase.outcome.result;
              const m = r.materialId ? byId.get(r.materialId) : undefined;
              return (
                <>
                  <p className="result__source">取得元：{r.providerName}{r.source === 'cache' && '（キャッシュ）'}</p>
                  <h3 className="result__name">{r.productName}</h3>
                  {r.capacity && <p>容量：{formatQuantity(r.capacity)} {r.capacityUnit ?? ''}</p>}
                  {m ? (
                    <p>
                      品名：<span className="tag">{classLabel(m.classId)}</span> {m.name}（指定数量 {formatQuantity(m.designatedQuantity)}{m.unit}）
                    </p>
                  ) : (
                    <p className="field__hint">危険物の品名が未設定です。追加時に選択してください。</p>
                  )}
                  <div className="stack">
                    <button
                      type="button"
                      className="btn btn--primary btn--lg btn--block"
                      onClick={() =>
                        openEditor(
                          {
                            barcode: phase.code,
                            materialId: m?.id,
                            productName: r.productName,
                            unitQuantity: r.capacity,
                            unit: r.capacityUnit,
                            density: r.density,
                          },
                          r.source !== 'local',
                        )
                      }
                    >
                      リストに追加
                    </button>
                  </div>
                </>
              );
            })()
          ) : (
            <>
              <h3 className="result__name">未登録のバーコードです</h3>
              {phase.outcome.offlineSkipped && <p className="field__hint">オフラインのため外部検索はスキップしました。</p>}
              {phase.outcome.networkError && <p className="field__hint">外部データの取得に失敗しました（通信エラー）。</p>}
              <p className="muted">品目・指定数量と紐付けて端末に登録すると、次回から読み取るだけで追加できます。</p>
              <button
                type="button"
                className="btn btn--primary btn--lg btn--block"
                onClick={() => openEditor({ barcode: phase.code }, true)}
              >
                新規品目として登録・追加
              </button>
            </>
          )}
          <button type="button" className="btn btn--ghost btn--block" onClick={() => { setPhase({ kind: 'idle' }); void startCamera(); }}>
            続けてスキャン
          </button>
        </div>
      )}

      {editor && (
        <ItemEditor
          siteId={siteId}
          draft={editor.draft}
          registerBarcode={editor.register}
          title="スキャンした品目を追加"
          onClose={() => setEditor(null)}
          onSaved={() => setPhase({ kind: 'idle' })}
        />
      )}
    </div>
  );
}

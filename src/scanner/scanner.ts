/**
 * カメラによるリアルタイムバーコードスキャン。
 * - ネイティブの BarcodeDetector が使えればそれを使う（Android Chrome 等）
 * - 使えない場合（iOS Safari 等）は @zxing/browser を遅延読み込みして使う
 * 画像は端末内でのみ処理され、外部へ送信されない。
 */

export interface ScannerHandle {
  stop(): void;
  engine: 'native' | 'zxing';
  /** ライト（トーチ）切替。非対応端末では undefined */
  setTorch?: (on: boolean) => Promise<void>;
}

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
}
interface BarcodeDetectorCtor {
  new (opts?: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
}

const WANTED_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code', 'data_matrix'];

async function createNativeDetector(): Promise<BarcodeDetectorLike | null> {
  const Ctor = (globalThis as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  if (!Ctor) return null;
  try {
    const supported = await Ctor.getSupportedFormats();
    const formats = WANTED_FORMATS.filter((f) => supported.includes(f));
    if (!formats.includes('ean_13')) return null;
    return new Ctor({ formats });
  } catch {
    return null;
  }
}

export function isCameraApiAvailable(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export async function startScanner(video: HTMLVideoElement, onDetect: (code: string) => void): Promise<ScannerHandle> {
  if (!isCameraApiAvailable()) {
    const err = new Error('getUserMedia unavailable');
    err.name = 'NotSupportedError';
    throw err;
  }

  // iOS Safari: インライン再生必須
  video.setAttribute('playsinline', 'true');
  video.setAttribute('muted', 'true');
  video.muted = true;

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });

  const track = stream.getVideoTracks()[0];
  const caps = (track?.getCapabilities?.() ?? {}) as { torch?: boolean };
  const setTorch = caps.torch
    ? (on: boolean) => track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] })
    : undefined;

  const stopStream = () => stream.getTracks().forEach((t) => t.stop());

  const native = await createNativeDetector();
  if (native) {
    video.srcObject = stream;
    await video.play().catch(() => {});
    let stopped = false;
    const loop = async () => {
      if (stopped) return;
      try {
        if (video.readyState >= 2) {
          const codes = await native.detect(video);
          if (codes[0]?.rawValue && !stopped) onDetect(codes[0].rawValue);
        }
      } catch {
        /* フレーム単位の失敗は無視 */
      }
      if (!stopped) setTimeout(loop, 150);
    };
    void loop();
    return {
      engine: 'native',
      setTorch,
      stop: () => {
        stopped = true;
        stopStream();
        video.srcObject = null;
      },
    };
  }

  try {
    const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([
      import('@zxing/browser'),
      import('@zxing/library'),
    ]);
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.QR_CODE, BarcodeFormat.DATA_MATRIX,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120, delayBetweenScanSuccess: 600 });
    const controls = await reader.decodeFromStream(stream, video, (result) => {
      if (result) onDetect(result.getText());
    });
    return {
      engine: 'zxing',
      setTorch,
      stop: () => {
        controls.stop();
        stopStream();
      },
    };
  } catch (e) {
    stopStream();
    throw e;
  }
}

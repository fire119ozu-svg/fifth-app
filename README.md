# 危険物 指定数量計算アプリ（PWA）

消防法の危険物（第1類〜第6類）について、現場で数量と倍数（数量 ÷ 指定数量）を計算・集計する Web アプリです。
バーコード（JAN/EAN/QR など）から品目と容量を読み取って登録できます。iPhone Safari で「ホーム画面に追加」すればオフラインでも使えます。

> ⚠ このアプリは現場の安全管理と数量把握を助けるツールです。表示する判定は目安です。法令に適合しているかの最終判断は、担当者が所轄消防署や自治体の火災予防条例などで確認してください。

---

## 1. ディレクトリ構成

```
src/
├── data/
│   └── hazardousMaterials.ts      # 初期マスタ（類・品名・指定数量）←品目の追加・修正はここ
├── domain/                        # 純粋ロジック（UI・DBに依存しない／テスト対象）
│   ├── types.ts                   # 型定義
│   ├── units.ts                   # 単位（mL/L/kL/g/kg/t）と容量文字列パース
│   ├── calc.ts                    # 換算・倍数計算・合計・目安判定
│   └── barcode.ts                 # バーコード正規化・JANチェックディジット
├── db/
│   └── database.ts                # IndexedDB（Dexie）スキーマ
├── repositories/                  # 永続化層（端末内データの読み書き）
│   ├── materialRepository.ts      # 組込みマスタ＋カスタム品目
│   ├── inventoryRepository.ts     # 保管リスト
│   ├── siteRepository.ts          # 現場
│   ├── barcodeRepository.ts       # バーコード⇔品目の紐付け
│   └── backupRepository.ts        # JSONエクスポート/インポート・全削除
├── services/
│   ├── net/safeGet.ts             # ★通信境界：外部通信はすべてここを経由（GETのみ）
│   └── lookup/                    # バーコード情報の取得層
│       ├── types.ts               # LookupProvider インターフェース
│       ├── config.ts              # ★取得元の登録（追加・差し替えはここだけ）
│       ├── lookupService.ts       # 検索チェーン＋IndexedDBキャッシュ
│       └── providers/
│           ├── localMappingProvider.ts     # 端末に登録したバーコード
│           ├── staticMasterFileProvider.ts # マスタJSONを丸ごと取得してキャッシュ
│           └── httpEndpointProvider.ts     # 汎用の検索API（{code}置換のGET）
├── scanner/
│   ├── scanner.ts                 # BarcodeDetector → @zxing/browser のフォールバック
│   └── cameraErrors.ts            # カメラエラー時のiPhone向け案内
├── hooks/                         # useMaterials / useSiteInventory / useOnlineStatus
├── components/                    # Sheet, ItemEditor, MaterialPicker, SummaryCard, 確認ダイアログ等
├── screens/                       # 計算 / スキャン / 品目 / 現場・データ の4タブ
├── App.tsx, main.tsx, index.css
public/
├── barcode-master.json            # サンプルのバーコードマスタ（差し替え可）
└── icons/                         # PWAアイコン（scripts/generate-icons.mjs で生成）
```

## 2. 技術選定

| 項目 | 採用 | 理由 |
|---|---|---|
| ビルド/UI | Vite + React + TypeScript | 指定どおり。軽量で起動が速い |
| PWA | vite-plugin-pwa（Workbox generateSW） | アプリ本体をすべてプリキャッシュし、オフラインで起動できる |
| ローカルDB | IndexedDB（Dexie + dexie-react-hooks） | 容量が大きい・非同期で動く・変更が画面に即反映される |
| バーコード | `BarcodeDetector`（使える端末）→ `@zxing/browser` | iOS Safari には BarcodeDetector がないため zxing を使う。zxing は遅延読み込みで初期表示を軽くしている |
| テスト | Vitest + fake-indexeddb | 計算ロジック・バックアップ・検索チェーンを検証 |

## 3. 通信境界（プライバシー設計）

- **外部へ送らないデータ**：保管数量、現場名、保管リスト、カスタム品目、バーコードの紐付け。これらは IndexedDB と localStorage にだけ保存します。
- **外部通信は `services/net/safeGet.ts` に集約**しています。
  - GET のみ（ボディは送らない）、`credentials: 'omit'`（Cookie を送らない）、Referer なし
  - 接続先は https か同一オリジンだけ。タイムアウトあり。失敗しても例外を投げず、結果オブジェクトで返す
- **URL に含めるのはバーコード番号だけ**です。しかも数字のみのコードに限っています。QR コードの任意文字列（URL や社内情報など）は外部検索に回しません。
- 外部から取得したデータ（マスタファイル・検索結果）は IndexedDB にキャッシュし、オフラインでも使います。見つからなかった結果も 24 時間キャッシュします。
- JSON エクスポートは端末内でファイルを作り、共有シートかダウンロードで保存します。アプリが勝手に送信することはありません。

### 外部データ取得元の追加・差し替え

`.env.example` を `.env.local` にコピーして設定します。

```bash
VITE_BARCODE_MASTER_URL=https://example.com/barcode-master.json   # 静的マスタ（既定: /barcode-master.json）
VITE_BARCODE_LOOKUP_URL=https://example.com/api/jan/{code}        # 検索API（{code}をバーコード番号に置換）
```

独自の API 形式に合わせるときは、`LookupProvider` を実装して `services/lookup/config.ts` の配列に追加します。`HttpEndpointProvider` の第3引数にレスポンスの変換関数を渡すこともできます。
外部 API は CORS を許可している必要があります。

マスタ JSON の形式：

```json
{ "version": "2026-01", "items": [ { "code": "4900000000000", "productName": "灯油 18L", "capacity": 18, "unit": "L", "materialId": "c4-p2-n" } ] }
```

`materialId` は `src/data/hazardousMaterials.ts` の `id` です。

## 4. オフライン設計

| 機能 | オフライン時 |
|---|---|
| 画面表示・計算・合計倍数 | ✅（Service Worker のプリキャッシュ） |
| 保管リストの参照・編集・削除 | ✅（IndexedDB） |
| 端末に登録したバーコード | ✅ |
| 取得済みのバーコードマスタ・検索キャッシュ | ✅ |
| 外部検索・マスタ更新 | ⏸ 実行しない。画面に「オフライン」と表示し、手入力で登録を続けられる |
| カメラスキャン | ✅（画像は端末内で処理） |

- アプリの更新は自動で再読み込みしません。「新しいバージョンがあります」バナーの［更新］を押したときに反映します（入力中のデータを失わないため）。
- `navigator.storage.persist()` を要求して、データが自動削除されにくくしています。

## 5. 主な機能

- **計算タブ**：現場ごとに合計倍数を大きく表示します。0.2 と 1.0 の目盛り付きメーターがあり、目安を色で示します（1/5 未満＝緑、少量危険物＝橙、指定数量以上＝赤）。品目をタップすると数量を変更できます。
- **品目追加**：類で絞り込むか、品名や物品名で検索します（例：「灯油」で第2石油類（非水溶性）が見つかります）。入力は「1容器あたりの量 × 容器数」です。単位は mL/L/kL/g/kg/t を自動換算します。体積と質量をまたぐ場合は比重を入力します。倍数はリアルタイムで計算され、計算式も表示します。
- **スキャンタブ**：カメラでリアルタイムに読み取ります（ライト対応端末ではライトも使えます）。手入力での検索もでき、JAN チェックディジットの誤りを警告します。未登録のコードは「品目・容量と紐付けて端末に登録」してから追加できます。
- **品目タブ**：カスタム品目の追加・編集・削除、登録済みバーコードの管理、指定数量の一覧。
- **現場・データタブ**：現場の追加・名前変更・削除、JSON エクスポート/インポート（置換か統合）、全データ削除（2段階確認）、外部データの状態表示。
- **誤タップ対策**：削除や全クリアは必ず確認ダイアログを出します。キャンセルと実行のボタンは離して配置しています。タップ領域は 44px 以上です。

## 6. ローカル起動

```bash
npm install
npm run dev          # http://localhost:5173 （PCで確認。SWは開発時は無効）
npm test             # 単体テスト
npm run build        # 型チェック＋本番ビルド（dist/）
npm run preview      # ビルド結果をLAN公開で確認（SW・オフラインはこちらで確認）
```

iPhone 実機でカメラを試す（HTTPS が必要）：

```bash
npm run dev:https      # https://<PCのIP>:5173  自己署名証明書
npm run preview:https  # 本番ビルドをHTTPSで
```

## 7. iPhone Safari で確認するときの注意点

### カメラ
- **HTTPS（または localhost）でないとカメラは使えません。** `npm run dev:host` で開く `http://192.168.x.x` ではカメラが使えないので、上の `dev:https` を使ってください。
  - 自己署名証明書を使う場合、Safari の警告画面で「詳細を表示」→「このWebサイトを閲覧」と進みます。ただし**自己署名証明書では Service Worker が登録されません**。PWA とオフラインの確認には、正規の証明書がある環境（Vercel / Netlify / Cloudflare Pages / GitHub Pages などに `dist/` を置く、または cloudflared / ngrok のトンネル）を使ってください。
- 許可を拒否してしまった場合：Safari のアドレスバー「ぁあ」→「Webサイトの設定」→「カメラ」を「許可」にするか、「設定」→「アプリ」→「Safari」→「カメラ」で変更し、再読み込みします（アプリ内にも同じ案内が出ます）。
- iOS Safari には `BarcodeDetector` がないため、zxing で読み取ります。暗い場所や小さなバーコードでは読み取りにくいことがあります。バーコードを枠いっぱいに近づけ、ピントが合うまで少し待ってください。読み取れないときは手入力を使ってください。
- ホーム画面から起動した PWA では、起動するたびにカメラの許可を求められることがあります（iOS の仕様）。

### PWA（ホーム画面に追加）
1. HTTPS の URL を Safari で開きます。
2. 共有ボタン →「ホーム画面に追加」を選びます。
3. ホーム画面のアイコンから起動します（全画面表示、safe-area 対応）。

### オフライン
- **最初の 1 回はオンラインで開いてください。** 「オフラインで利用できる準備ができました」と表示されたら準備完了です。
- 機内モードにしてホーム画面から起動し、計算・保管リスト・登録済みバーコードが使えることを確認してください。
- バーコードマスタは、オンライン時の起動と初回検索のときに取得してキャッシュします。

### データ保持
- Safari のタブで使う場合、iOS はしばらく開かれていないサイトのデータを削除することがあります。**ホーム画面に追加して使い、定期的に JSON エクスポートでバックアップ**してください（エクスポートは共有シートから「ファイルに保存」や AirDrop を選べます）。
- 機種変更のときは、旧端末でエクスポートしたファイルを新端末でインポートします。

### その他の iOS 対応
- `100dvh` でツールバーの伸び縮みに追従します。`viewport-fit=cover` と `env(safe-area-inset-*)` でノッチやホームバーを避けます。
- 入力欄は 16px 以上にしているので、フォーカスしても画面がズームしません。数値欄は数字キーパッドが出ます。
- 主な操作ボタン（追加・保存）は画面下部に置き、片手で押せるようにしています。

## 8. マスタデータについて

`src/data/hazardousMaterials.ts` の指定数量は、危険物の規制に関する政令 別表第三に基づいています。
第1・2・3・5類の多くは、品名ではなく試験結果による「種別（第一種〜第三種）」で指定数量が決まります。物品がどの種別に当たるかは SDS などで確認してください。
既存の `id` は保管データから参照されているので、変更しないでください。

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// HTTPS=1 で自己署名証明書のHTTPS開発サーバー（iPhone実機でカメラを試す用）
const useHttps = process.env.HTTPS === '1';

export default defineConfig({
  // GitHub Pages（https://<ユーザー名>.github.io/fifth-app/）で公開するためのパス
  base: '/fifth-app/',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    ...(useHttps ? [basicSsl()] : []),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.svg'],
      manifest: {
        name: '危険物 指定数量計算',
        short_name: '指定数量計算',
        description: '消防法危険物（第1類〜第6類）の指定数量・倍数を現場で計算・集計するツール',
        lang: 'ja',
        start_url: '/fifth-app/',
        scope: '/fifth-app/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f4f5f7',
        theme_color: '#c62828',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // アプリ本体（JS/CSS/HTML/アイコン）をすべてプリキャッシュ → オフラインで起動可能
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // 外部データ（バーコードマスタ等）はIndexedDBで自前キャッシュするため、SWのランタイムキャッシュは使わない
        runtimeCaching: [],
      },
      devOptions: { enabled: false },
    }),
  ],
});

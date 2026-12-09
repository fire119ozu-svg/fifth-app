/// <reference types="vite/client" />
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_BARCODE_MASTER_URL?: string;
  readonly VITE_BARCODE_LOOKUP_URL?: string;
}

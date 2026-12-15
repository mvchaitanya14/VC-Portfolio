/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string;
  readonly VITE_DATA_SOURCE?: 'auto' | 'static';
  /** 'true' to include localOnly sections in a production build (e.g. to preview them). */
  readonly VITE_SHOW_LOCAL_ONLY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

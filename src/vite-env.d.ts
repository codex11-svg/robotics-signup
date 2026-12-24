/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_UPI_ID?: string;
  readonly VITE_UPI_NAME?: string;
  readonly VITE_UPI_QR_IMAGE?: string;
  readonly VITE_WHATSAPP_SUPPORT_NUMBER?: string;
  readonly VITE_LOCAL_ADMIN_PIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

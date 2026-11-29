/// <reference types="vite/client" />

/** Build-time settings of the optional Supabase project (Datos en Supabase). */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

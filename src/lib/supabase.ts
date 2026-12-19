import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/* ------------------------------------------------------------------ */
/*  Supabase client                                                    */
/*                                                                     */
/*  Reads VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY from the env.     */
/*  When they are missing, the app gracefully falls back to            */
/*  localStorage mode (see src/lib/db.ts) so the site always works.    */
/* ------------------------------------------------------------------ */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url as string, anonKey as string)
  : null;

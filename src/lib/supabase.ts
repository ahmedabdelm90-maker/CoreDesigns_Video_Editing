import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Public values only (anon key is public by design). Provider keys live in Edge Function Secrets, never here. */
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const ANON = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';
export const supabaseConfigured = !!SUPABASE_URL && !!ANON;
let client: SupabaseClient | null = null;
export const getSupabase = (): SupabaseClient | null => (supabaseConfigured ? (client ??= createClient(SUPABASE_URL, ANON, { auth: { persistSession: true, autoRefreshToken: true } })) : null);

import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { getSupabase, supabaseConfigured } from '@/lib/supabase';

interface AuthState { session: Session | null; ready: boolean; init: () => void }
let started = false;
export const useAuth = create<AuthState>((set) => ({
  session: null, ready: !supabaseConfigured,
  init: () => {
    const sb = getSupabase(); if (!sb || started) return; started = true;
    sb.auth.getSession().then(({ data }) => set({ session: data.session, ready: true }));
    sb.auth.onAuthStateChange((_e, session) => set({ session, ready: true }));
  },
}));
export const signOut = () => getSupabase()?.auth.signOut();

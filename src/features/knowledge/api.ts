import { SUPABASE_URL, getSupabase } from '@/lib/supabase';

export interface KbDoc { id: string; title: string; kind: 'book' | 'summary' | 'other'; file_name: string | null; size_bytes: number | null; page_count: number | null; status: 'processing' | 'ready' | 'failed'; error: string | null; chunk_count: number; embedding_tokens: number; created_at: string }
export interface KbHitView { id: string; documentId: string; title: string; locator: string; content: string; similarity: number }
export class KbError extends Error { constructor(public code: string, public extra?: Record<string, unknown>) { super(code); } }

/** All knowledge operations go through the `kb` Edge Function with the user's JWT (verified server-side). */
export async function kbCall<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const sb = getSupabase(); const token = (await sb?.auth.getSession())?.data.session?.access_token; if (!token) throw new KbError('unauthorized');
  let res: Response;
  try { res = await fetch(`${SUPABASE_URL}/functions/v1/kb`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new KbError('network'); }
  const j = await res.json().catch(() => ({})); if (!res.ok) throw new KbError(j.error ?? `http_${res.status}`, j); return j as T;
}

export async function listDocs(): Promise<KbDoc[]> {
  const sb = getSupabase(); if (!sb) return [];
  const { data, error } = await sb.from('kb_documents').select('id,title,kind,file_name,size_bytes,page_count,status,error,chunk_count,embedding_tokens,created_at').order('created_at', { ascending: false });
  if (error) throw new KbError(error.code ?? 'db_error'); return (data as KbDoc[]) ?? [];
}

import { SUPABASE_URL, getSupabase } from '@/lib/supabase';

export interface StreamHandlers { onMeta?: (m: { conversationId: string; sources: { id: string; label: string; kind: string; excerpt?: string; similarity?: number }[] }) => void; onDelta: (t: string) => void; onDone?: (d: { status: string; usage?: { input: number | null; output: number | null }; estCostUsd?: number | null }) => void }
export class AIError extends Error { constructor(public code: string, public extra?: Record<string, unknown>) { super(code); } }

/** Incremental SSE parser (mirrors the server's format: `event:` + `data:` JSON, blank-line separated). */
export function createSSE() {
  let buf = '';
  return (chunk: string) => {
    buf += chunk.replace(/\r\n/g, '\n'); const out: { event: string; data: any }[] = []; let i: number;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const raw = buf.slice(0, i); buf = buf.slice(i + 2); let event = 'message'; const data: string[] = [];
      for (const l of raw.split('\n')) { if (l.startsWith('event:')) event = l.slice(6).trim(); else if (l.startsWith('data:')) data.push(l.slice(5).trimStart()); }
      if (data.length) { try { out.push({ event, data: JSON.parse(data.join('\n')) }); } catch { /* skip */ } }
    }
    return out;
  };
}

export interface ChatPayload { conversationId?: string; clientId: string; clientName?: string; message: string; context: { sources: { id: string; label: string; kind: string }[]; text: string }; lang: 'ar' | 'en'; sourceMode?: 'client' | 'kb' | 'kb_client'; docIds?: string[] }

/** Calls the ai-chat Edge Function with the user's JWT and streams the answer. Abort via `signal` (Stop). */
export async function streamChat(payload: ChatPayload, h: StreamHandlers, signal: AbortSignal) {
  const sb = getSupabase(); const { data } = (await sb?.auth.getSession()) ?? { data: { session: null } };
  const token = data.session?.access_token; if (!token) throw new AIError('unauthorized');
  let res: Response;
  try { res = await fetch(`${SUPABASE_URL}/functions/v1/ai-chat`, { method: 'POST', signal, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(payload) }); }
  catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new AIError('network'); }
  if (!res.ok || !res.body) { let j: any = {}; try { j = await res.json(); } catch { /* */ } throw new AIError(j.error ?? `http_${res.status}`, j); }
  const reader = res.body.getReader(), dec = new TextDecoder(), parse = createSSE();
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    for (const ev of parse(dec.decode(value, { stream: true }))) {
      if (ev.event === 'meta') h.onMeta?.(ev.data); else if (ev.event === 'delta') h.onDelta(ev.data.text); else if (ev.event === 'done') h.onDone?.(ev.data); else if (ev.event === 'error') throw new AIError(ev.data.error ?? 'stream_failed');
    }
  }
}

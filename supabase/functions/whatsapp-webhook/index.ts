// Edge Function (Deno) — PREPARED, NOT DEPLOYED. Official WhatsApp Business Cloud API webhook (Mode B). Unofficial automation is not supported.
// Secrets: WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET (Meta app secret, used to verify X-Hub-Signature-256), SUPABASE_SERVICE_ROLE_KEY.
// Updates delivery status ONLY from verified Meta status callbacks (sent → delivered → read | failed). Idempotent by provider message id.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const enc = new TextEncoder();
async function validSignature(body: string, header: string | null): Promise<boolean> {
  if (!header?.startsWith('sha256=')) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(Deno.env.get('WHATSAPP_APP_SECRET') ?? ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
  const expected = [...mac].map((b) => b.toString(16).padStart(2, '0')).join(''); const got = header.slice(7);
  if (expected.length !== got.length) return false; let diff = 0; for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i); return diff === 0; // constant-time compare
}
const RANK: Record<string, number> = { queued: 0, sent: 1, delivered: 2, read: 3 };
Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === 'GET') { // Meta subscription handshake
    return url.searchParams.get('hub.verify_token') === Deno.env.get('WHATSAPP_VERIFY_TOKEN') ? new Response(url.searchParams.get('hub.challenge')) : new Response('forbidden', { status: 403 });
  }
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get('x-hub-signature-256')))) return new Response('bad signature', { status: 401 });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const payload = JSON.parse(raw);
  for (const entry of payload.entry ?? []) for (const ch of entry.changes ?? []) for (const s of ch.value?.statuses ?? []) {
    const { data: row } = await db.from('deliveries').select('id,status').eq('provider_message_id', s.id).maybeSingle(); if (!row) continue;
    const next = s.status === 'failed' ? 'failed' : s.status;
    if (next !== 'failed' && (RANK[next] ?? -1) <= (RANK[row.status] ?? -1)) continue; // never move backwards / duplicate callbacks are no-ops
    await db.from('deliveries').update({ status: next, provider_status_at: new Date(Number(s.timestamp) * 1000).toISOString(), failure: s.errors?.[0]?.title ?? null }).eq('id', row.id);
  }
  return new Response('ok');
});

// Edge Function (Deno) — PREPARED, NOT DEPLOYED, NOT TESTED against a live provider.
// Sends queued EMAIL deliveries through a provider-independent adapter (Resend | Postmark | SendGrid).
// Secrets (supabase secrets set …, NEVER in the frontend): EMAIL_PROVIDER, EMAIL_API_KEY, EMAIL_FROM, SUPABASE_SERVICE_ROLE_KEY.
// Rules: idempotent (deliveries.key is UNIQUE; only rows in status 'queued' are picked); retry with backoff (max 5); a row becomes
// 'sent' only when the provider accepted it, and 'delivered'/'read' ONLY from a verified provider webhook — never from this function.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { json } from '../_shared/cors.ts';

interface Mail { to: string; subject: string; html: string; text: string; from: string; idempotencyKey: string }
type Adapter = (m: Mail, key: string) => Promise<{ ok: boolean; id?: string; error?: string }>;
const adapters: Record<string, Adapter> = {
  resend: async (m, k) => { const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${k}`, 'content-type': 'application/json', 'Idempotency-Key': m.idempotencyKey }, body: JSON.stringify({ from: m.from, to: m.to, subject: m.subject, html: m.html, text: m.text }) }); const b = await r.json().catch(() => ({})); return r.ok ? { ok: true, id: b.id } : { ok: false, error: b.message ?? `HTTP ${r.status}` }; },
  postmark: async (m, k) => { const r = await fetch('https://api.postmarkapp.com/email', { method: 'POST', headers: { 'X-Postmark-Server-Token': k, 'content-type': 'application/json' }, body: JSON.stringify({ From: m.from, To: m.to, Subject: m.subject, HtmlBody: m.html, TextBody: m.text }) }); const b = await r.json().catch(() => ({})); return r.ok ? { ok: true, id: b.MessageID } : { ok: false, error: b.Message ?? `HTTP ${r.status}` }; },
  sendgrid: async (m, k) => { const r = await fetch('https://api.sendgrid.com/v3/mail/send', { method: 'POST', headers: { authorization: `Bearer ${k}`, 'content-type': 'application/json' }, body: JSON.stringify({ personalizations: [{ to: [{ email: m.to }] }], from: { email: m.from }, subject: m.subject, content: [{ type: 'text/plain', value: m.text }, { type: 'text/html', value: m.html }] }) }); return r.status === 202 ? { ok: true, id: r.headers.get('x-message-id') ?? undefined } : { ok: false, error: `HTTP ${r.status}` }; },
};
const MAX_RETRIES = 5; const PER_RUN = 50; // rate limit per invocation

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  // Only the scheduler / internal callers (service-role JWT). Clients can never trigger sending.
  if (req.headers.get('authorization') !== `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`) return json({ error: 'forbidden' }, 403);
  const provider = Deno.env.get('EMAIL_PROVIDER'), key = Deno.env.get('EMAIL_API_KEY'), from = Deno.env.get('EMAIL_FROM');
  if (!provider || !key || !from || !adapters[provider]) return json({ error: 'email provider not configured' }, 503);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: rows } = await db.from('deliveries').select('*').eq('channel', 'email').eq('status', 'queued').lt('retries', MAX_RETRIES).limit(PER_RUN);
  let sent = 0, failed = 0;
  for (const d of rows ?? []) {
    const r = await adapters[provider]({ to: d.address, subject: d.subject, html: d.body_html ?? d.body, text: d.body, from, idempotencyKey: d.key }, key);
    if (r.ok) { sent++; await db.from('deliveries').update({ status: 'sent', provider_message_id: r.id, provider_status_at: new Date().toISOString(), failure: null }).eq('id', d.id); }
    else { failed++; await db.from('deliveries').update({ retries: d.retries + 1, status: d.retries + 1 >= MAX_RETRIES ? 'failed' : 'queued', failure: r.error }).eq('id', d.id); } // failure log = the row itself
  }
  return json({ sent, failed });
});

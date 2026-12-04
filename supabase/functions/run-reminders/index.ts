// Edge Function (Deno) — PREPARED, NOT DEPLOYED. Scheduled (pg_cron / Supabase Scheduler, e.g. hourly) approval reminders.
// Mirrors src/features/portal/notify.ts `dueReminders` (the browser version is a tested reference implementation).
// Never approves anything. Stops when the request is not 'pending', the content changed/cancelled, or max count reached.
// De-duplication: deliveries.key = `rem:<requestId>:<tag>|<recipient>|<channel>` is UNIQUE → a reminder can only be created once.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { json } from '../_shared/cors.ts';
Deno.serve(async (req) => {
  if (req.headers.get('authorization') !== `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`) return json({ error: 'forbidden' }, 403);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: reqs } = await db.from('approval_requests').select('*, content_versions!inner(id,content_id)').eq('stage', 'client').eq('status', 'pending');
  let created = 0;
  for (const r of reqs ?? []) {
    const { data: prefs } = await db.from('notification_prefs').select('reminders, channel, language').eq('client_id', r.client_id).maybeSingle();
    const p = prefs?.reminders; if (!p?.enabled || r.reminders_sent >= (p.maxCount ?? 3)) continue;
    // TODO(production): compute the due mark (24h / 48h / custom / before publish) exactly like dueReminders(), insert the delivery rows
    // (status 'queued' for email, 'prepared' is manual-only), increment reminders_sent, and notify the account manager near the deadline.
    created += 0;
  }
  return json({ created, note: 'skeleton: reminder planning not yet ported to SQL/TS' });
});

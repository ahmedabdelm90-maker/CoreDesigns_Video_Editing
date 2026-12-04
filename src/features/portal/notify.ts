/** Notification dispatcher (pure). Plans deliveries from an event, honouring preferences, consent and de-duplication.
 *  HONESTY RULES: nothing is ever "sent"/"delivered" without a provider receipt. With no provider configured:
 *  - in-app → delivered (it is stored for the user inside the app)
 *  - email  → notConfigured (queued for the future server-side provider; NOT sent)
 *  - WhatsApp manual (Click-to-Chat) → prepared; becomes "opened" only when the user opens the link (never "sent"). */
import type { DB } from '@/repositories';
import { uid, now, today, tx } from '@/lib/utils';
import { normalizePhone, renderTemplate, eventRequired, whatsappLink, DEFAULT_WA_TEMPLATES, type WaEventKey, type WaTemplate } from '@/features/communication/whatsapp';
import { emailFor, renderEmail, type EmailBrand } from '@/features/communication/emailTemplates';
import { channelsOf, defaultCommPrefs, type Channel, type CommPrefs, type Delivery, type DeliveryStatus, type NotificationEvent, type ApprovalRequest } from './types';
import { latestVersion, contentOf, log, type Actor } from './approval';

const L = (db: DB, k: string) => (db as any)[k] as any[];
const put = (db: DB, k: string, rows: any[]): DB => ({ ...db, [k]: rows } as DB);
export const prefsOf = (db: DB, clientId: string): CommPrefs => (L(db, 'notificationPrefs') as CommPrefs[]).find((p) => p.clientId === clientId) ?? defaultCommPrefs(clientId);
export function savePrefs(db: DB, p: CommPrefs, by: Actor): DB {
  const rows = L(db, 'notificationPrefs') as CommPrefs[]; const prev = rows.find((x) => x.clientId === p.clientId); const next = { ...p, id: prev?.id ?? uid('np'), updatedAt: now() };
  return log(put(db, 'notificationPrefs', prev ? rows.map((x) => (x.clientId === p.clientId ? next : x)) : [...rows, next]), p.clientId, by, 'communication.prefs.changed', { to: p.channel });
}
export const allTemplates = (db: DB): WaTemplate[] => { const custom = L(db, 'waTemplates') as WaTemplate[]; const ids = new Set(custom.map((t) => t.id)); return [...custom, ...DEFAULT_WA_TEMPLATES.filter((t) => !ids.has(t.id))]; };
export const templateFor = (db: DB, event: string, lang: 'ar' | 'en') => allTemplates(db).find((t) => t.event === event && t.lang === lang && !t.archived);
/** Deep link: the page itself enforces sign-in + authorisation, so the link carries no secret. */
export const portalLink = (origin: string, clientId: string, contentId?: string, version?: number) => `${origin}/portal/${clientId}${contentId ? `/approvals/${contentId}${version ? `?v=${version}` : ''}` : ''}`;

export const eventEnabled = (p: CommPrefs, type: string) => p.events[type] !== false;
export interface Skipped { recipientId: string; channel: Channel | 'any'; reason: 'duplicate' | 'disabled' | 'noConsent' | 'noAddress' | 'invalidPhone' | 'missingVars' | 'noTemplate' }
export interface PlanResult { db: DB; deliveries: Delivery[]; skipped: Skipped[] }
export interface PlanCtx { brand: EmailBrand; origin?: string }

export function planNotification(db0: DB, ev: Omit<NotificationEvent, 'id' | 'createdAt' | 'updatedAt'>, ctx: PlanCtx = { brand: { name: 'STRATEGY OS' } }): PlanResult {
  let db = db0; const out: Delivery[] = []; const skipped: Skipped[] = []; const prefs = prefsOf(db, ev.clientId);
  const existingKeys = new Set((L(db, 'deliveries') as Delivery[]).map((d) => d.key));
  const event: NotificationEvent = { ...ev, id: uid('ne'), createdAt: now() };
  const mandatory = ev.type === 'portalInvitation' || ev.type === 'securityNotice'; // security / access mails ignore optional switches
  if (!mandatory && !eventEnabled(prefs, ev.type)) return { db: db0, deliveries: [], skipped: ev.recipients.map((r) => ({ recipientId: r.id, channel: 'any', reason: 'disabled' as const })) };
  for (const r of ev.recipients) {
    const contact = r.kind === 'contact' ? db.clientContacts.find((c) => c.id === r.id && c.clientId === ev.clientId) : undefined;
    const member = r.kind === 'team' ? db.team.find((t) => t.id === r.id) : undefined;
    if (r.kind === 'contact' && !contact) { skipped.push({ recipientId: r.id, channel: 'any', reason: 'noAddress' }); continue; }
    const lang: 'ar' | 'en' = (contact?.commLanguage as 'ar' | 'en') ?? prefs.language;
    const name = contact?.fullName ?? (member ? (typeof member.name === 'string' ? member.name : member.name?.[lang]) : '') ?? r.id;
    const channels: Channel[] = ev.channelOverride ?? (r.kind === 'team' ? ['inApp'] : channelsOf((contact?.commChannel as any) ?? prefs.channel));
    for (const ch of channels) {
      const key = `${ev.key}|${r.id}|${ch}`;
      if (existingKeys.has(key)) { skipped.push({ recipientId: r.id, channel: ch, reason: 'duplicate' }); continue; }
      const vars: Record<string, string> = { ...ev.vars, client_name: ev.vars.client_name || name };
      let address = '', status: DeliveryStatus = 'queued', body = '', subject: string | undefined, mode: Delivery['mode'] = 'automated', templateId: string | undefined, failure: string | undefined;
      if (ch === 'inApp') { mode = 'inApp'; status = 'delivered'; body = vars.summary || vars.content_title || ev.type; address = 'in-app'; }
      else if (ch === 'email') {
        address = contact?.email ?? ''; if (!address) { skipped.push({ recipientId: r.id, channel: ch, reason: 'noAddress' }); continue; }
        const def = emailFor(ev.type); const tpl = def ? renderEmail(def, lang, { ...vars, [def.linkVar]: ev.link ?? vars[def.linkVar] }, ctx.brand) : null;
        if (!tpl) { skipped.push({ recipientId: r.id, channel: ch, reason: 'noTemplate' }); continue; }
        if (tpl.missing.length) { skipped.push({ recipientId: r.id, channel: ch, reason: 'missingVars' }); continue; }
        subject = tpl.subject; body = tpl.text; templateId = `email_${def!.key}`; status = 'notConfigured'; failure = 'No email provider is configured (Edge Function not deployed). Nothing was sent.';
      } else {
        if (!contact?.waConsent) { skipped.push({ recipientId: r.id, channel: ch, reason: 'noConsent' }); continue; }
        const ph = normalizePhone(contact.whatsapp || contact.phone); if (!ph.ok) { skipped.push({ recipientId: r.id, channel: ch, reason: 'invalidPhone' }); continue; }
        const t = templateFor(db, ev.type, lang); if (!t) { skipped.push({ recipientId: r.id, channel: ch, reason: 'noTemplate' }); continue; }
        const rr = renderTemplate(t.body, { ...vars, content_review_url: ev.link ?? vars.content_review_url }, eventRequired(ev.type as WaEventKey));
        if (rr.missing.length) { skipped.push({ recipientId: r.id, channel: ch, reason: 'missingVars' }); continue; }
        address = ph.e164; body = rr.text; templateId = t.id; mode = 'manual'; status = 'prepared';
      }
      out.push({ id: uid('dl'), key, eventId: event.id, type: ev.type, clientId: ev.clientId, audience: ev.audience, recipientKind: r.kind, recipientId: r.id, recipientName: name, address, channel: ch, mode, templateId, subject, body, link: ev.link, relatedKind: ev.relatedKind, relatedId: ev.relatedId, version: ev.version, status, failure, createdBy: ev.createdBy, retries: 0, read: ch === 'inApp' ? false : undefined, createdAt: now() });
      existingKeys.add(key);
    }
  }
  if (!out.length && !skipped.length) return { db, deliveries: [], skipped };
  db = put(db, 'notificationEvents', [...L(db, 'notificationEvents'), event]); db = put(db, 'deliveries', [...L(db, 'deliveries'), ...out]);
  return { db, deliveries: out, skipped };
}
export const waLinkOf = (d: Delivery): string | null => (d.channel === 'whatsapp' ? whatsappLink(d.address, d.body) : null);
/** The user opened WhatsApp with the prepared text. That is all we know: it is NOT sent/delivered/read. */
export const markOpened = (db: DB, id: string): DB => put(db, 'deliveries', L(db, 'deliveries').map((d) => (d.id === id && d.channel === 'whatsapp' && d.status === 'prepared' ? { ...d, status: 'opened', updatedAt: now() } : d)));
export const markRead = (db: DB, ids: string[] | 'all', clientId?: string, audience?: 'client' | 'internal'): DB => put(db, 'deliveries', L(db, 'deliveries').map((d) => (d.channel === 'inApp' && (ids === 'all' ? (!clientId || d.clientId === clientId) && (!audience || d.audience === audience) : ids.includes(d.id)) ? { ...d, read: true } : d)));
/** Retry never fabricates success: with no provider the status stays notConfigured. */
export const retryDelivery = (db: DB, id: string, providerReady = false): DB => put(db, 'deliveries', L(db, 'deliveries').map((d) => (d.id === id && (d.status === 'failed' || d.status === 'notConfigured') ? { ...d, retries: d.retries + 1, status: providerReady ? 'queued' : 'notConfigured', updatedAt: now() } : d)));
export const deliveriesOf = (db: DB, clientId: string) => (L(db, 'deliveries') as Delivery[]).filter((d) => d.clientId === clientId);
export const unreadFor = (db: DB, audience: 'client' | 'internal', clientId?: string, recipientId?: string) => (L(db, 'deliveries') as Delivery[]).filter((d) => d.channel === 'inApp' && d.audience === audience && !d.read && (!clientId || d.clientId === clientId) && (!recipientId || d.recipientId === recipientId)).length;

// ---------- reminders ----------
const HOUR = 3600_000;
export interface DueReminder { request: ApprovalRequest; tag: string }
/** Pure: which reminders are due at `at`. Stops automatically when a request is no longer pending. Never approves anything. */
export function dueReminders(db: DB, at: number = Date.parse(today() + 'T12:00:00Z')): DueReminder[] {
  const out: DueReminder[] = [];
  for (const r of L(db, 'approvalRequests') as ApprovalRequest[]) {
    if (r.stage !== 'client' || r.status !== 'pending') continue;
    const p = prefsOf(db, r.clientId).reminders; if (!p.enabled || r.remindersSent >= p.maxCount) continue;
    const c = contentOf(db, r.contentId); if (!c || c.cancelled || latestVersion(db, r.contentId)?.id !== r.versionId) continue;
    const t0 = Date.parse(r.createdAt); const marks: [string, number][] = [];
    if (p.after24h) marks.push(['24h', t0 + 24 * HOUR]); if (p.after48h) marks.push(['48h', t0 + 48 * HOUR]); if (p.customHours) marks.push([`c${p.customHours}`, t0 + p.customHours * HOUR]);
    if (p.beforePublishHours && c.publishDate) marks.push([`pub${p.beforePublishHours}`, Date.parse(c.publishDate + 'T09:00:00Z') - p.beforePublishHours * HOUR]);
    const sent = new Set((L(db, 'deliveries') as Delivery[]).filter((d) => d.type === 'approvalReminder' && d.relatedId === r.contentId).map((d) => d.key.split('|')[0]));
    const due = marks.filter(([tag, when]) => when <= at && !sent.has(`rem:${r.id}:${tag}`)).sort((a, b) => a[1] - b[1]);
    if (due.length) out.push({ request: r, tag: due[0][0] }); // at most one reminder per request per run
  }
  return out;
}
export function runReminders(db0: DB, ctx: PlanCtx, at?: number): { db: DB; sent: number } {
  let db = db0, sent = 0;
  for (const { request: r, tag } of dueReminders(db0, at)) {
    const c = contentOf(db, r.contentId)!; const v = latestVersion(db, r.contentId)!; const prefs = prefsOf(db, r.clientId); const client = db.clients.find((x) => x.id === r.clientId);
    const res = planNotification(db, { key: `rem:${r.id}:${tag}`, type: 'approvalReminder', clientId: r.clientId, audience: 'client', contentId: r.contentId, version: v.version, recipients: r.approverIds.map((id) => ({ kind: 'contact' as const, id })), vars: { business_name: String(client?.name ?? ''), content_title: tx(c.title, prefs.language), publishing_date: String(c.publishDate ?? ''), content_version: String(v.version) }, relatedKind: 'content', relatedId: r.contentId, link: portalLink(ctx.origin ?? '', r.clientId, r.contentId, v.version), createdBy: 'system', channelOverride: r.channels.length ? [...new Set([...r.channels, ...prefs.reminders.channels])] : undefined }, ctx);
    db = res.db; if (res.deliveries.length || res.skipped.some((s) => s.reason !== 'duplicate')) { db = put(db, 'approvalRequests', L(db, 'approvalRequests').map((x) => (x.id === r.id ? { ...x, remindersSent: x.remindersSent + 1, lastReminderAt: now() } : x))); sent++; }
    // approaching deadline: tell the account manager (internal, in-app)
    const days = c.publishDate ? (Date.parse(c.publishDate) - (at ?? Date.parse(today()))) / (24 * HOUR) : Infinity;
    if (days <= prefs.reminders.notifyManagerDaysBefore && c.reviewerId) db = planNotification(db, { key: `mgr:${r.id}:${c.publishDate}`, type: 'internalDeadline', clientId: r.clientId, audience: 'internal', contentId: r.contentId, version: v.version, recipients: [{ kind: 'team', id: c.reviewerId }], vars: { content_title: tx(c.title, prefs.language), publishing_date: String(c.publishDate ?? ''), summary: `${tx(c.title, prefs.language)}: approval still pending` }, relatedKind: 'content', relatedId: r.contentId, createdBy: 'system' }, ctx).db;
  }
  return { db, sent };
}

import { useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, type Tone } from '@/components/ui/badge';
import { Switch } from '@/components/ui/misc';
import { Field, Input, Select } from '@/components/ui/input';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { fmtDate } from '@/lib/utils';
import { WA_EVENTS, WA_GROUPS, normalizePhone, PHONE_ERROR } from '@/features/communication/whatsapp';
import { WhatsAppButton } from '@/features/communication/WhatsAppButton';
import { CHANNEL_CHOICES, DELIVERY_LABEL, defaultReminders, type CommPrefs, type Delivery, type DeliveryStatus, type PreferredChannel } from '../types';
import { deliveriesOf, markOpened, prefsOf, retryDelivery, savePrefs, waLinkOf } from '../notify';
import { useActor, useApply } from '../hooks';

export function CommTab({ clientId }: { clientId: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const by = useActor(); const apply = useApply(); const db = useData((s) => s.db); const upd = useData((s) => s.update);
  const p = prefsOf(db, clientId); const contacts = db.clientContacts.filter((c) => c.clientId === clientId); const set = (patch: Partial<CommPrefs>) => apply((d) => savePrefs(d, { ...p, ...patch }, by));
  const rem = { ...defaultReminders(), ...p.reminders };
  return (
    <div className="space-y-4" data-testid="portal-comm">
      <Card><CardHeader title={ar ? 'إعدادات التواصل والإشعارات' : 'Communication & notification settings'} sub={ar ? 'القناة المفضلة للعميل. تقدر تغيّرها لكل جهة اتصال ولكل طلب موافقة.' : 'The client’s preferred channel. Override per contact and per approval request.'} />
        <CardBody className="grid gap-3 sm:grid-cols-2"><Field label={ar ? 'القناة المفضلة' : 'Preferred channel'}><Select value={p.channel} onChange={(e) => set({ channel: e.target.value as PreferredChannel })} data-testid="pref-channel">{CHANNEL_CHOICES.map((c) => <option key={c.value} value={c.value}>{ar ? c.ar : c.en}</option>)}</Select></Field>
          <Field label={ar ? 'اللغة المفضلة' : 'Preferred language'}><Select value={p.language} onChange={(e) => set({ language: e.target.value as 'ar' | 'en' })}><option value="ar">العربية</option><option value="en">English</option></Select></Field>
          <Field label={ar ? 'رقم واتساب مدير الحساب / البيزنس (للزر في مساحة العميل)' : 'Account-manager / business WhatsApp (for the portal button)'} hint={ar ? 'لازم يكون رقم الشغل المصرّح بيه، مش رقم موظف خاص.' : 'Use the authorised business number, never a private employee number.'} error={p.accountManagerWhatsApp && !normalizePhone(p.accountManagerWhatsApp).ok ? (ar ? 'رقم غير صالح' : 'Invalid number') : undefined}><Input dir="ltr" value={p.accountManagerWhatsApp ?? ''} onChange={(e) => set({ accountManagerWhatsApp: e.target.value })} placeholder="+20…" /></Field></CardBody></Card>
      <Card><CardHeader title={ar ? 'جهات الاتصال' : 'Contacts'} sub={ar ? 'نفس جهات الاتصال — بتتحدد القناة والموافقة لكل واحدة.' : 'The same contacts — channel and consent are per contact.'} />
        <CardBody className="space-y-2">{contacts.length === 0 && <p className="text-sm text-muted">{ar ? 'مفيش جهات اتصال.' : 'No contacts.'}</p>}{contacts.map((c) => { const ph = normalizePhone(c.whatsapp || c.phone); return (
          <div key={c.id} className="grid gap-2 rounded-btn border border-line p-3 sm:grid-cols-6" data-testid="comm-contact">
            <div className="sm:col-span-2"><p className="text-sm font-medium">{c.fullName}</p><p className="num text-xs text-muted" dir="ltr">{c.email || '—'}</p></div>
            <Field label={ar ? 'واتساب (كود الدولة)' : 'WhatsApp (country code)'} error={(c.whatsapp || c.phone) && !ph.ok && ph.error ? (ar ? PHONE_ERROR[ph.error].ar : PHONE_ERROR[ph.error].en) : undefined} className="sm:col-span-2"><Input dir="ltr" defaultValue={String(c.whatsapp ?? c.phone ?? '')} onBlur={(e) => upd('clientContacts', c.id, { whatsapp: e.target.value })} placeholder="+20…" /></Field>
            <Field label={ar ? 'القناة' : 'Channel'}><Select value={(c.commChannel as string) ?? ''} onChange={(e) => upd('clientContacts', c.id, { commChannel: e.target.value || undefined })}><option value="">{ar ? 'زي العميل' : 'Client default'}</option>{CHANNEL_CHOICES.map((x) => <option key={x.value} value={x.value}>{ar ? x.ar : x.en}</option>)}</Select></Field>
            <Field label={ar ? 'اللغة' : 'Language'}><Select value={(c.commLanguage as string) ?? ''} onChange={(e) => upd('clientContacts', c.id, { commLanguage: e.target.value || undefined })}><option value="">—</option><option value="ar">AR</option><option value="en">EN</option></Select></Field>
            <label className="flex items-center gap-2 text-xs sm:col-span-2"><Switch checked={!!c.waConsent} onChange={(v) => upd('clientContacts', c.id, { waConsent: v, waConsentAt: v ? new Date().toISOString() : undefined })} />{ar ? 'موافقة العميل على رسائل واتساب' : 'Consent to WhatsApp messages'}{c.waConsentAt ? <span className="text-muted">({fmtDate(String(c.waConsentAt), lang)})</span> : null}</label>
            <label className="flex items-center gap-2 text-xs sm:col-span-2"><Switch checked={!!c.isApprover} onChange={(v) => upd('clientContacts', c.id, { isApprover: v })} />{ar ? 'معتمد للمحتوى' : 'Authorised approver'}</label>
            <div className="sm:col-span-2"><WhatsAppButton phone={String(c.whatsapp || c.phone || '')} clientId={clientId} recipientName={String(c.fullName)} message="" label={ar ? 'جرّب واتساب' : 'Try WhatsApp'} /></div>
          </div>); })}</CardBody></Card>
      <Card><CardHeader title={ar ? 'الأحداث اللي بتبعت إشعارات' : 'Notification events'} sub={ar ? 'كل حدث ليه مفتاح مستقل لهذا العميل.' : 'Each event has its own switch for this client.'} />
        <CardBody className="space-y-4">{Object.keys(WA_GROUPS).map((g) => (<div key={g}><p className="mb-1.5 text-xs font-semibold text-muted">{ar ? WA_GROUPS[g].ar : WA_GROUPS[g].en}</p><div className="grid gap-1.5 sm:grid-cols-2">{WA_EVENTS.filter((e) => e.group === g).map((e) => (<label key={e.key} className="flex items-center justify-between gap-2 rounded-btn border border-line px-2.5 py-1.5 text-sm"><span>{ar ? e.ar : e.en}</span><Switch checked={p.events[e.key] !== false} onChange={(v) => set({ events: { ...p.events, [e.key]: v } })} label={e.en} /></label>))}</div></div>))}</CardBody></Card>
      <Card><CardHeader title={ar ? 'تذكيرات الموافقة' : 'Approval reminders'} sub={ar ? 'التذكير بيوقف تلقائيًا لما العميل يوافق أو يطلب تعديل أو المحتوى يتلغي. مفيش موافقة تلقائية أبدًا.' : 'Reminders stop when approved, changes are requested or content is cancelled. Nothing is ever auto-approved.'} />
        <CardBody className="grid gap-3 sm:grid-cols-2"><label className="flex items-center gap-2 text-sm sm:col-span-2"><Switch checked={rem.enabled} onChange={(v) => set({ reminders: { ...rem, enabled: v } })} />{ar ? 'تفعيل التذكيرات' : 'Enable reminders'}</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={rem.after24h} onChange={(v) => set({ reminders: { ...rem, after24h: v } })} />{ar ? 'بعد 24 ساعة' : 'After 24 hours'}</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={rem.after48h} onChange={(v) => set({ reminders: { ...rem, after48h: v } })} />{ar ? 'بعد 48 ساعة' : 'After 48 hours'}</label>
          <Field label={ar ? 'قبل موعد النشر بـ (ساعة)' : 'Before publish deadline (hours)'}><Input type="number" min={0} value={rem.beforePublishHours ?? ''} onChange={(e) => set({ reminders: { ...rem, beforePublishHours: e.target.value === '' ? null : Number(e.target.value) } })} /></Field>
          <Field label={ar ? 'فاصل مخصص (ساعة)' : 'Custom interval (hours)'}><Input type="number" min={0} value={rem.customHours ?? ''} onChange={(e) => set({ reminders: { ...rem, customHours: e.target.value === '' ? null : Number(e.target.value) } })} /></Field>
          <Field label={ar ? 'أقصى عدد تذكيرات' : 'Max reminders'}><Input type="number" min={1} value={rem.maxCount} onChange={(e) => set({ reminders: { ...rem, maxCount: Math.max(1, Number(e.target.value) || 1) } })} /></Field>
          <Field label={ar ? 'نبّه مدير الحساب قبل النشر بـ (أيام)' : 'Notify account manager (days before)'}><Input type="number" min={0} value={rem.notifyManagerDaysBefore} onChange={(e) => set({ reminders: { ...rem, notifyManagerDaysBefore: Number(e.target.value) || 0 } })} /></Field></CardBody></Card>
      <Card><CardBody className="space-y-1 text-sm"><p className="font-semibold">{ar ? 'وضع الإرسال' : 'Sending mode'}</p><p><Badge tone="success">{ar ? 'يدوي (شغال)' : 'Manual (working)'}</Badge> <span className="text-muted">{ar ? 'Click-to-Chat: بتفتح واتساب بالرسالة جاهزة وإنت بتبعتها.' : 'Click-to-Chat: opens WhatsApp with the message ready; you press send.'}</span></p><p><Badge tone="warning">{ar ? 'WhatsApp Cloud API — غير متوصّل' : 'WhatsApp Cloud API — not connected'}</Badge> <span className="text-muted">{ar ? 'الواجهات جاهزة (Edge Functions + webhook بتوقيع) بس محتاجة حساب Meta Business وقوالب معتمدة وتوكن على السيرفر.' : 'Interfaces are prepared (Edge Functions + signed webhook) but need a Meta Business account, approved templates and a server-side token.'}</span></p></CardBody></Card>
    </div>
  );
}

const TONE: Record<DeliveryStatus, Tone> = { prepared: 'neutral', opened: 'info', queued: 'info', sent: 'info', delivered: 'success', read: 'success', failed: 'danger', notConfigured: 'warning', skipped: 'neutral' };
export function DeliveryRow({ d, showClient }: { d: Delivery; showClient?: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const apply = useApply(); const l = DELIVERY_LABEL[d.status]; const wa = waLinkOf(d);
  return (<div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line/60 py-2 text-xs" data-testid="delivery-row">
    <span className="num w-28 shrink-0 text-muted" dir="ltr">{fmtDate(d.createdAt, lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
    <Badge>{d.channel === 'inApp' ? (ar ? 'داخل السيستم' : 'In-app') : d.channel === 'email' ? (ar ? 'إيميل' : 'Email') : (ar ? 'واتساب' : 'WhatsApp')}{d.mode === 'manual' ? (ar ? ' · يدوي' : ' · manual') : ''}</Badge>
    <b>{(() => { const e = WA_EVENTS.find((x) => x.key === d.type); return e ? (ar ? e.ar : e.en) : d.type; })()}</b><span>{d.recipientName || '—'}</span>{showClient && <span className="text-muted">{showClient}</span>}
    <Badge tone={TONE[d.status]}>{ar ? l.ar : l.en}</Badge>
    {d.failure && <span className="text-warning" title={d.failure}>{d.status === 'notConfigured' ? (ar ? 'مفيش مزوّد إيميل متوصّل — مفيش حاجة اتبعتت' : 'No email provider connected — nothing was sent') : d.failure.slice(0, 80)}</span>}
    <span className="ms-auto flex gap-1.5">
      {wa && d.status === 'prepared' && <a href={wa} target="_blank" rel="noopener noreferrer" onClick={() => { useData.getState().applyDb(markOpened(useData.getState().db, d.id)); }} className="inline-flex h-7 items-center gap-1 rounded-btn bg-[#25D366] px-2 font-semibold text-white"><ExternalLink size={12} />{ar ? 'فتح واتساب' : 'Open WhatsApp'}</a>}
      {(d.status === 'failed' || d.status === 'notConfigured') && d.channel !== 'whatsapp' && <Button size="sm" variant="ghost" onClick={() => { apply((db) => retryDelivery(db, d.id)); toast.message(ar ? 'مفيش مزوّد إيميل متوصّل — الحالة فضلت "لم يُرسل"' : 'No provider connected — status stays "not sent"'); }}><RefreshCw size={12} />{ar ? 'إعادة المحاولة' : 'Retry'}</Button>}
    </span></div>);
}
export function HistoryTab({ clientId }: { clientId: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const db = useData((s) => s.db); const [q, setQ] = useState(''); const [ch, setCh] = useState(''); const [st, setSt] = useState('');
  const rows = deliveriesOf(db, clientId).filter((d) => (!ch || d.channel === ch) && (!st || d.status === st) && (!q || `${d.type} ${d.recipientName} ${d.body}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (<Card data-testid="portal-history"><CardHeader title={ar ? 'سجل التواصل' : 'Communication history'} sub={ar ? 'الرسائل اللي السيستم جهّزها أو عالجها بس. مش بنزامن واتساب الشخصي.' : 'Only messages the system generated or processed. Personal WhatsApp is not synced.'} />
    <CardBody><div className="mb-3 flex flex-wrap gap-2"><Input className="w-48" placeholder={ar ? 'بحث…' : 'Search…'} value={q} onChange={(e) => setQ(e.target.value)} /><Select className="w-36" value={ch} onChange={(e) => setCh(e.target.value)} aria-label="channel"><option value="">{ar ? 'كل القنوات' : 'All channels'}</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="inApp">In-app</option></Select><Select className="w-40" value={st} onChange={(e) => setSt(e.target.value)} aria-label="status"><option value="">{ar ? 'كل الحالات' : 'All statuses'}</option>{(Object.keys(DELIVERY_LABEL) as DeliveryStatus[]).map((s) => <option key={s} value={s}>{ar ? DELIVERY_LABEL[s].ar : DELIVERY_LABEL[s].en}</option>)}</Select></div>
      {rows.length === 0 ? <p className="text-sm text-muted">{ar ? 'مفيش رسائل لسه.' : 'No messages yet.'}</p> : rows.slice(0, 200).map((d) => <DeliveryRow key={d.id} d={d} />)}</CardBody></Card>);
}

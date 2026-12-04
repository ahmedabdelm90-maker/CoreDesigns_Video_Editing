import { useMemo, useState } from 'react';
import { Copy, Mail, MessageCircle, Send, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, Textarea, Field } from '@/components/ui/input';
import { useT, useCan } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { fmtDate, tx } from '@/lib/utils';
import { addFeedback, cancelRequests, decide, derivedStatus, feedbackFor, latestVersion, removePolicy, requestsOf, requiredStages, resolvePolicy, setPolicy, submitForApproval, versionsOf, type Actor } from '../approval';
import { planNotification, portalLink, prefsOf } from '../notify';
import { APPROVAL_MODES, APPROVAL_STATUS_LABEL, type ApprovalMode, type ApprovalPolicy, type Channel, type Delivery, type RevisionTask } from '../types';
import { useActor, useApply, useBrand, origin } from '../hooks';
import { DeliveryRow } from './CommTab';
import type { Rec } from '@/types';

export const hasPolicy = (db: ReturnType<typeof useData.getState>['db'], r: Rec) => resolvePolicy(db, r).source !== 'default';

export function ApprovalPanel({ r }: { r: Rec }) {
  const { lang } = useT(); const ar = lang === 'ar'; const { can } = useCan(); const by: Actor = useActor(); const apply = useApply(); const brand = useBrand(); const db = useData((s) => s.db);
  const pol = resolvePolicy(db, r); const need = requiredStages(pol.mode); const v = latestVersion(db, r.id); const reqs = requestsOf(db, r.id);
  const pendInternal = reqs.find((q) => q.stage === 'internal' && q.status === 'pending'); const pendClient = reqs.find((q) => q.stage === 'client' && q.status === 'pending');
  const status = derivedStatus(db, r); const prefs = prefsOf(db, r.clientId!); const [ch, setCh] = useState<'default' | 'whatsapp' | 'email' | 'both' | 'inApp'>('default'); const [note, setNote] = useState('');
  const link = portalLink(origin(), r.clientId!, r.id, v?.version);
  const sent = (db.deliveries as unknown as Delivery[]).filter((d) => d.relatedId === r.id && d.clientId === r.clientId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const tasks = (db.revisionTasks as unknown as RevisionTask[]).filter((t) => t.contentId === r.id); const internalFb = feedbackFor(db, r.id, 'internal');
  const clientName = String(db.clients.find((c) => c.id === r.clientId)?.name ?? ''); const canApprove = can('production', 'approve') && !['scheduled', 'published', 'analysis'].includes(String(r.stage));
  const channels = (): Channel[] | undefined => (ch === 'default' ? undefined : ch === 'both' ? ['email', 'whatsapp', 'inApp'] : ch === 'inApp' ? ['inApp'] : [ch, 'inApp']);
  const sendClient = (type: 'approvalRequest' | 'resubmitted' | 'approvalReminder', forceChannels?: Channel[]) => {
    const s = submitForApproval(db, r.id, 'client', by, { channels: forceChannels ?? channels() }); if (s.error || !s.request) { toast.error(s.error === 'No client approver is assigned.' ? (ar ? 'حدد معتمد من تبويب سياسة الموافقة الأول' : 'Assign an approver in the Approval policy tab first') : s.error === 'Internal approval is required first.' ? (ar ? 'محتاج موافقة داخلية الأول' : 'Internal approval is required first') : s.error ?? 'error'); return; }
    const isResub = type === 'approvalRequest' && reqs.some((q) => q.stage === 'client' && q.status === 'changes');
    const t = isResub ? 'resubmitted' : type; const key = type === 'approvalReminder' ? `rem:manual:${s.request.id}:${Date.now()}` : `${t}:${s.request.id}`;
    const p = planNotification(s.db, { key, type: t, clientId: r.clientId!, audience: 'client', contentId: r.id, version: s.request.version, recipients: s.request.approverIds.map((id) => ({ kind: 'contact' as const, id })), vars: { business_name: clientName, content_title: tx(r.title, lang), publishing_date: String(r.publishDate ?? ''), content_version: String(s.request.version), account_manager: by.name }, relatedKind: 'content', relatedId: r.id, link, createdBy: by.id, channelOverride: forceChannels ?? channels() }, { brand, origin: origin() });
    apply(() => p.db);
    const wa = p.deliveries.some((d) => d.channel === 'whatsapp'), em = p.deliveries.some((d) => d.channel === 'email'); const why = p.skipped.filter((x) => x.reason !== 'duplicate').map((x) => `${x.channel}: ${x.reason}`).join(', ');
    toast.success(ar ? `الطلب اتجهّز. ${wa ? 'رسالة واتساب جاهزة تفتحها من تحت. ' : ''}${em ? 'الإيميل في الطابور (مزوّد الإيميل مش متوصّل — مفيش حاجة اتبعتت). ' : ''}${why ? `اتخطّى: ${why}` : ''}` : `Request prepared. ${wa ? 'WhatsApp message is ready below. ' : ''}${em ? 'Email is queued (no provider connected — nothing was sent). ' : ''}${why ? `Skipped: ${why}` : ''}`, { duration: 8000 });
  };
  const sendInternal = () => { const s = submitForApproval(db, r.id, 'internal', by); if (s.error) toast.error(s.error); else { apply(() => s.db); toast.success(ar ? 'اتبعت للمراجعة الداخلية' : 'Sent for internal review'); } };
  const decideInternal = (decision: 'approved' | 'changes') => { if (!pendInternal) return; const d = decide(db, { requestId: pendInternal.id, decision, comment: note, confirmed: true }, by); if (d.error) toast.error(d.error); else { apply(() => d.db); setNote(''); toast.success(ar ? 'اتسجل' : 'Recorded'); } };
  const setItemMode = (m: string) => apply((d) => { const item = (d.approvalPolicies as unknown as ApprovalPolicy[]).find((p) => p.clientId === r.clientId && p.scope === 'item' && p.key === r.id); if (!m) return item ? removePolicy(d, item.id, by) : d; const base = pol.policy; return setPolicy(d, { clientId: r.clientId!, scope: 'item', key: r.id, mode: m as ApprovalMode, rule: base?.rule ?? 'primary', approverIds: base?.approverIds ?? [], primaryApproverId: base?.primaryApproverId }, by); });
  const clientOk = !need.includes('client') || status === 'clientApproved' || status === 'readyForScheduling' || status === 'scheduled' || status === 'published';
  const addInternal = () => { if (!note.trim() || !v) return; const f = addFeedback(db, { contentId: r.id, versionId: v.id, kind: 'general', text: note, visibility: 'internal', authorKind: 'team', authorId: by.id, authorName: by.name, authorRole: by.role }); if (!f.error) { apply(() => f.db); setNote(''); } };
  const L = useMemo(() => APPROVAL_STATUS_LABEL[status], [status]);
  return (
    <section className="space-y-3 rounded-card border border-line p-3" data-testid="approval-panel">
      <h3 className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase text-muted"><ShieldCheck size={13} />{ar ? 'الموافقة والمراجعة' : 'Approval & review'}<Badge tone="brand">{ar ? L.ar : L.en}</Badge>{v && <Badge>v{v.version}</Badge>}</h3>
      <p className="text-xs text-muted" data-testid="policy-line">{pol.source === 'default' ? (ar ? 'مفيش سياسة موافقة مضبوطة — السلوك القديم، مفيش إلزام.' : 'No approval policy set — legacy behaviour, nothing enforced.') : `${ar ? 'السياسة' : 'Policy'}: ${(() => { const m = APPROVAL_MODES.find((x) => x.value === pol.mode)!; return ar ? m.ar : m.en; })()} (${pol.source})`}</p>
      {canApprove && <Field label={ar ? 'سياسة خاصة بالمحتوى ده' : 'Policy for this item'}><Select value={(db.approvalPolicies as unknown as ApprovalPolicy[]).find((p) => p.clientId === r.clientId && p.scope === 'item' && p.key === r.id)?.mode ?? ''} onChange={(e) => setItemMode(e.target.value)} aria-label="item policy"><option value="">{ar ? 'زي الافتراضي' : 'Inherit'}</option>{APPROVAL_MODES.map((m) => <option key={m.value} value={m.value}>{ar ? m.ar : m.en}</option>)}</Select></Field>}
      {pendInternal && canApprove && <div className="space-y-2 rounded-btn bg-surface2 p-2"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={ar ? 'ملاحظة (إلزامية عند طلب التعديل)' : 'Note (required for changes)'} /><div className="flex gap-2"><Button size="sm" onClick={() => decideInternal('approved')}>{ar ? 'اعتماد داخلي' : 'Approve internally'}</Button><Button size="sm" variant="outline" disabled={!note.trim()} onClick={() => decideInternal('changes')}>{ar ? 'طلب تعديل داخلي' : 'Request changes'}</Button></div></div>}
      {need.includes('internal') && !pendInternal && canApprove && <Button size="sm" variant="outline" onClick={sendInternal}><Send size={13} />{ar ? 'إرسال للمراجعة الداخلية' : 'Send for internal review'}</Button>}
      {need.includes('client') && canApprove && (<div className="space-y-2">
        <div className="flex flex-wrap items-end gap-2"><Field label={ar ? 'قناة الإرسال' : 'Send via'}><Select value={ch} onChange={(e) => setCh(e.target.value as typeof ch)} aria-label="send channel" data-testid="send-channel"><option value="default">{ar ? `افتراضي العميل (${prefs.channel})` : `Client default (${prefs.channel})`}</option><option value="email">{ar ? 'البريد الإلكتروني' : 'Email'}</option><option value="whatsapp">{ar ? 'واتساب' : 'WhatsApp'}</option><option value="both">{ar ? 'القناتين' : 'Both'}</option><option value="inApp">{ar ? 'داخل السيستم فقط' : 'In-app only'}</option></Select></Field></div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" onClick={() => sendClient('approvalRequest', ['whatsapp', 'inApp'])} data-testid="send-wa"><MessageCircle size={13} className="text-[#25D366]" />{ar ? 'إرسال للمراجعة عبر الواتساب' : 'Send for review via WhatsApp'}</Button>
          <Button size="sm" variant="outline" onClick={() => sendClient('approvalRequest', ['email', 'inApp'])} data-testid="send-email"><Mail size={13} />{ar ? 'إرسال للمراجعة عبر البريد الإلكتروني' : 'Send for review via email'}</Button>
          <Button size="sm" variant="outline" onClick={() => sendClient('approvalRequest', ['email', 'whatsapp', 'inApp'])}>{ar ? 'إرسال عبر القناتين' : 'Send via both'}</Button>
          <Button size="sm" variant="ghost" onClick={() => sendClient('approvalRequest')}><Send size={13} />{ar ? 'إرسال بالإعداد المحدد' : 'Send with selected setting'}</Button>
          {pendClient && <Button size="sm" variant="ghost" onClick={() => sendClient('approvalReminder')}>{ar ? 'إعادة إرسال التذكير' : 'Resend reminder'}</Button>}
          <Button size="sm" variant="ghost" onClick={() => { void navigator.clipboard?.writeText(link); toast.success(ar ? 'اتنسخ — الرابط بيطلب تسجيل دخول' : 'Copied — the link requires sign-in'); }}><Copy size={13} />{ar ? 'نسخ رابط المراجعة' : 'Copy review link'}</Button>
          {pendClient && <Button size="sm" variant="ghost" className="text-danger" onClick={() => apply((d) => cancelRequests(d, r.id, by))}>{ar ? 'إلغاء الطلب' : 'Cancel request'}</Button>}</div>
        <p className="text-xs text-muted">{ar ? 'استلام الرسالة أو فتحها مش موافقة — الموافقة بتتم جوه مساحة العميل بعد تسجيل الدخول.' : 'Receiving or opening a message is not approval — approval happens inside the portal after sign-in.'}</p></div>)}
      {clientOk && need.length > 0 && !r.readyForScheduling && canApprove && !['scheduled', 'published'].includes(String(r.stage)) && <Button size="sm" onClick={() => { apply((d) => ({ ...d, content: d.content.map((x) => (x.id === r.id ? { ...x, readyForScheduling: true } : x)) } as typeof d)); toast.success(ar ? 'جاهز للجدولة' : 'Marked ready for scheduling'); }}>{ar ? 'جاهز للجدولة' : 'Mark ready for scheduling'}</Button>}
      {sent.length > 0 && <div data-testid="panel-deliveries">{sent.map((d) => <DeliveryRow key={d.id} d={d} />)}</div>}
      {tasks.length > 0 && <div className="text-xs"><b>{ar ? 'مهام التعديل' : 'Revision tasks'}</b>{tasks.map((t) => <p key={t.id}>• {t.title} <Badge>{t.status}</Badge></p>)}</div>}
      {canApprove && <div className="space-y-1.5 text-xs"><b>{ar ? 'ملاحظات داخلية (مش بتظهر للعميل)' : 'Internal notes (never shown to the client)'}</b>{internalFb.map((f) => <p key={f.id} className="rounded-btn bg-surface2 p-1.5">{f.authorName}: {f.text} <span className="text-muted">v{f.version}</span></p>)}{!pendInternal && <div className="flex gap-2"><Textarea rows={1} value={note} onChange={(e) => setNote(e.target.value)} /><Button size="sm" variant="outline" onClick={addInternal} disabled={!note.trim()}>{ar ? 'إضافة' : 'Add'}</Button></div>}</div>}
      {versionsOf(db, r.id).length > 0 && <p className="text-xs text-muted">{versionsOf(db, r.id).map((x) => `v${x.version} (${fmtDate(x.submittedAt, lang)})`).join(' · ')}</p>}
    </section>
  );
}

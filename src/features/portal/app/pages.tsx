import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { fmtDate, fmtMoney, fmtNum, today, tx } from '@/lib/utils';
import { WhatsAppButton } from '@/features/communication/WhatsAppButton';
import { canSee, SECTIONS } from '../sections';
import { derivedStatus } from '../approval';
import { markRead, prefsOf } from '../notify';
import { APPROVAL_STATUS_LABEL, CHANNEL_CHOICES, type ApprovalRequest, type Delivery } from '../types';
import type { PortalView } from '../access';
import type { PortalSession } from '../types';
import { useApply } from '../hooks';
import type { Rec } from '@/types';

const useAr = () => useUI((s) => s.lang) === 'ar';
export const statusBadge = (s: ReturnType<typeof derivedStatus>, ar: boolean) => { const l = APPROVAL_STATUS_LABEL[s]; const tone = s === 'clientApproved' || s === 'readyForScheduling' || s === 'published' || s === 'scheduled' ? 'success' : s === 'awaitingClient' || s === 'resubmitted' ? 'warning' : s === 'clientChangesRequested' || s === 'internalChangesRequested' ? 'danger' : 'neutral'; return <Badge tone={tone}>{ar ? l.ar : l.en}</Badge>; };
const NA = 'N/A';

/** Only content the portal view already exposes; returns the full record for status derivation (status is not confidential). */
function useVisibleContent(view: PortalView) { const db = useData((s) => s.db); return useMemo(() => view.contents.map((c) => ({ pub: c, rec: db.content.find((x) => x.id === c.id)! })).filter((x) => x.rec), [view.contents, db.content]); }
export const pendingClientRequests = (db: ReturnType<typeof useData.getState>['db'], clientId: string): ApprovalRequest[] => (db.approvalRequests as unknown as ApprovalRequest[]).filter((r) => r.clientId === clientId && r.stage === 'client' && r.status === 'pending');

export function OverviewPage({ view, session }: { view: PortalView; session: PortalSession }) {
  const ar = useAr(); const db = useData((s) => s.db); const lang = useUI((s) => s.lang); const st = view.settings; const items = useVisibleContent(view); const month = today().slice(0, 7);
  const pend = pendingClientRequests(db, view.clientId).filter((r) => session.mode === 'preview' || r.approverIds.includes(session.contactId ?? ''));
  const thisMonth = items.filter((x) => String(x.rec.publishDate ?? '').startsWith(month)); const counts: Record<string, number> = {}; thisMonth.forEach((x) => { const s = derivedStatus(db, x.rec); counts[s] = (counts[s] ?? 0) + 1; });
  const camps = canSee(st, 'performance') ? db.campaigns.filter((c) => c.clientId === view.clientId) : [];
  const svcs = canSee(st, 'deliverables') ? db.clientServices.filter((s) => s.clientId === view.clientId) : [];
  const reports = canSee(st, 'reports') ? db.reports.filter((r) => r.clientId === view.clientId).slice(0, 4) : [];
  const am = view.settings.accountManagerId ? db.team.find((t) => t.id === view.settings.accountManagerId) : undefined; const wa = prefsOf(db, view.clientId).accountManagerWhatsApp;
  return (
    <div className="space-y-4" data-testid="portal-overview">
      {pend.length > 0 && <Card className="border-warning/60"><CardBody className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-semibold" data-testid="pending-banner">{ar ? `عندك ${pend.length} محتوى بانتظار موافقتك` : `${pend.length} item(s) are waiting for your approval`}</p><Link to={`/portal/${view.clientId}/approvals`}><Button size="sm">{ar ? 'مراجعة المحتوى' : 'Review content'}</Button></Link></CardBody></Card>}
      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardHeader title={ar ? 'نظرة على محتوى الشهر' : 'This month’s content'} sub={month} /><CardBody className="space-y-1.5 text-sm">{thisMonth.length === 0 ? <p className="text-muted">{ar ? 'مفيش محتوى مجدول الشهر ده.' : 'No content planned this month.'}</p> : Object.entries(counts).map(([k, n]) => <div key={k} className="flex justify-between"><span>{ar ? APPROVAL_STATUS_LABEL[k as keyof typeof APPROVAL_STATUS_LABEL].ar : APPROVAL_STATUS_LABEL[k as keyof typeof APPROVAL_STATUS_LABEL].en}</span><b className="num">{fmtNum(n, lang)}</b></div>)}</CardBody></Card>
        <Card><CardHeader title={ar ? 'تواصل معنا' : 'Contact us'} /><CardBody className="space-y-2 text-sm">{am && <p>{ar ? 'مدير الحساب' : 'Account manager'}: <b>{typeof am.name === 'string' ? am.name : am.name?.[lang]}</b></p>}
          {wa ? <WhatsAppButton phone={wa} message={ar ? `مرحبًا، أنا من فريق ${String(db.clients.find((c) => c.id === view.clientId)?.name ?? '')} وعايز أتواصل بخصوص مساحة العمل.` : 'Hello, I would like to get in touch about our workspace.'} clientId={view.clientId} relatedKind="portal" type="portalContact" label={ar ? 'تواصل مع مدير الحساب' : 'Contact account manager'} size="md" variant="secondary" /> : <p className="text-muted">{ar ? 'رقم واتساب مدير الحساب لسه متضبطش.' : 'The account-manager WhatsApp number is not set yet.'}</p>}</CardBody></Card>
      </div>
      {canSee(st, 'performance') && <Card data-testid="portal-performance"><CardHeader title={ar ? 'أداء الحملات' : 'Campaign performance'} sub={ar ? 'الأرقام مُدخلة يدويًا في STRATEGY OS — مش متزامنة من منصة إعلانية. القيمة الناقصة = غير متاح.' : 'Figures are entered manually in STRATEGY OS — not synced from an ad platform. Missing = N/A.'} /><CardBody className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-start text-xs text-muted"><th className="p-1.5 text-start">{ar ? 'الحملة' : 'Campaign'}</th><th className="text-start">{ar ? 'الفترة' : 'Period'}</th><th className="text-start">{ar ? 'الإنفاق' : 'Spend'}</th><th className="text-start">{ar ? 'ليدز' : 'Leads'}</th><th className="text-start">{ar ? 'الإيراد' : 'Revenue'}</th></tr></thead><tbody>{camps.length === 0 ? <tr><td colSpan={5} className="p-2 text-muted">{NA}</td></tr> : camps.map((c) => <tr key={c.id} className="border-t border-line/60"><td className="p-1.5">{tx(c.name, lang)}</td><td className="num" dir="ltr">{c.startDate ? `${c.startDate} → ${c.endDate ?? NA}` : NA}</td><td className="num">{c.a_spend == null ? NA : fmtMoney(c.a_spend, lang)}</td><td className="num">{c.a_leads == null ? NA : fmtNum(c.a_leads, lang)}</td><td className="num">{c.a_revenue == null ? NA : fmtMoney(c.a_revenue, lang)}</td></tr>)}</tbody></table></CardBody></Card>}
      {canSee(st, 'deliverables') && <Card><CardHeader title={ar ? 'مخرجات الخدمات المتفق عليها' : 'Agreed service deliverables'} /><CardBody className="space-y-1 text-sm">{svcs.length === 0 ? <p className="text-muted">{NA}</p> : svcs.map((s) => <div key={s.id}>• {tx(s.name, lang)}</div>)}</CardBody></Card>}
      {reports.length > 0 && <Card><CardHeader title={ar ? 'تقارير' : 'Reports'} /><CardBody className="space-y-1 text-sm">{reports.map((r) => <div key={r.id} className="flex justify-between"><span>{tx(r.title ?? r.name, lang)}</span><span className="num text-muted">{r.period ?? r.createdAt?.slice(0, 10)}</span></div>)}</CardBody></Card>}
      {view.nav.length <= 2 && <p className="text-sm text-muted">{ar ? 'مدير حسابك لسه ما فتحش أقسام تانية.' : 'Your account manager has not shared other sections yet.'}</p>}
    </div>
  );
}

const planTitle = (r: Rec, lang: 'ar' | 'en') => tx(r.title ?? r.name ?? r.overview ?? r.id, lang);
export function PlanPage({ view }: { view: PortalView }) {
  const ar = useAr(); const lang = useUI((s) => s.lang); const db = useData((s) => s.db); const st = view.settings; const cid = view.clientId;
  const groups: { key: (typeof SECTIONS)[number]['key']; rows: Rec[] }[] = [
    { key: 'businessStrategy', rows: db.businessProfiles.filter((r) => r.clientId === cid) }, { key: 'products', rows: db.offers.filter((r) => r.clientId === cid) }, { key: 'audience', rows: db.audiences.filter((r) => r.clientId === cid) }, { key: 'competitors', rows: db.competitors.filter((r) => r.clientId === cid) },
    { key: 'annual', rows: db.plans.filter((r) => r.clientId === cid && r.level === 'annual') }, { key: 'quarterly', rows: db.plans.filter((r) => r.clientId === cid && r.level === 'quarterly') }, { key: 'monthly', rows: db.plans.filter((r) => r.clientId === cid && r.level === 'monthly') },
    { key: 'social', rows: db.socialPlans.filter((r) => r.clientId === cid) }, { key: 'creative', rows: db.concepts.filter((r) => r.clientId === cid) },
  ];
  const shown = groups.filter((g) => canSee(st, g.key));
  return (<div className="space-y-4" data-testid="portal-plan">{shown.length === 0 ? <p className="text-sm text-muted">{ar ? 'مفيش أقسام خطة مشتركة.' : 'No plan sections shared.'}</p> : shown.map((g) => { const s = SECTIONS.find((x) => x.key === g.key)!; return <Card key={g.key}><CardHeader title={ar ? s.ar : s.en} /><CardBody className="space-y-1 text-sm">{g.rows.length === 0 ? <p className="text-muted">{NA}</p> : g.rows.map((r) => <div key={r.id}>• {planTitle(r, lang)}</div>)}</CardBody></Card>; })}</div>);
}

export function CalendarPage({ view }: { view: PortalView }) {
  const ar = useAr(); const lang = useUI((s) => s.lang); const db = useData((s) => s.db); const items = useVisibleContent(view); const [pf, setPf] = useState('');
  const platforms = [...new Set(items.map((x) => String(x.rec.platform ?? '')).filter(Boolean))];
  const rows = items.filter((x) => !pf || x.rec.platform === pf).sort((a, b) => String(a.rec.publishDate ?? '9').localeCompare(String(b.rec.publishDate ?? '9')));
  return (<Card data-testid="portal-calendar"><CardHeader title={ar ? 'تقويم المحتوى' : 'Content calendar'} sub={ar ? 'الحالة "مجدول" معناها مجدول داخل STRATEGY OS، مش إن المنصة قبلت البوست.' : '"Scheduled" means planned inside STRATEGY OS, not accepted by the platform.'} action={<Select className="w-36" value={pf} onChange={(e) => setPf(e.target.value)} aria-label="platform"><option value="">{ar ? 'كل المنصات' : 'All platforms'}</option>{platforms.map((p) => <option key={p}>{p}</option>)}</Select>} />
    <CardBody className="space-y-1">{rows.length === 0 ? <p className="text-sm text-muted">{NA}</p> : rows.map(({ pub, rec }) => <div key={rec.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line/60 py-2 text-sm"><span className="num w-24 text-xs text-muted" dir="ltr">{rec.publishDate ? fmtDate(String(rec.publishDate), lang) : NA}</span><span className="min-w-0 flex-1 truncate font-medium">{tx(pub.title as string, lang)}</span><Badge>{String(rec.platform ?? '')}</Badge>{statusBadge(derivedStatus(db, rec), ar)}</div>)}</CardBody></Card>);
}

export function ProgressPage({ view }: { view: PortalView }) {
  const ar = useAr(); const lang = useUI((s) => s.lang); const db = useData((s) => s.db); const items = useVisibleContent(view);
  const svcs = db.clientServices.filter((s) => s.clientId === view.clientId); const done = items.filter((x) => ['scheduled', 'published'].includes(derivedStatus(db, x.rec))).length;
  return (<div className="space-y-4" data-testid="portal-progress"><Card><CardHeader title={ar ? 'الخدمات المتفق عليها' : 'Agreed services'} /><CardBody className="space-y-1 text-sm">{svcs.length === 0 ? <p className="text-muted">{NA}</p> : svcs.map((s) => <div key={s.id}>• {tx(s.name, lang)}</div>)}</CardBody></Card>
    <Card><CardHeader title={ar ? 'تقدم المحتوى' : 'Content progress'} sub={ar ? 'محسوب من حالات المحتوى الفعلية.' : 'Computed from actual content statuses.'} /><CardBody className="text-sm">{items.length === 0 ? <p className="text-muted">{NA}</p> : <p><b className="num">{fmtNum(done, lang)}</b> / <span className="num">{fmtNum(items.length, lang)}</span> {ar ? 'مجدول أو منشور' : 'scheduled or published'}</p>}</CardBody></Card></div>);
}
export function ReportsPage({ view }: { view: PortalView }) {
  const ar = useAr(); const lang = useUI((s) => s.lang); const db = useData((s) => s.db); const rows = canSee(view.settings, 'reports') ? db.reports.filter((r) => r.clientId === view.clientId) : [];
  return (<Card data-testid="portal-reports"><CardHeader title={ar ? 'تقارير الأداء' : 'Performance reports'} /><CardBody className="space-y-1.5 text-sm">{rows.length === 0 ? <p className="text-muted">{ar ? 'مفيش تقارير مشتركة لسه.' : 'No reports shared yet.'}</p> : rows.map((r) => <div key={r.id} className="flex justify-between gap-2"><span>{tx(r.title ?? r.name, lang)}</span><span className="num text-muted">{r.period ?? r.createdAt?.slice(0, 10)}</span></div>)}</CardBody></Card>);
}
export function DocumentsPage({ view }: { view: PortalView }) {
  const ar = useAr(); const lang = useUI((s) => s.lang); const db = useData((s) => s.db); const st = view.settings; const cid = view.clientId;
  const contracts = canSee(st, 'contracts') ? db.contracts.filter((c) => c.clientId === cid && ['approved', 'sent', 'awaiting', 'signed', 'active', 'expiring'].includes(String(c.status))) : [];
  const assets = canSee(st, 'assets') ? db.assets.filter((a) => a.clientId === cid) : [];
  return (<div className="space-y-4" data-testid="portal-documents">{canSee(st, 'contracts') && <Card><CardHeader title={ar ? 'العقود' : 'Contracts'} /><CardBody className="space-y-1 text-sm">{contracts.length === 0 ? <p className="text-muted">{NA}</p> : contracts.map((c) => <div key={c.id} className="flex justify-between"><span>{String(c.ref)}</span><Badge>{String(c.status)}</Badge></div>)}</CardBody></Card>}
    {canSee(st, 'assets') && <Card><CardHeader title={ar ? 'أصول المحتوى' : 'Content assets'} /><CardBody className="space-y-1 text-sm">{assets.length === 0 ? <p className="text-muted">{NA}</p> : assets.map((a) => <div key={a.id}>• {tx(a.name ?? a.title, lang)}</div>)}</CardBody></Card>}
    {canSee(st, 'documents') && <Card><CardHeader title={ar ? 'مستندات مشتركة' : 'Shared documents'} /><CardBody className="text-sm text-muted">{ar ? 'مفيش مستندات مشتركة لسه.' : 'No shared documents yet.'}</CardBody></Card>}</div>);
}

const CATS: Record<string, [string, string]> = { approvalRequest: ['Approvals', 'موافقات'], resubmitted: ['Approvals', 'موافقات'], approvalReminder: ['Approvals', 'موافقات'], monthlyReport: ['Reports', 'تقارير'], sharedDocument: ['Documents', 'مستندات'], portalInvitation: ['Account', 'الحساب'] };
export function NotificationsPage({ view, session }: { view: PortalView; session: PortalSession }) {
  const ar = useAr(); const db = useData((s) => s.db); const apply = useApply(); const upd = useData((s) => s.update); const [cat, setCat] = useState('');
  const mine = (db.deliveries as unknown as Delivery[]).filter((d) => d.clientId === view.clientId && d.channel === 'inApp' && d.audience === 'client' && (session.mode === 'preview' || d.recipientId === session.contactId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter((d) => !cat || (CATS[d.type]?.[0] ?? 'Other') === cat);
  const me = session.contactId ? db.clientContacts.find((c) => c.id === session.contactId) : undefined;
  return (<div className="space-y-4" data-testid="portal-notifications"><Card><CardHeader title={ar ? 'الإشعارات' : 'Notifications'} action={<div className="flex gap-2"><Select className="w-32" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="category"><option value="">{ar ? 'الكل' : 'All'}</option>{['Approvals', 'Reports', 'Documents', 'Account', 'Other'].map((c) => <option key={c}>{c}</option>)}</Select><Button size="sm" variant="outline" disabled={session.mode === 'preview'} onClick={() => apply((d) => markRead(d, mine.map((x) => x.id)))}>{ar ? 'تعليم الكل كمقروء' : 'Mark all read'}</Button></div>} />
    <CardBody className="space-y-1">{mine.length === 0 ? <p className="text-sm text-muted">{ar ? 'مفيش إشعارات.' : 'No notifications.'}</p> : mine.map((d) => <div key={d.id} className={`flex flex-wrap items-center gap-2 border-b border-line/60 py-2 text-sm ${d.read ? 'opacity-70' : ''}`}>{!d.read && <span className="size-2 rounded-full bg-brand" aria-label="unread" />}<span className="min-w-0 flex-1">{d.body}</span><span className="num text-xs text-muted">{fmtDate(d.createdAt, ar ? 'ar' : 'en', { day: 'numeric', month: 'short' })}</span>{d.link && <Link className="text-xs text-brand underline" to={d.link.replace(/^https?:\/\/[^/]+/, '')} onClick={() => session.mode !== 'preview' && apply((x) => markRead(x, [d.id]))}>{ar ? 'فتح' : 'Open'}</Link>}{!d.read && session.mode !== 'preview' && <Button size="sm" variant="ghost" onClick={() => apply((x) => markRead(x, [d.id]))}>{ar ? 'مقروء' : 'Read'}</Button>}</div>)}</CardBody></Card>
    {me && <Card><CardHeader title={ar ? 'تفضيلات الإشعارات' : 'Notification preferences'} sub={ar ? 'إشعارات الأمان والحساب إجبارية ومنفصلة.' : 'Account-security notices are mandatory and separate.'} /><CardBody className="flex flex-wrap items-center gap-3 text-sm"><MessageCircle size={14} /><Select className="w-64" value={String(me.commChannel ?? '')} onChange={(e) => upd('clientContacts', me.id, { commChannel: e.target.value || undefined })} aria-label="channel"><option value="">{ar ? 'زي إعداد الحساب' : 'Account default'}</option>{CHANNEL_CHOICES.map((c) => <option key={c.value} value={c.value}>{ar ? c.ar : c.en}</option>)}</Select></CardBody></Card>}</div>);
}

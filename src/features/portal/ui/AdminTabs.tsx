import { useMemo, useState } from 'react';
import { Info, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/misc';
import { Field, Input, Select } from '@/components/ui/input';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { fmtDate, tx } from '@/lib/utils';
import { SECTIONS, ALWAYS_PRIVATE, type SectionKey } from '../sections';
import { savePortalSettings, settingsOf } from '../access';
import { resolvePolicy, setPolicy, removePolicy, reassignApprovers } from '../approval';
import { APPROVAL_MODES, APPROVER_RULES, type ApprovalMode, type ApprovalPolicy, type ApproverRule, type ActivityLogEntry } from '../types';
import { useActor, useApply } from '../hooks';

export function SectionsTab({ clientId }: { clientId: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const by = useActor(); const apply = useApply(); const db = useData((s) => s.db); const st = settingsOf(db, clientId);
  const set = (keys: SectionKey[], shareBrief = st.shareBrief) => apply((d) => savePortalSettings(d, { ...st, sections: keys, shareBrief }, by));
  const toggle = (k: SectionKey) => set(st.sections.includes(k) ? st.sections.filter((x) => x !== k) : [...st.sections, k]);
  const acct = db.team.filter((t) => ['accountManager', 'director', 'admin'].includes(String(t.role)));
  return (
    <div className="space-y-4" data-testid="portal-sections">
      <Card><CardHeader title={ar ? 'تحديد الأقسام المتاحة للعميل' : 'Sections available to the client'} sub={ar ? 'كل قسم مقفول لحد ما تفتحه. العميل بيشوف الأقسام المفتوحة بس.' : 'Every section is closed until you open it. The client only sees open sections.'} action={<div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => set([])}>{ar ? 'قفل الكل' : 'Close all'}</Button><Button size="sm" variant="outline" onClick={() => set(['calendar', 'approvals'])}>{ar ? 'التقويم والموافقات بس' : 'Calendar + approvals only'}</Button></div>} />
        <CardBody className="grid gap-2 sm:grid-cols-2">{SECTIONS.map((s) => { const on = st.sections.includes(s.key); return (
          <label key={s.key} className="flex cursor-pointer items-center justify-between gap-3 rounded-btn border border-line p-2.5 text-sm" data-testid={`sec-${s.key}`}><span>{ar ? s.ar : s.en}</span><span className="flex items-center gap-2"><Badge tone={on ? 'success' : 'neutral'}>{on ? (ar ? 'ظاهر' : 'Visible') : (ar ? 'خاص' : 'Private')}</Badge><Switch checked={on} onChange={() => toggle(s.key)} label={ar ? s.ar : s.en} /></span></label>); })}</CardBody></Card>
      <Card><CardBody className="space-y-3">
        <label className="flex items-center justify-between gap-3 text-sm"><span>{ar ? 'مشاركة تفاصيل البريف مع المحتوى (حقل brief)' : 'Share the content brief field with each item'}<span className="block text-xs text-muted">{ar ? 'افتراضيًا مقفول.' : 'Off by default.'}</span></span><Switch checked={st.shareBrief} onChange={(v) => set(st.sections, v)} label="brief" /></label>
        <div className="grid gap-3 sm:grid-cols-2"><Field label={ar ? 'مدير الحساب المسؤول' : 'Assigned account manager'}><Select value={st.accountManagerId ?? ''} onChange={(e) => apply((d) => savePortalSettings(d, { ...st, accountManagerId: e.target.value || undefined }, by))}><option value="">—</option>{acct.map((t) => <option key={t.id} value={t.id}>{typeof t.name === 'string' ? t.name : t.name?.[lang]}</option>)}</Select></Field></div>
      </CardBody></Card>
      <Card><CardHeader title={<span className="flex items-center gap-2"><Lock size={15} />{ar ? 'خاص دايمًا (مش بيظهر للعميل أبدًا)' : 'Always private (never shown to clients)'}</span>} /><CardBody className="flex flex-wrap gap-1.5">{ALWAYS_PRIVATE.map((x) => <Badge key={x}>{x}</Badge>)}</CardBody></Card>
    </div>
  );
}

const scopeLabel = (s: string, ar: boolean) => (s === 'client' ? (ar ? 'العميل (الافتراضي)' : 'Client (default)') : s === 'platform' ? (ar ? 'منصة' : 'Platform') : s === 'format' ? (ar ? 'نوع محتوى' : 'Content type') : ar ? 'عنصر' : 'Item');
export function ApprovalTab({ clientId }: { clientId: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const by = useActor(); const apply = useApply(); const db = useData((s) => s.db);
  const policies = (db.approvalPolicies as unknown as ApprovalPolicy[]).filter((p) => p.clientId === clientId); const base = policies.find((p) => p.scope === 'client');
  const contacts = db.clientContacts.filter((c) => c.clientId === clientId);
  const [nw, setNw] = useState<{ scope: 'platform' | 'format' | 'item'; key: string; mode: ApprovalMode }>({ scope: 'platform', key: 'instagram', mode: 'client' });
  const items = db.content.filter((c) => c.clientId === clientId);
  const save = (p: Partial<ApprovalPolicy> & Pick<ApprovalPolicy, 'scope'>) => apply((d) => setPolicy(d, { clientId, mode: 'internal', rule: 'primary', approverIds: [], ...base, ...p } as ApprovalPolicy, by));
  const effective = useMemo(() => items.slice(0, 8).map((c) => ({ c, r: resolvePolicy(db, c) })), [db, items]);
  const modeLabel = (m: ApprovalMode) => { const x = APPROVAL_MODES.find((y) => y.value === m)!; return ar ? x.ar : x.en; };
  const toggleApprover = (id: string) => { const cur = base?.approverIds ?? []; const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]; if (base) apply((d) => reassignApprovers(d, base.id, next, next.includes(base.primaryApproverId ?? '') ? base.primaryApproverId : next[0], by)); else save({ scope: 'client', approverIds: next, primaryApproverId: next[0] }); };
  return (
    <div className="space-y-4" data-testid="portal-approval">
      <Card><CardHeader title={ar ? 'سياسة الموافقة الافتراضية للعميل' : 'Default approval policy'} sub={ar ? 'بتتطبق على أي محتوى مفيش له سياسة أدق. من غير سياسة = السلوك القديم من غير إلزام.' : 'Applies to any content with no more specific policy. No policy = legacy behaviour, nothing enforced.'} />
        <CardBody className="grid gap-3 sm:grid-cols-2">
          <Field label={ar ? 'نمط الموافقة' : 'Approval mode'}><Select value={base?.mode ?? ''} onChange={(e) => save({ scope: 'client', mode: e.target.value as ApprovalMode })} data-testid="policy-mode"><option value="" disabled>{ar ? 'غير مضبوط' : 'Not set'}</option>{APPROVAL_MODES.map((m) => <option key={m.value} value={m.value}>{ar ? m.ar : m.en}</option>)}</Select></Field>
          <Field label={ar ? 'قاعدة المعتمدين' : 'Approver rule'}><Select value={base?.rule ?? 'primary'} onChange={(e) => save({ scope: 'client', rule: e.target.value as ApproverRule })}>{APPROVER_RULES.map((m) => <option key={m.value} value={m.value}>{ar ? m.ar : m.en}</option>)}</Select></Field>
          <div className="sm:col-span-2"><p className="mb-1.5 text-xs font-medium text-muted">{ar ? 'المعتمدون (جهات اتصال العميل)' : 'Approvers (client contacts)'}</p>
            <div className="space-y-1.5">{contacts.length === 0 && <p className="text-sm text-muted">{ar ? 'أضف جهات اتصال من تبويب الوصول.' : 'Add contacts from the Access tab.'}</p>}{contacts.map((c) => { const on = !!base?.approverIds.includes(c.id); return (<div key={c.id} className="flex items-center justify-between gap-2 rounded-btn border border-line p-2 text-sm"><span>{c.fullName}</span><span className="flex items-center gap-2">{on && (base?.primaryApproverId === c.id ? <Badge tone="brand">{ar ? 'أساسي' : 'Primary'}</Badge> : <Button size="sm" variant="ghost" onClick={() => base && apply((d) => reassignApprovers(d, base.id, base.approverIds, c.id, by))}>{ar ? 'اجعله أساسي' : 'Make primary'}</Button>)}<Switch checked={on} onChange={() => toggleApprover(c.id)} label={String(c.fullName)} /></span></div>); })}</div>
            <p className="mt-1 text-xs text-muted">{ar ? 'تغيير المعتمد بيتسجل، وطلبات الموافقة القديمة بتحتفظ بالمعتمدين اللي اتبعتلهم.' : 'Reassignments are logged; older requests keep the approvers they were sent to.'}</p></div>
        </CardBody></Card>
      <Card><CardHeader title={ar ? 'سياسات أدق (تغلب الافتراضية)' : 'More specific policies (override the default)'} sub={ar ? 'الأولوية: عنصر ← نوع محتوى ← منصة ← العميل.' : 'Precedence: item → content type → platform → client.'} />
        <CardBody className="space-y-2">{policies.filter((p) => p.scope !== 'client').map((p) => <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-btn border border-line p-2 text-sm"><span><Badge>{scopeLabel(p.scope, ar)}</Badge> <b className="ms-1">{p.key}</b> — {modeLabel(p.mode)}</span><Button size="sm" variant="ghost" onClick={() => apply((d) => removePolicy(d, p.id, by))}>{ar ? 'حذف' : 'Remove'}</Button></div>)}
          <div className="flex flex-wrap items-end gap-2">
            <Field label={ar ? 'المستوى' : 'Level'}><Select value={nw.scope} onChange={(e) => setNw({ ...nw, scope: e.target.value as 'platform', key: e.target.value === 'platform' ? 'instagram' : e.target.value === 'format' ? 'reel' : items[0]?.id ?? '' })}><option value="platform">{scopeLabel('platform', ar)}</option><option value="format">{scopeLabel('format', ar)}</option><option value="item">{scopeLabel('item', ar)}</option></Select></Field>
            <Field label={ar ? 'المفتاح' : 'Key'}>{nw.scope === 'item' ? <Select value={nw.key} onChange={(e) => setNw({ ...nw, key: e.target.value })}>{items.map((c) => <option key={c.id} value={c.id}>{tx(c.title ?? c.id, lang)}</option>)}</Select> : <Input value={nw.key} onChange={(e) => setNw({ ...nw, key: e.target.value })} dir="ltr" />}</Field>
            <Field label={ar ? 'النمط' : 'Mode'}><Select value={nw.mode} onChange={(e) => setNw({ ...nw, mode: e.target.value as ApprovalMode })}>{APPROVAL_MODES.map((m) => <option key={m.value} value={m.value}>{ar ? m.ar : m.en}</option>)}</Select></Field>
            <Button onClick={() => { if (!nw.key) return; save({ scope: nw.scope, key: nw.key, mode: nw.mode }); toast.success(ar ? 'اتحفظت' : 'Saved'); }}>{ar ? 'إضافة سياسة' : 'Add policy'}</Button></div></CardBody></Card>
      {effective.length > 0 && <Card><CardHeader title={ar ? 'السياسة الفعلية على المحتوى' : 'Effective policy per item'} /><CardBody className="space-y-1 text-sm">{effective.map(({ c, r }) => <div key={c.id} className="flex justify-between gap-2"><span className="truncate">{tx(c.title ?? c.id, lang)}</span><span className="shrink-0 text-xs text-muted">{r.source === 'default' ? (ar ? 'من غير سياسة (قديم)' : 'No policy (legacy)') : `${scopeLabel(r.source, ar)} · ${modeLabel(r.mode)}`}</span></div>)}</CardBody></Card>}
    </div>
  );
}

export function ActivityTab({ clientId }: { clientId: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const db = useData((s) => s.db); const [q, setQ] = useState('');
  const rows = (db.clientActivityLogs as unknown as ActivityLogEntry[]).filter((l) => l.clientId === clientId && (!q || `${l.action} ${l.actorName} ${l.note ?? ''}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.at.localeCompare(a.at));
  return (<Card data-testid="portal-activity"><CardHeader title={ar ? 'سجل نشاط العميل' : 'Client activity log'} sub={ar ? 'بيتحفظ حتى لو جهة الاتصال فقدت الوصول.' : 'Preserved even if a contact loses access.'} action={<Input className="w-44" placeholder={ar ? 'بحث…' : 'Search…'} value={q} onChange={(e) => setQ(e.target.value)} />} />
    <CardBody className="space-y-1.5">{rows.length === 0 ? <p className="flex items-center gap-2 text-sm text-muted"><Info size={14} />{ar ? 'مفيش نشاط لسه.' : 'No activity yet.'}</p> : rows.slice(0, 200).map((l) => <div key={l.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line/60 py-1.5 text-xs"><span className="num text-muted" dir="ltr">{fmtDate(l.at, lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span><b dir="ltr">{l.action}</b><span>{l.actorName} <span className="text-muted">({l.actorRole})</span></span>{l.version ? <span className="text-muted">v{l.version}</span> : null}{(l.from || l.to) && <span className="text-muted" dir="ltr">{l.from} → {l.to}</span>}{l.note && <span className="text-muted">{l.note}</span>}</div>)}</CardBody></Card>);
}

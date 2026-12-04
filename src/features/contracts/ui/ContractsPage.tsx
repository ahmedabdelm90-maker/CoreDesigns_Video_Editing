import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Copy, Download, FilePlus2, FileSignature, History, Paperclip, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ContactWhatsApp } from '@/features/portal/ui/ContactWhatsApp';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, type Tone } from '@/components/ui/badge';
import { Select, Field, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/dialog';
import { useClientId, useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { today, uid, fmtMoney } from '@/lib/utils';
import { suggestType } from '../clauses';
import { buildContent } from '../generate';
import { snapshotFromClient } from '../live';
import { approveVersion, contractRef, effectiveStatus, newVersionFrom, reminders, renewalDates, transition, TRANSITIONS } from '../status';
import { CONTRACT_TYPES, STATUS_LABEL, type Contract, type ContractAttachment, type ContractContent, type ContractStatus, type ContractStatusEvent, type ContractTemplate, type ContractType, type ContractVersion } from '../types';
import { ContractEditor } from './ContractEditor';
import { putBlob, getBlob, delBlob } from '../../agreements/blobs';
import { isProviderReady, useProvider } from '../../agreements/store';
import type { Rec } from '@/types';

const TONE: Record<ContractStatus, Tone> = { draft: 'neutral', review: 'info', approved: 'brand', sent: 'info', awaiting: 'warning', signed: 'success', active: 'success', expiring: 'warning', expired: 'danger', renewed: 'neutral', terminated: 'danger' };
const asC = (r: Rec) => r as unknown as Contract; const asV = (r: Rec) => r as unknown as ContractVersion;
const fmtDT = (s: string, ar: boolean) => new Date(s).toLocaleString(ar ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export default function ContractsPage() {
  const [sp, setSp] = useSearchParams(); const id = sp.get('id');
  return id ? <Detail id={id} back={() => setSp({})} /> : <List open={(i) => setSp({ id: i })} />;
}

function List({ open }: { open: (id: string) => void }) {
  const { lang } = useT(); const ar = lang === 'ar'; const cid = useClientId()!; const db = useData((s) => s.db); const create = useData((s) => s.create); const by = useUI((s) => s.currentUserId) ?? 'user'; const provider = useProvider();
  const mine = useMemo(() => db.contracts.filter((c) => c.clientId === cid).map(asC).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [db.contracts, cid]);
  const rem = reminders(mine); const [dlg, setDlg] = useState(false); const services = db.clientServices.filter((s) => s.clientId === cid);
  const [type, setType] = useState<ContractType>(suggestType(services.map((s) => s.serviceId as string))); const [cl, setCl] = useState<'ar' | 'en'>(lang);
  const templates = db.contractTemplates as unknown as (ContractTemplate & Rec)[]; const [tpl, setTpl] = useState('');
  const make = () => {
    const snap = snapshotFromClient(db, cid, cl); const ref = contractRef(type, db.contracts.map((c) => c.ref as string)); const fa = snap.financialInput;
    const base = buildContent(snap, { type, lang: cl, ref, date: today(), startDate: '', endDate: '' }); const t = templates.find((x) => x.id === tpl);
    const content = t ? ({ ...base, ...(JSON.parse(JSON.stringify(t.content)) as object), ref, date: base.date, startDate: base.startDate, endDate: base.endDate, name: base.name } as ContractContent) : base;
    const { createContract } = requireStatus(); const r = createContract({ id: uid('ct'), clientId: cid, ref, content, serviceIds: services.map((s) => s.serviceId as string), value: snap.financial.contractServiceValue, currency: fa.currency, by });
    create('contracts', r.contract as unknown as Rec); create('contractVersions', r.version as unknown as Rec); create('contractStatusHistory', r.event as unknown as Rec); setDlg(false); open(r.contract.id);
  };
  return (
    <div className="space-y-4" data-testid="contracts-page">
      <PageHeader icon={<FileSignature size={20} />} title={ar ? 'العقود' : 'Contracts'} sub={ar ? 'مسودات، اعتماد، إرسال، توقيع، تجديد — وكل نسخة محفوظة.' : 'Drafts, approval, sending, signing and renewal — every version is kept.'} actions={<Button onClick={() => setDlg(true)} data-testid="new-contract"><FilePlus2 size={14} />{ar ? 'عقد جديد' : 'New contract'}</Button>} />
      {rem.map((r) => { const c = mine.find((x) => x.id === r.contractId)!; return <p key={r.contractId + r.kind} className="flex items-center gap-2 rounded-btn border border-warning/50 bg-warning/5 p-2.5 text-xs" data-testid="reminder"><AlertTriangle size={14} className="text-warning" />{r.kind === 'expired' ? (ar ? `العقد ${c.ref} انتهى — جدّده أو أنهِه.` : `Contract ${c.ref} has expired — renew or close it.`) : (ar ? `العقد ${c.ref} ينتهي بعد ${r.daysLeft} يوم.` : `Contract ${c.ref} ends in ${r.daysLeft} days.`)}<button className="font-medium text-brand underline" onClick={() => open(c.id)}>{ar ? 'فتح' : 'Open'}</button></p>; })}
      {!mine.length ? <Card><CardBody className="py-10 text-center text-sm text-muted">{ar ? 'مفيش عقود للعميل ده لسه. اعمل مسودة من بيانات الخدمات والاتفاق المالي.' : 'No contracts for this client yet. Generate a draft from the services and financial agreement.'}</CardBody></Card> :
        <Card><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-line text-start text-xs text-muted">{[ar ? 'الرقم' : 'Ref', ar ? 'الاسم' : 'Name', ar ? 'النوع' : 'Type', ar ? 'الفترة' : 'Period', ar ? 'القيمة' : 'Value', ar ? 'النسخة' : 'Ver.', ar ? 'آخر تعديل' : 'Modified', ar ? 'الحالة' : 'Status'].map((h) => <th key={h} className="px-3 py-2 text-start font-medium">{h}</th>)}</tr></thead>
          <tbody>{mine.map((c) => { const st = effectiveStatus(c); return <tr key={c.id} className="cursor-pointer border-b border-line/60 hover:bg-surface2" onClick={() => open(c.id)} data-testid={`contract-row-${c.ref}`}><td className="px-3 py-2 font-mono text-xs" dir="ltr">{c.ref}</td><td className="px-3 py-2">{c.name}</td><td className="px-3 py-2 text-muted">{(() => { const t = CONTRACT_TYPES.find((x) => x.value === c.type); return t ? (ar ? t.ar : t.en) : c.type; })()}</td><td className="num px-3 py-2 text-xs text-muted" dir="ltr">{c.startDate || '—'} → {c.endDate || '—'}</td><td className="num px-3 py-2">{c.value == null ? 'N/A' : fmtMoney(c.value, lang, c.currency)}</td><td className="num px-3 py-2">v{c.version}</td><td className="px-3 py-2 text-xs text-muted">{fmtDT(c.updatedAt, ar)}</td><td className="px-3 py-2"><Badge tone={TONE[st]}>{ar ? STATUS_LABEL[st].ar : STATUS_LABEL[st].en}</Badge></td></tr>; })}</tbody></table></div></Card>}
      <Modal open={dlg} onOpenChange={setDlg} title={ar ? 'عقد جديد' : 'New contract'} footer={<><Button variant="ghost" onClick={() => setDlg(false)}>{ar ? 'إلغاء' : 'Cancel'}</Button><Button onClick={make} data-testid="create-contract">{ar ? 'توليد المسودة' : 'Generate draft'}</Button></>}>
        <div className="space-y-3">{!isProviderReady(provider) && <p className="text-xs text-warning">{ar ? 'ملف مقدم الخدمة فاضي — هتظهر فراغات في العقد (الإعدادات ← مقدم الخدمة).' : 'Provider profile is empty — blanks will appear (Settings → Provider).'}</p>}
          <Field label={ar ? 'نوع العقد' : 'Type'} htmlFor="nc-type"><Select id="nc-type" value={type} onChange={(e) => setType(e.target.value as ContractType)}>{CONTRACT_TYPES.map((t) => <option key={t.value} value={t.value}>{ar ? t.ar : t.en}</option>)}</Select></Field>
          <Field label={ar ? 'اللغة' : 'Language'} htmlFor="nc-lang"><Select id="nc-lang" value={cl} onChange={(e) => setCl(e.target.value as 'ar' | 'en')}><option value="ar">العربية</option><option value="en">English</option></Select></Field>
          {templates.length > 0 && <Field label={ar ? 'قالب محفوظ (اختياري)' : 'Saved template (optional)'} htmlFor="nc-tpl"><Select id="nc-tpl" value={tpl} onChange={(e) => setTpl(e.target.value)}><option value="">—</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>}</div></Modal>
    </div>
  );
}
import * as statusMod from '../status';
const requireStatus = () => statusMod;

function Detail({ id, back }: { id: string; back: () => void }) {
  const { lang } = useT(); const ar = lang === 'ar'; const nav = useNavigate(); const cid = useClientId()!; const db = useData((s) => s.db); const { create, update, remove } = useData(); const by = useUI((s) => s.currentUserId) ?? 'user';
  const rec = db.contracts.find((c) => c.id === id && c.clientId === cid); const contract = rec ? asC(rec) : undefined;
  const versions = useMemo(() => db.contractVersions.filter((v) => v.contractId === id && v.clientId === cid).map(asV).sort((a, b) => b.version - a.version), [db.contractVersions, id, cid]);
  const events = useMemo(() => (db.contractStatusHistory.filter((e) => e.contractId === id) as unknown as ContractStatusEvent[]).sort((a, b) => b.at.localeCompare(a.at)), [db.contractStatusHistory, id]);
  const files = db.contractAttachments.filter((a) => a.contractId === id) as unknown as (ContractAttachment & Rec)[];
  const [viewId, setViewId] = useState<string | null>(null); const cur = versions.find((v) => v.id === (viewId ?? contract?.currentVersionId)) ?? versions[0];
  const readOnly = !!cur?.approved || cur?.id !== contract?.currentVersionId;
  const [draft, setDraft] = useState<ContractContent | null>(null); const live = useMemo(() => (cur ? snapshotFromClient(db, cid, cur.content.lang) : null), [db, cid, cur]);
  useEffect(() => { setDraft(null); }, [cur?.id]);
  const content = draft ?? cur?.content; const saveT = useRef<number>();
  const onChange = (c: ContractContent) => { setDraft(c); window.clearTimeout(saveT.current); saveT.current = window.setTimeout(() => { if (cur) update('contractVersions', cur.id, { content: c } as never); if (contract) update('contracts', contract.id, { name: c.name, startDate: c.startDate, endDate: c.endDate, ref: c.ref, updatedAt: new Date().toISOString() } as never); }, 500); };
  useEffect(() => () => window.clearTimeout(saveT.current), []);
  const [signDlg, setSignDlg] = useState(false); const [confirmSign, setConfirmSign] = useState(false); const [termDlg, setTermDlg] = useState(false); const [note, setNote] = useState(''); const fileRef = useRef<HTMLInputElement>(null);
  if (!contract || !cur || !content || !live) return <div className="p-6 text-sm text-muted">{ar ? 'العقد مش موجود.' : 'Contract not found.'} <button className="underline" onClick={back}>{ar ? 'رجوع' : 'Back'}</button></div>;
  const st = effectiveStatus(contract); const snapshot = cur.approved && cur.snapshot ? cur.snapshot : live;
  const log = (e: ContractStatusEvent) => create('contractStatusHistory', e as unknown as Rec);
  const go = (to: ContractStatus, extra: { note?: string; confirmSigned?: boolean } = {}) => {
    const r = transition(contract, { to, by, versionId: contract.currentVersionId, ...extra });
    if (!r.ok) { toast.error({ notAllowed: ar ? 'الانتقال ده مش مسموح' : 'Transition not allowed', confirmRequired: ar ? 'لازم تأكيد صريح إن العقد اتوقّع' : 'Explicit confirmation required', noteRequired: ar ? 'اكتب سبب الإنهاء' : 'A termination note is required', notApproved: ar ? 'اعتمد نسخة الأول' : 'Approve a version first' }[r.error]); return; }
    update('contracts', contract.id, r.contract as unknown as Rec); log(r.event); toast.success(ar ? 'اتحدّثت الحالة' : 'Status updated');
  };
  const flush = () => { window.clearTimeout(saveT.current); if (draft && !readOnly) update('contractVersions', cur.id, { content: draft } as never); };
  const approve = () => { flush(); const v = { ...cur, content: draft ?? cur.content }; const r = approveVersion(contract, v, JSON.parse(JSON.stringify(live)) as typeof live, by); if ('error' in r) { toast.error(ar ? 'مش ممكن اعتماد النسخة دي' : 'Cannot approve this version'); return; } update('contractVersions', cur.id, r.version as unknown as Rec); update('contracts', contract.id, r.contract as unknown as Rec); log(r.event); setDraft(null); toast.success(ar ? 'اتعتمدت النسخة وتجمّدت بياناتها' : 'Version approved and its data frozen'); };
  const editNew = () => { const r = newVersionFrom(contract, cur, by); create('contractVersions', r.version as unknown as Rec); update('contracts', contract.id, r.contract as unknown as Rec); log(r.event); setViewId(null); toast.success(ar ? `نسخة جديدة v${r.version.version}` : `New version v${r.version.version}`); };
  const renew = () => { const d = renewalDates(contract); const refs = db.contracts.map((c) => c.ref as string); const ref = contractRef(contract.type, refs); const content2 = { ...JSON.parse(JSON.stringify(cur.content)) as ContractContent, ref, date: today(), ...d }; const { createContract } = statusMod; const r = createContract({ id: uid('ct'), clientId: cid, ref, content: content2, serviceIds: contract.serviceIds, value: contract.value, currency: contract.currency, by, remindDays: contract.remindDays }); create('contracts', { ...r.contract, renewOfId: contract.id } as unknown as Rec); create('contractVersions', r.version as unknown as Rec); create('contractStatusHistory', { ...r.event, note: ar ? `تجديد لـ ${contract.ref}` : `Renewal of ${contract.ref}` } as unknown as Rec); toast.success(ar ? 'اتعملت مسودة تجديد — العقد القديم لسه زي ما هو' : 'Renewal draft created — the old contract is unchanged'); nav(`/c/${cid}/contracts?id=${r.contract.id}`); };
  const upload = async (f: File) => { const key = uid('blob'); try { await putBlob(key, f); create('contractAttachments', { id: uid('att'), clientId: cid, contractId: contract.id, kind: 'signed', name: f.name, mime: f.type, size: f.size, blobKey: key, uploadedAt: new Date().toISOString(), uploadedBy: by } as never); toast.success(ar ? 'اترفع الملف — لسه مش متعلّم موقّع' : 'File uploaded — the contract is not marked signed'); } catch { toast.error(ar ? 'تعذر حفظ الملف' : 'Could not store the file'); } };
  const dl = async (a: ContractAttachment) => { const b = await getBlob(a.blobKey); if (!b) { toast.error(ar ? 'الملف مش موجود' : 'File missing'); return; } const u = URL.createObjectURL(b); const l = document.createElement('a'); l.href = u; l.download = a.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  const next = TRANSITIONS[contract.status].filter((t) => t !== 'approved' || (!cur.approved && cur.id === contract.currentVersionId));
  const label = (s: ContractStatus) => (ar ? STATUS_LABEL[s].ar : STATUS_LABEL[s].en);
  const bar = <div className="flex flex-wrap items-center gap-1.5">
    {!cur.approved && !readOnly && <Button size="sm" onClick={approve} data-testid="approve-version"><CheckCircle2 size={13} />{ar ? 'اعتماد النسخة' : 'Approve version'}</Button>}
    {cur.approved && cur.id === contract.currentVersionId && <Button size="sm" variant="outline" onClick={editNew} data-testid="new-version"><Copy size={13} />{ar ? 'نسخة جديدة للتعديل' : 'New version to edit'}</Button>}</div>;
  return (
    <div className="space-y-4" data-testid="contract-detail">
      <PageHeader icon={<FileSignature size={20} />} title={`${contract.ref} — ${content.name}`} sub={<span className="flex flex-wrap items-center gap-2"><Badge tone={TONE[st]}>{label(st)}</Badge><span className="num">v{contract.version}</span>{contract.renewOfId && <Badge>{ar ? 'تجديد' : 'Renewal'}</Badge>}</span> as never} actions={<><ContactWhatsApp clientId={contract.clientId as string} event="contractReady" vars={{ contract_url: window.location.href }} relatedKind="contract" relatedId={contract.id} label={ar ? 'إرسال عبر واتساب' : 'Share via WhatsApp'} /><Button variant="ghost" onClick={back}><ArrowLeft size={14} className="rtl:rotate-180" />{ar ? 'كل العقود' : 'All contracts'}</Button></>} />
      <Card><CardBody className="flex flex-wrap items-center gap-2" data-testid="status-actions">
        <span className="text-xs text-muted">{ar ? 'نقل إلى:' : 'Move to:'}</span>
        {next.map((t) => <Button key={t} size="sm" variant={t === 'terminated' ? 'danger' : 'outline'} data-testid={`to-${t}`} onClick={() => (t === 'signed' ? setSignDlg(true) : t === 'terminated' ? setTermDlg(true) : t === 'approved' ? approve() : go(t))}>{label(t)}</Button>)}
        {!next.length && <span className="text-xs text-muted">—</span>}
        {['signed', 'active', 'expiring', 'expired'].includes(contract.status) && <Button size="sm" variant="outline" onClick={renew} data-testid="renew"><RefreshCw size={13} />{ar ? 'إنشاء تجديد' : 'Create renewal'}</Button>}
        {!contract.approvedVersionId && <span className="text-[11px] text-muted">{ar ? 'الإرسال والتوقيع بيحتاجوا نسخة معتمدة.' : 'Sending and signing need an approved version.'}</span>}</CardBody></Card>
      {readOnly && <p className="rounded-btn border border-line bg-surface2 p-2.5 text-xs text-muted" data-testid="readonly-note">{cur.approved ? (ar ? 'النسخة دي معتمدة ومتجمدة — للتعديل اعمل نسخة جديدة.' : 'This version is approved and frozen — create a new version to edit.') : (ar ? 'ده عرض نسخة قديمة (قراءة فقط).' : 'Viewing an older version (read-only).')}</p>}
      <ContractEditor key={cur.id} content={content} snapshot={snapshot} readOnly={readOnly} onChange={onChange} bar={bar} onSaveTemplate={(name) => { const { ref: _r, date: _d, startDate: _s, endDate: _e, name: _n, ...rest } = content; void _r; void _d; void _s; void _e; void _n; create('contractTemplates', { name, type: content.type, lang: content.lang, content: rest } as never); }} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card><CardHeader title={<span className="flex items-center gap-1.5"><History size={14} />{ar ? 'سجل النسخ' : 'Version history'}</span> as never} /><CardBody className="space-y-1" data-testid="versions">{versions.map((v) => <button key={v.id} onClick={() => setViewId(v.id)} className={`flex w-full items-center justify-between rounded-btn px-2 py-1.5 text-start text-sm hover:bg-surface2 ${v.id === cur.id ? 'bg-surface2' : ''}`}><span className="num">v{v.version}{v.id === contract.currentVersionId && <span className="ms-1.5 text-[11px] text-muted">{ar ? '(الحالية)' : '(current)'}</span>}</span><span className="flex items-center gap-1.5 text-[11px] text-muted">{v.approved && <Badge tone="brand">{ar ? 'معتمدة' : 'Approved'}</Badge>}{fmtDT(v.createdAt, ar)}</span></button>)}</CardBody></Card>
        <Card><CardHeader title={<span className="flex items-center gap-1.5"><Paperclip size={14} />{ar ? 'الملفات الموقّعة' : 'Signed files'}</span> as never} action={<><input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.docx" className="hidden" data-testid="signed-upload" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} /><Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>{ar ? 'رفع' : 'Upload'}</Button></>} /><CardBody className="space-y-1.5" data-testid="attachments">
          <p className="text-[11px] text-muted">{ar ? 'رفع ملف مش بيعلّم العقد موقّع — ده بيحصل بتأكيدك الصريح.' : 'Uploading a file never marks the contract signed — that needs your explicit confirmation.'}</p>
          {files.map((a) => <div key={a.id} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate" dir="auto">{a.name}</span><span className="num text-[11px] text-muted">{Math.round(a.size / 1024)} KB</span><Button size="icon" variant="ghost" aria-label={ar ? 'تنزيل' : 'Download'} onClick={() => void dl(a)}><Download size={13} /></Button><Button size="icon" variant="ghost" aria-label={ar ? 'حذف' : 'Delete'} onClick={() => { void delBlob(a.blobKey); remove('contractAttachments', a.id); }}><Trash2 size={13} /></Button></div>)}
          {!files.length && <p className="text-xs text-muted">—</p>}</CardBody></Card>
        <Card><CardHeader title={ar ? 'سجل النشاط' : 'Activity log'} /><CardBody className="max-h-64 space-y-1.5 overflow-y-auto" data-testid="activity">{events.map((e) => <div key={e.id} className="text-xs"><b>{e.from ? `${label(e.from)} → ${label(e.to)}` : label(e.to)}</b><span className="text-muted"> · {fmtDT(e.at, ar)}</span>{e.note && <p className="text-muted" dir="auto">{e.note}</p>}</div>)}</CardBody></Card>
      </div>
      <Modal open={signDlg} onOpenChange={(o) => { setSignDlg(o); if (!o) setConfirmSign(false); }} title={ar ? 'تأكيد التوقيع' : 'Confirm signature'} footer={<><Button variant="ghost" onClick={() => setSignDlg(false)}>{ar ? 'إلغاء' : 'Cancel'}</Button><Button disabled={!confirmSign} data-testid="confirm-signed" onClick={() => { go('signed', { confirmSigned: true }); setSignDlg(false); setConfirmSign(false); }}>{ar ? 'تعليم كموقّع' : 'Mark as signed'}</Button></>}>
        <label className="flex cursor-pointer items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={confirmSign} onChange={(e) => setConfirmSign(e.target.checked)} data-testid="confirm-signed-check" />{ar ? 'أؤكد إن الطرفين وقّعوا العقد فعلًا، وإني راجعت الملف الموقّع.' : 'I confirm both parties have actually signed this contract and I have reviewed the signed file.'}</label></Modal>
      <Modal open={termDlg} onOpenChange={setTermDlg} title={ar ? 'إنهاء العقد' : 'Terminate contract'} footer={<><Button variant="ghost" onClick={() => setTermDlg(false)}>{ar ? 'إلغاء' : 'Cancel'}</Button><Button variant="danger" disabled={!note.trim()} data-testid="confirm-terminate" onClick={() => { go('terminated', { note }); setTermDlg(false); setNote(''); }}>{ar ? 'إنهاء' : 'Terminate'}</Button></>}>
        <Field label={ar ? 'سبب الإنهاء (مطلوب)' : 'Reason (required)'} htmlFor="term-note"><Textarea id="term-note" dir="auto" value={note} onChange={(e) => setNote(e.target.value)} /></Field></Modal>
    </div>
  );
}

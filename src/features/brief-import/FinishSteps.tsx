import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Check, Copy, FileDown, MessageCircle, ClipboardList, Trash2, RotateCcw, FolderOpen, Plus } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Textarea } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useT, useCan } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { OPTIONS } from '@/lib/options';
import { fmtDate, fmtNum, tx } from '@/lib/utils';
import { GAP_GROUPS, computeGaps, groupLabel, questionnaireText, type Question } from './gaps';
import { fieldDef } from './format';
import { commitImport, rollbackImport } from './merge';
import type { GapAnswer, ImportRecord, MergeMode, Proposal } from './types';

type SetImp = (r: ImportRecord) => void;
const answeredIds = (imp: ImportRecord) => new Set(imp.gapAnswers.filter((g) => (g as any).applied).map((g) => g.questionId));

export function GapsStep({ cid, imp, setImp, onNext, onBack }: { cid: string; imp: ImportRecord; setImp: SetImp; onNext: () => void; onBack: () => void }) {
  const { t, lang } = useT(); const db = useData((s) => s.db); const client = db.clients.find((c) => c.id === cid);
  const qs = useMemo(() => computeGaps(db, cid, imp.entities, imp.proposals, answeredIds(imp)), [db, cid, imp]);
  const [drafts, setDrafts] = useState<Record<string, string>>(() => Object.fromEntries(imp.gapAnswers.filter((g) => !(g as any).applied).map((g) => [g.questionId, g.value])));
  const [mode, setMode] = useState<'plain' | 'client' | 'wa'>('plain'); const [qlang, setQlang] = useState<'en' | 'ar'>(lang);
  const brand = client ? tx(client.name, qlang) : '';
  const text = questionnaireText(qs, qlang, mode === 'plain' ? '' : brand, { whatsapp: mode === 'wa' });
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast.success(t('bi.gap.copied')); } catch { toast.error('clipboard'); } };
  const pdf = () => { const w = window.open('', '_blank'); if (!w) return; const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!)); w.document.write(`<!doctype html><html dir="${qlang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(brand)}</title><style>body{font-family:system-ui,'Noto Naskh Arabic',sans-serif;padding:32px;line-height:1.9;white-space:pre-wrap;color:#222}</style></head><body>${esc(text)}</body></html>`); w.document.close(); w.focus(); w.print(); };
  const wa = () => window.open(`https://wa.me/?text=${encodeURIComponent(questionnaireText(qs, qlang, brand, { whatsapp: true }))}`, '_blank', 'noopener');

  const saveAnswer = (q: Question) => {
    const raw = (drafts[q.id] ?? '').trim(); if (!raw) return;
    const f = fieldDef(q.entityType, q.fieldId); const isList = f?.type === 'list'; const isNum = f?.type === 'number' || f?.type === 'money' || f?.type === 'percent';
    const value = isList ? raw.split(/\n|;|؛/).map((x) => x.trim()).filter(Boolean) : isNum ? Number(raw.replace(/[,٬]/g, '')) : raw; if (isNum && !Number.isFinite(value as number)) return;
    const p: Proposal = { id: `p_u${Date.now().toString(36)}`, entityType: q.entityType, entityId: q.entityId, fieldId: q.fieldId, proposedValue: value as Proposal['proposedValue'], source: { docId: 'user', docName: lang === 'ar' ? 'إجابتك' : 'Your answer', excerpt: raw.slice(0, 300) }, alternatives: [], status: 'directly', confidence: 'high', requiresReview: false, decision: 'accepted', edited: true, note: 'userAnswer' };
    const ga: GapAnswer & { applied: boolean } = { questionId: q.id, value: raw, savedAt: new Date().toISOString(), applied: true };
    setImp({ ...imp, proposals: [...imp.proposals.filter((x) => !(x.entityId === q.entityId && x.fieldId === q.fieldId)), p], gapAnswers: [...imp.gapAnswers.filter((g) => g.questionId !== q.id), ga] });
  };
  const later = (q: Question) => { const v = drafts[q.id] ?? ''; setImp({ ...imp, gapAnswers: [...imp.gapAnswers.filter((g) => g.questionId !== q.id), { questionId: q.id, value: v, savedAt: new Date().toISOString() }] }); toast.success(t('bi.gap.saved')); };
  const control = (q: Question) => {
    const f = fieldDef(q.entityType, q.fieldId); const v = drafts[q.id] ?? ''; const set = (x: string) => setDrafts((d) => ({ ...d, [q.id]: x }));
    if (f?.type === 'select' && typeof f.options === 'string') return <Select value={v} onChange={(e) => set(e.target.value)}><option value="">—</option>{((OPTIONS as any)[f.options] ?? []).map((o: any) => <option key={o.value} value={o.value}>{tx(o.label, lang)}</option>)}</Select>;
    if (f?.type === 'number' || f?.type === 'money' || f?.type === 'percent') return <Input inputMode="decimal" value={v} onChange={(e) => set(e.target.value)} />;
    return <Textarea rows={f?.type === 'list' ? 3 : 2} value={v} onChange={(e) => set(e.target.value)} dir="auto" placeholder={f?.type === 'list' ? (lang === 'ar' ? 'عنصر في كل سطر' : 'One item per line') : ''} />;
  };
  return (
    <div className="space-y-4">
      <Card><CardBody className="text-sm text-muted">{t('bi.gap.help')}</CardBody></Card>
      {qs.length === 0 ? <EmptyState title={t('bi.gap.empty')} /> : (<div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {GAP_GROUPS.map((g) => { const items = qs.filter((q) => q.group === g); if (!items.length) return null; return (
            <Card key={g}><CardHeader title={<>{groupLabel(g, lang)} <span className="text-muted">({items.length})</span></>} />
              <CardBody className="divide-y divide-line p-0">{items.map((q) => (
                <div key={q.id} className="space-y-2 p-4" data-testid="gap-question" data-field={q.fieldId}>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-medium">{q.entityName && <Badge>{q.entityName}</Badge>}{lang === 'ar' ? q.labelAr : q.labelEn}
                    <Badge tone={q.reason === 'conflicting' ? 'danger' : q.reason === 'review' ? 'warning' : 'neutral'}>{t(`bi.gap.why.${q.reason}`)}</Badge>{q.priority === 1 && <Badge tone="brand">{t('bi.gap.priority1')}</Badge>}</div>
                  {control(q)}
                  <div className="flex gap-2"><Button size="sm" onClick={() => saveAnswer(q)} disabled={!(drafts[q.id] ?? '').trim()} data-testid="save-answer"><Check size={13} />{t('bi.gap.answer')}</Button><Button size="sm" variant="ghost" onClick={() => later(q)}>{t('bi.gap.later')}</Button></div>
                </div>))}</CardBody></Card>); })}
        </div>
        <Card className="lg:sticky lg:top-20 lg:self-start"><CardHeader title={t('bi.gap.client')} />
          <CardBody className="space-y-3">
            <div className="flex flex-wrap gap-1">{(['plain', 'client', 'wa'] as const).map((m) => <Button key={m} size="sm" variant={mode === m ? 'primary' : 'outline'} onClick={() => setMode(m)}>{m === 'plain' ? t('bi.gap.copy') : m === 'client' ? t('bi.gap.client') : t('bi.gap.wa')}</Button>)}
              <Select value={qlang} onChange={(e) => setQlang(e.target.value as 'en' | 'ar')} className="h-8 w-24"><option value="ar">العربية</option><option value="en">English</option></Select></div>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-btn bg-surface2 p-3 text-xs" dir={qlang === 'ar' ? 'rtl' : 'ltr'} data-testid="questionnaire">{text}</pre>
            <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={copy}><Copy size={13} />{t('bi.gap.copy')}</Button><Button size="sm" variant="outline" onClick={pdf}><FileDown size={13} />{t('bi.gap.pdf')}</Button><Button size="sm" variant="outline" onClick={wa}><MessageCircle size={13} />{t('bi.gap.wa')}</Button></div>
          </CardBody></Card></div>)}
      <div className="flex justify-between"><Button variant="ghost" onClick={onBack}>{t('bi.nav.back')}</Button><Button onClick={onNext} data-testid="to-approve">{t('bi.step.approve')}</Button></div>
    </div>
  );
}

export function ApproveStep({ cid, imp, setImp, onBack, onNew, onHistory }: { cid: string; imp: ImportRecord; setImp: SetImp; onBack: () => void; onNew: () => void; onHistory: () => void }) {
  const { t, lang } = useT(); const db = useData((s) => s.db); const applyDb = useData((s) => s.applyDb); const { can } = useCan();
  const [mode, setMode] = useState<MergeMode>(imp.mode); const [sections, setSections] = useState<string[]>(imp.selectedSections ?? ['business', 'offers', 'audience', 'competitors']);
  const committed = imp.status === 'committed' || imp.status === 'rolledBack';
  const plan = useMemo(() => commitImport(db, { clientId: cid, mode, entities: imp.entities, proposals: imp.proposals, selectedSections: sections, importId: imp.id }), [db, cid, mode, imp, sections]);
  const created = plan.log.filter((l) => l.action === 'create' && l.col !== 'offerCategories').length; const updated = plan.log.filter((l) => l.action === 'update').length;
  const accepted = imp.proposals.filter((p) => p.decision === 'accepted').length; const pending = imp.proposals.filter((p) => p.decision === 'pending').length;
  const SEC = [['business', t('bi.grp.business')], ['offers', t('bi.grp.offers')], ['audience', t('bi.grp.audience')], ['competitors', t('bi.grp.competitive')]] as const;
  const confirm = () => {
    if (!can('business', 'edit')) return;
    const res = commitImport(useData.getState().db, { clientId: cid, mode, entities: imp.entities, proposals: imp.proposals, selectedSections: sections, importId: imp.id });
    applyDb(res.db);
    setImp({ ...imp, mode, selectedSections: mode === 'selected' ? sections : undefined, status: 'committed', committedAt: new Date().toISOString(), changeLog: res.log, stats: { accepted: imp.proposals.filter((p) => p.decision === 'accepted').length, rejected: imp.proposals.filter((p) => p.decision === 'rejected').length, edited: imp.proposals.filter((p) => p.edited).length } });
    toast.success(t('bi.app.done'));
  };
  if (committed) return (
    <Card><CardBody className="space-y-3 text-sm"><p className="flex items-center gap-2 font-medium text-success"><Check size={16} />{imp.status === 'rolledBack' ? t('bi.hist.rolled') : t('bi.app.done')}</p><p className="text-muted">{t('bi.app.noStrategy')}</p>
      <div className="flex flex-wrap gap-2"><Link to={`/c/${cid}/business`}><Button variant="outline">{t('bi.app.openBrief')}</Button></Link><Link to={`/c/${cid}/offers`}><Button variant="outline">{t('bi.app.openOffers')}</Button></Link><Button onClick={onNew}><Plus size={14} />{t('bi.app.newImport')}</Button><Button variant="ghost" onClick={onHistory}>{t('bi.hist.title')}</Button></div></CardBody></Card>);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <Card><CardHeader title={t('bi.app.modeT')} /><CardBody className="space-y-3">
        {([['fill', 'app.fill', 'app.fillD'], ['review', 'app.review', 'app.reviewD'], ['selected', 'app.selected', 'app.selectedD']] as const).map(([m, l, d]) => (
          <label key={m} className="flex cursor-pointer items-start gap-3 rounded-card border border-line p-3 has-[:checked]:border-brand"><input type="radio" name="mode" className="mt-1" checked={mode === m} onChange={() => setMode(m)} data-testid={`mode-${m}`} /><span><b className="text-sm">{t(`bi.${l}`)}</b><span className="block text-xs text-muted">{t(`bi.${d}`)}</span></span></label>))}
        {mode === 'selected' && <div className="flex flex-wrap gap-3 ps-1 text-sm">{SEC.map(([id, label]) => <label key={id} className="flex items-center gap-1.5"><input type="checkbox" checked={sections.includes(id)} onChange={(e) => setSections(e.target.checked ? [...sections, id] : sections.filter((x) => x !== id))} />{label}</label>)}</div>}
      </CardBody></Card>
      <Card><CardHeader title={t('bi.app.summary')} /><CardBody className="space-y-2 text-sm">
        {[['app.accepted', accepted], ['app.willCreate', created], ['app.willUpdate', updated], ['app.keptExisting', plan.skipped.length], ['app.pending', pending]].map(([k, n]) => <div key={k as string} className="flex justify-between"><span className="text-muted">{t(`bi.${k}`)}</span><b className="num" data-testid={`plan-${k}`}>{fmtNum(n as number, lang)}</b></div>)}
        {accepted === 0 && <p className="text-xs text-warning">{t('bi.app.nothing')}</p>}
        <p className="text-xs text-muted">{t('bi.app.noStrategy')}</p>
        <div className="flex gap-2 pt-2"><Button variant="ghost" onClick={onBack}>{t('bi.nav.back')}</Button><Button className="flex-1" disabled={!accepted || plan.applied === 0 || !can('business', 'edit')} onClick={confirm} data-testid="confirm-import"><Check size={15} />{t('bi.app.confirm')}</Button></div>
      </CardBody></Card>
    </div>
  );
}

export function HistoryStep({ cid, onOpen, onNew }: { cid: string; onOpen: (r: ImportRecord) => void; onNew: () => void }) {
  const { t, lang } = useT(); const all = useData((s) => s.db.briefImports); const remove = useData((s) => s.remove); const applyDb = useData((s) => s.applyDb); const update = useData((s) => s.update);
  const { can } = useCan(); const retention = useUI((s) => s.importRetentionDays); const setRetention = useUI((s) => s.setImportRetentionDays);
  const list = (all.filter((r) => r.clientId === cid) as unknown as ImportRecord[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const [rb, setRb] = useState<ImportRecord | null>(null); const [del, setDel] = useState<ImportRecord | null>(null); const [open, setOpen] = useState<string | null>(null);
  const doRollback = () => {
    if (!rb) return; const db = useData.getState().db; const res = rollbackImport(db, rb.changeLog); applyDb(res.db);
    update('briefImports', rb.id, { status: 'rolledBack', rolledBackAt: new Date().toISOString() } as any); toast.success(`${t('bi.hist.rolled')} — ${res.reverted}`); if (res.kept.length) toast.message(`${t('bi.hist.kept')}: ${res.kept.slice(0, 4).join(', ')}`); setRb(null);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3"><Button onClick={onNew}><Plus size={14} />{t('bi.app.newImport')}</Button>
        <label className="ms-auto flex items-center gap-2 text-xs text-muted">{t('bi.hist.retention')}<Select value={String(retention)} onChange={(e) => setRetention(Number(e.target.value))} className="h-8 w-28"><option value="0">{t('bi.hist.forever')}</option>{[30, 90, 365].map((d) => <option key={d} value={d}>{d} {t('bi.hist.days')}</option>)}</Select></label></div>
      {list.length === 0 ? <EmptyState title={t('bi.hist.empty')} /> : list.map((r) => (
        <Card key={r.id} data-testid="history-row"><CardBody className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm"><b>{fmtDate(r.createdAt, lang, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</b><Badge tone={r.status === 'committed' ? 'success' : r.status === 'rolledBack' ? 'neutral' : 'warning'}>{t(`bi.hist.status.${r.status}`)}</Badge>
            <span className="text-muted">{t('bi.hist.files')}: {r.files.map((f) => f.name).join(', ')}</span>{r.userName && <span className="text-muted">· {t('bi.hist.by')} {r.userName}</span>}
            <div className="ms-auto flex gap-1"><Button size="sm" variant="outline" onClick={() => onOpen(r)}><FolderOpen size={13} />{t('bi.hist.resume')}</Button>
              {r.status === 'committed' && can('business', 'edit') && <Button size="sm" variant="outline" onClick={() => setRb(r)}><RotateCcw size={13} />{t('bi.hist.rollback')}</Button>}
              <Button size="sm" variant="ghost" aria-label={t('bi.hist.delete')} onClick={() => setDel(r)}><Trash2 size={13} /></Button></div></div>
          {r.stats && <p className="text-xs text-muted">{r.stats.accepted} {t('bi.hist.acc')} · {r.stats.rejected} {t('bi.hist.rej')} · {r.stats.edited} {t('bi.hist.edt')} · {r.changeLog.length} {t('bi.hist.changes')}</p>}
          {r.changeLog.length > 0 && <><Button size="sm" variant="ghost" onClick={() => setOpen(open === r.id ? null : r.id)}><ClipboardList size={13} />{t('bi.hist.changes')}</Button>
            {open === r.id && <ul className="space-y-1 text-xs">{r.changeLog.map((c, i) => <li key={i} className="rounded bg-surface2 p-2"><b>{c.label ?? c.id}</b> · {c.col} · {c.action}{Object.entries(c.after).slice(0, 8).map(([k, v]) => <div key={k} className="text-muted" dir="auto">{k}: {c.before && c.before[k] != null && c.before[k] !== '' ? <>{t('bi.hist.prev')}: {String(c.before[k])} → </> : null}{Array.isArray(v) ? v.join(' • ') : String(v)}</div>)}</li>)}</ul>}</>}
        </CardBody></Card>))}
      <ConfirmDialog open={!!rb} onOpenChange={(o) => !o && setRb(null)} title={t('bi.hist.rollbackQ')} body={t('bi.hist.rollbackB')} confirmLabel={t('bi.hist.rollback')} onConfirm={doRollback} />
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t('bi.hist.delete')} body={t('bi.hist.deleteB')} confirmLabel={t('bi.hist.delete')} onConfirm={() => { if (del) remove('briefImports', del.id); setDel(null); }} />
    </div>
  );
}

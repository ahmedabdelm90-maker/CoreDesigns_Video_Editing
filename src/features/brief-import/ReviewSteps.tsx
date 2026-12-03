import { useMemo, useState } from 'react';
import { AlertTriangle, Check, X, Pencil, Undo2, Split, Trash2, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Progress, EmptyState } from '@/components/ui/misc';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { cn, fmtNum } from '@/lib/utils';
import { DocStatus } from './ImportWizard';
import { GROUPS, fieldDef, fieldLabel, fmtValue, groupOf, noteKey, sourceLabel, } from './format';
import { sectionCompletion, summarize } from './stats';
import { COL, bulkAcceptable, businessEntity, existingValue, findExisting, isEmpty } from './merge';
import { chooseAlt, decide, decideMany, editValue, mergeEntities, removeEntity, renameEntity, setAction, splitEntity } from './edit';
import { computeGaps } from './gaps';
import type { ExtractedDoc, ImportRecord, Proposal, ProposedEntity } from './types';

type SetImp = (r: ImportRecord) => void;
const stTone = (p: Proposal) => (p.decision === 'accepted' ? (p.edited ? 'brand' : 'success') : p.status === 'directly' ? 'success' : p.status === 'conflicting' ? 'danger' : p.status === 'inferred' ? 'warning' : 'info') as 'success' | 'danger' | 'warning' | 'info' | 'brand';
export const StatusBadge = ({ p }: { p: Proposal }) => { const { t } = useT(); const key = p.decision === 'accepted' ? (p.edited ? 'st.edited' : 'st.approved') : `st.${p.status}`; return <Badge tone={stTone(p)}>{t(`bi.${key}`)}</Badge>; };
const ConfBadge = ({ c }: { c: Proposal['confidence'] }) => { const { t } = useT(); return <Badge tone={c === 'high' ? 'success' : c === 'medium' ? 'info' : 'warning'}>{t(`bi.conf.${c}`)}</Badge>; };

export function SummaryStep({ cid, imp, onNext, onGaps }: { cid: string; imp: ImportRecord; docs?: ExtractedDoc[]; onNext: () => void; onGaps: () => void }) {
  const { t, lang } = useT(); const db = useData((s) => s.db);
  const gaps = useMemo(() => computeGaps(db, cid, imp.entities, imp.proposals, new Set(imp.gapAnswers.filter((g) => (g as any).applied).map((g) => g.questionId))), [db, cid, imp]);
  const S = summarize(imp.files, imp.entities, imp.proposals, gaps.length); const comp = useMemo(() => sectionCompletion(db, cid, imp.entities, imp.proposals), [db, cid, imp]);
  const cards: [string, number, string?][] = [['files', S.files], ['processed', S.processed], ['products', S.products], ['services', S.services], ['segments', S.segments], ['answered', S.answered, 'text-success'], ['unanswered', S.unanswered, 'text-warning'], ['conflicting', S.conflicting, 'text-danger'], ['inferred', S.inferred, 'text-info']];
  const known = (imp.alreadyKnown as number) ?? 0; const unmapped = (imp.unmapped as number) ?? 0;
  return (
    <div className="space-y-4">
      <Card className={imp.provider === 'local' ? 'border-info/40' : 'border-warning/40'}><CardBody className="flex flex-wrap items-center gap-2 text-sm"><span className="text-muted">{t('bi.sum.provider')}:</span><Badge tone={imp.provider === 'local' ? 'info' : 'brand'}>{imp.provider === 'local' ? t('bi.mode.local') : t('bi.mode.remote')}</Badge></CardBody></Card>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-testid="summary-cards">
        {cards.map(([k, n, c]) => <Card key={k}><CardBody className="py-3"><div className={cn('num text-2xl font-semibold', c)} data-testid={`sum-${k}`}>{fmtNum(n, lang)}</div><div className="text-xs text-muted">{t(`bi.sum.${k}`)}</div></CardBody></Card>)}
        <Card><CardBody className="py-3"><div className="num text-2xl font-semibold" data-testid="sum-known">{fmtNum(known, lang)}</div><div className="text-xs text-muted">{t('bi.sum.known')}</div></CardBody></Card>
      </div>
      <Card><CardHeader title={t('bi.sum.completion')} sub={t('bi.sum.completionH')} />
        <CardBody className="grid gap-3 sm:grid-cols-2">
          {GROUPS.map((g) => { const c = comp[g]; return (
            <div key={g} data-testid={`comp-${g}`}><div className="mb-1 flex justify-between text-sm"><span>{t(`bi.grp.${g}`)}</span><span dir="ltr" className="num text-muted">{c.before == null ? '—' : `${c.before}%`} → <b className="text-foreground">{c.after == null ? '—' : `${c.after}%`}</b></span></div>
              <Progress value={c.after ?? 0} /></div>); })}
          <p className="text-xs text-muted sm:col-span-2">{t('bi.sum.before')} → {t('bi.sum.after')}</p>
        </CardBody></Card>
      <Card><CardHeader title={t('bi.sum.files.h')} /><CardBody><ul className="space-y-2 text-sm">{imp.files.map((f) => <li key={f.id} className="flex flex-wrap items-center gap-2"><span className="font-medium" dir="auto">{f.name}</span><DocStatus d={f} /></li>)}</ul>
        {unmapped > 0 && <p className="mt-3 text-xs text-muted">{fmtNum(unmapped, lang)} {t('bi.sum.unmapped')}</p>}</CardBody></Card>
      {imp.warnings.length > 0 && <Card className="border-warning/40"><CardHeader title={t('bi.sum.warnings')} /><CardBody><ul className="space-y-1 text-sm text-warning">{imp.warnings.map((w, i) => <li key={i} className="flex gap-2"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{w.startsWith('injection:') ? <span>{w.slice(10)} — {t('bi.warn.injection')}</span> : w.startsWith('table:') ? <span>{w.split(':').slice(1).join(' / ')} — {t('bi.warn.table')}</span> : w === 'failedChunks' ? t('bi.warn.failedChunks') : w}</li>)}</ul></CardBody></Card>}
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onGaps}>{t('bi.step.gaps')}</Button><Button onClick={onNext} data-testid="to-offers">{t('bi.sum.next')}</Button></div>
    </div>
  );
}

export function OffersStep({ imp, setImp, onNext, onBack }: { cid?: string; imp: ImportRecord; setImp: SetImp; onNext: () => void; onBack: () => void }) {
  const { t, lang } = useT(); const [open, setOpen] = useState<string | null>(null);
  const st = { entities: imp.entities, proposals: imp.proposals }; const apply = (s: { entities: ProposedEntity[]; proposals: Proposal[] }) => setImp({ ...imp, ...s });
  const types = ['offer', 'audience', 'competitor', 'revenueStream'] as const;
  const val = (e: ProposedEntity, f: string) => { const p = imp.proposals.find((x) => x.entityId === e.id && x.fieldId === f); return p ? fmtValue('offer', f, p.proposedValue, lang) : ''; };
  const any = imp.entities.length > 0;
  return (
    <div className="space-y-4">
      <Card><CardBody className="flex gap-2 text-sm text-muted"><Info size={16} className="mt-0.5 shrink-0" />{t('bi.off.help')}</CardBody></Card>
      {!any && <EmptyState title={t('bi.off.empty')} />}
      {types.map((ty) => { const list = imp.entities.filter((e) => e.entityType === ty); if (!list.length) return null; return (
        <section key={ty} className="space-y-2" aria-label={t(`bi.off.type.${ty}`)}>
          <h3 className="text-sm font-semibold">{t(`bi.off.type.${ty}`)} <span className="text-muted">({list.length})</span></h3>
          {list.map((e) => { const cnt = imp.proposals.filter((p) => p.entityId === e.id).length; const others = list.filter((x) => x.id !== e.id && x.action !== 'skip'); const price = val(e, 'fixedPrice') || (val(e, 'minPrice') ? `${val(e, 'minPrice')} – ${val(e, 'maxPrice')}` : ''); const kind = imp.proposals.find((p) => p.entityId === e.id && p.fieldId === 'kind')?.proposedValue as string | undefined;
            return (
            <Card key={e.id} className={e.action === 'skip' ? 'opacity-60' : ''} data-testid={`entity-${ty}`}>
              <CardBody className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <b dir="auto" data-testid="entity-name">{e.renamedTo || e.name}</b>
                  {ty === 'offer' && kind && <Badge tone="brand">{fmtValue('offer', 'kind', kind, lang)}</Badge>}
                  {e.matchId && <Badge tone="warning">{t('bi.off.dup')}: {e.matchName}</Badge>}
                  <span className="text-xs text-muted">{cnt} {t('bi.off.fields')} · {t('bi.off.sources')}: {e.sourceDocIds.map((d) => imp.files.find((f) => f.id === d)?.name ?? d).join(', ')}</span>
                  <div className="ms-auto flex flex-wrap gap-1">
                    <Select value={e.action} onChange={(ev) => apply(setAction(st, e.id, ev.target.value as ProposedEntity['action']))} className="h-8 w-44" aria-label="action">
                      <option value="create">{t('bi.off.create')}</option>{e.matchId && <option value="merge">{t('bi.off.merge')}</option>}<option value="skip">{t('bi.off.skip')}</option></Select>
                    <Button variant="ghost" size="sm" onClick={() => setOpen(open === e.id ? null : e.id)} aria-label="details">{open === e.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</Button>
                  </div>
                </div>
                {ty === 'offer' && (price || val(e, 'unitCost')) && <p className="text-xs text-muted">{price && <>{t('bi.off.price')}: <b className="num text-foreground">{price}</b> </>}{val(e, 'unitCost') && <>· {t('bi.off.cost')}: <b className="num text-foreground">{val(e, 'unitCost')}</b></>}</p>}
                {open === e.id && (
                  <div className="flex flex-wrap items-end gap-2 border-t border-line pt-2">
                    <div><label className="text-xs text-muted">{t('bi.off.rename')}</label><Input defaultValue={e.renamedTo || e.name} className="w-56" onBlur={(ev) => apply(renameEntity(st, e.id, ev.target.value))} dir="auto" /></div>
                    {others.length > 0 && <div><label className="text-xs text-muted">{t('bi.off.mergeWith')}</label><Select value="" onChange={(ev) => ev.target.value && apply(mergeEntities(st, e.id, ev.target.value))} className="w-56"><option value="">—</option>{others.map((o) => <option key={o.id} value={o.id}>{o.renamedTo || o.name}</option>)}</Select></div>}
                    <Button variant="outline" size="sm" onClick={() => apply(splitEntity(st, e.id))}><Split size={13} />{t('bi.off.split')}</Button>
                    <Button variant="outline" size="sm" onClick={() => apply(removeEntity(st, e.id))}><Trash2 size={13} />{t('bi.off.remove')}</Button>
                  </div>)}
              </CardBody></Card>); })}
        </section>); })}
      <div className="flex justify-between"><Button variant="ghost" onClick={onBack}>{t('bi.nav.back')}</Button><Button onClick={onNext} data-testid="to-review">{t('bi.off.next')}</Button></div>
    </div>
  );
}

function ValueEditor({ p, onSave, onCancel }: { p: Proposal; onSave: (v: Proposal['proposedValue']) => void; onCancel: () => void }) {
  const { t } = useT(); const isList = Array.isArray(p.proposedValue); const isNum = typeof p.proposedValue === 'number';
  const [v, setV] = useState(isList ? (p.proposedValue as string[]).join('\n') : String(p.proposedValue));
  const f = fieldDef(p.entityType, p.fieldId); const opts = f?.type === 'select' && typeof f.options === 'string' ? f.options : null;
  return (
    <div className="space-y-2">
      {opts ? <Select value={v} onChange={(e) => setV(e.target.value)}>{(require_opts(opts)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
        : isNum ? <Input type="number" value={v} onChange={(e) => setV(e.target.value)} /> : <Textarea value={v} rows={isList ? 4 : 3} onChange={(e) => setV(e.target.value)} dir="auto" />}
      <div className="flex gap-2"><Button size="sm" onClick={() => onSave(isList ? v.split('\n').map((x) => x.trim()).filter(Boolean) : isNum ? Number(v) : v.trim())} disabled={!v.trim()}>{t('bi.rev.saveEdit')}</Button><Button size="sm" variant="ghost" onClick={onCancel}>{t('bi.rev.cancel')}</Button></div>
    </div>
  );
}
import { OPTIONS } from '@/lib/options';
import { useUI } from '@/stores/uiStore';
function require_opts(name: string): { value: string; label: string }[] { const lang = useUI.getState().lang; return ((OPTIONS as any)[name] ?? []).map((o: any) => ({ value: o.value, label: typeof o.label === 'string' ? o.label : o.label?.[lang] ?? o.value })); }

export function ReviewStep({ cid, imp, setImp, onNext, onBack }: { cid: string; imp: ImportRecord; setImp: SetImp; onNext: () => void; onBack: () => void }) {
  const { t, lang } = useT(); const db = useData((s) => s.db);
  const [fStatus, setFStatus] = useState(''); const [fDoc, setFDoc] = useState(''); const [fEntity, setFEntity] = useState(''); const [fDec, setFDec] = useState(''); const [fGroup, setFGroup] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const st = { entities: imp.entities, proposals: imp.proposals }; const apply = (s: { entities: ProposedEntity[]; proposals: Proposal[] }) => setImp({ ...imp, ...s });
  const entName = (e?: ProposedEntity) => (e ? e.renamedTo || e.name : '');
  const rows = useMemo(() => imp.proposals.filter((p) => {
    const e = imp.entities.find((x) => x.id === p.entityId); if (e?.action === 'skip') return false;
    if (fStatus && p.status !== fStatus) return false; if (fDoc && p.source.docId !== fDoc && !p.alternatives.some((a) => a.source.docId === fDoc)) return false;
    if (fEntity && p.entityId !== fEntity) return false; if (fDec && p.decision !== fDec) return false; if (fGroup && groupOf(p.entityType, p.fieldId) !== fGroup) return false; return true;
  }), [imp, fStatus, fDoc, fEntity, fDec, fGroup]);
  const grouped = GROUPS.map((g) => ({ g, rows: rows.filter((p) => groupOf(p.entityType, p.fieldId) === g) })).filter((x) => x.rows.length);
  const existingFor = (p: Proposal) => { const e = p.entityType === 'business' ? businessEntity() : imp.entities.find((x) => x.id === p.entityId); const rec = e ? (p.entityType === 'business' ? findExisting(db, cid, e) : e.matchId ? db[COL[p.entityType as Exclude<Proposal['entityType'], 'business'>]].find((r) => r.id === e.matchId) ?? null : null) : null; return rec ? existingValue(rec, p.fieldId) : undefined; };
  const bulk = (ps: Proposal[]) => apply(decideMany(st, new Set(ps.filter((p) => bulkAcceptable(db, cid, imp.entities, p)).map((p) => p.id)), 'accepted'));
  const accepted = imp.proposals.filter((p) => p.decision === 'accepted').length;
  const entOptions = imp.entities.filter((e) => e.entityType === 'offer');
  return (
    <div className="space-y-4">
      <Card><CardBody className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Select value={fGroup} onChange={(e) => setFGroup(e.target.value)} aria-label={t('bi.f.section')}><option value="">{t('bi.f.section')}: {t('bi.f.all')}</option>{GROUPS.map((g) => <option key={g} value={g}>{t(`bi.grp.${g}`)}</option>)}</Select>
        <Select value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label={t('bi.f.status')}><option value="">{t('bi.f.status')}: {t('bi.f.all')}</option>{['directly', 'inferred', 'conflicting', 'review'].map((s) => <option key={s} value={s}>{t(`bi.st.${s}`)}</option>)}</Select>
        <Select value={fDoc} onChange={(e) => setFDoc(e.target.value)} aria-label={t('bi.f.doc')}><option value="">{t('bi.f.doc')}: {t('bi.f.all')}</option>{imp.files.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>
        <Select value={fEntity} onChange={(e) => setFEntity(e.target.value)} aria-label={t('bi.f.entity')}><option value="">{t('bi.f.entity')}: {t('bi.f.all')}</option>{entOptions.map((e) => <option key={e.id} value={e.id}>{entName(e)}</option>)}</Select>
        <Select value={fDec} onChange={(e) => setFDec(e.target.value)} aria-label={t('bi.f.decision')}><option value="">{t('bi.f.decision')}: {t('bi.f.all')}</option>{['pending', 'accepted', 'rejected'].map((s) => <option key={s} value={s}>{t(`bi.dec.${s}`)}</option>)}</Select>
      </CardBody></Card>
      <div className="flex flex-wrap items-center gap-2"><Button variant="outline" size="sm" onClick={() => bulk(imp.proposals)} data-testid="accept-all">{t('bi.rev.acceptAll')}</Button><span className="text-xs text-muted">{t('bi.rev.acceptAllH')}</span><span className="ms-auto text-sm"><b className="num">{accepted}</b> {t('bi.rev.accepted')} · <span className="text-muted">{t('bi.conf.note')}</span></span></div>
      {!grouped.length && <EmptyState title={t('bi.rev.empty')} />}
      {grouped.map(({ g, rows: gr }) => (
        <Card key={g}><CardHeader title={<>{t(`bi.grp.${g}`)} <span className="text-muted">({gr.length})</span></>} action={<Button variant="ghost" size="sm" onClick={() => bulk(gr)}>{t('bi.rev.acceptSection')}</Button>} />
          <CardBody className="divide-y divide-line p-0">
            {gr.map((p) => { const e = imp.entities.find((x) => x.id === p.entityId); const cur = existingFor(p); const hasCur = !isEmpty(cur); const nk = noteKey(p);
              return (
              <div key={p.id} className="grid gap-3 p-4 lg:grid-cols-[1.1fr_1fr_1fr_auto]" data-testid="answer-row" data-field={p.fieldId} data-status={p.status} data-decision={p.decision}>
                <div className="space-y-1"><div className="text-xs text-muted">{t('bi.rev.question')}</div><div className="text-sm font-medium">{fieldLabel(p.entityType, p.fieldId, lang)}</div>
                  {e && <Badge tone="neutral">{entName(e)}</Badge>}<div className="flex flex-wrap gap-1"><StatusBadge p={p} /><ConfBadge c={p.confidence} /></div>
                  {nk && <p className="text-[11px] text-warning">{t(`bi.note.${nk}`)}{p.note && !['derived', 'startingFrom', 'kindFromSection', 'bizPrice', 'period', 'userAnswer', 'fragment'].includes(p.note) ? ` (${p.note})` : ''}</p>}
                  {!nk && p.note && p.note.length <= 4 && <p className="text-[11px] text-muted">{p.note}</p>}</div>
                <div className="space-y-1"><div className="text-xs text-muted">{t('bi.rev.current')}</div><div className={cn('text-sm', !hasCur && 'text-muted')} dir="auto">{hasCur ? fmtValue(p.entityType, p.fieldId, cur, lang, db) : t('bi.rev.none')}</div>
                  {hasCur && p.decision !== 'accepted' && <p className="text-[11px] text-muted">{t('bi.rev.existingKept')}</p>}</div>
                <div className="space-y-1.5"><div className="text-xs text-muted">{t('bi.rev.proposed')}</div>
                  {editing === p.id ? <ValueEditor p={p} onCancel={() => setEditing(null)} onSave={(v) => { apply(editValue(st, p.id, v)); setEditing(null); }} /> : <div className={cn('rounded-btn border px-2 py-1.5 text-sm', p.decision === 'accepted' ? 'border-success/50 bg-success/5' : p.decision === 'rejected' ? 'border-line line-through opacity-60' : 'border-line')} dir="auto" data-testid="proposed-value">{fmtValue(p.entityType, p.fieldId, p.proposedValue, lang, db)}</div>}
                  {p.status === 'conflicting' && p.alternatives.length > 1 && <div className="space-y-1 rounded-btn border border-danger/30 p-2 text-xs"><div className="font-medium text-danger">{t('bi.rev.alts')}</div>
                    {p.alternatives.map((a, i) => <button key={i} type="button" onClick={() => apply(chooseAlt(st, p.id, a))} className="block w-full rounded px-1.5 py-1 text-start hover:bg-surface2" dir="auto"><b>{fmtValue(p.entityType, p.fieldId, a.value, lang, db)}</b> <span className="text-muted">— {sourceLabel(a.source, lang)}</span></button>)}</div>}
                  <div className="rounded-btn bg-surface2 p-2 text-[11px] text-muted"><div className="font-medium text-foreground/80">{t('bi.rev.source')}: {sourceLabel(p.source, lang)}</div><div className="mt-0.5 line-clamp-3" dir="auto" title={p.source.excerpt}>“{p.source.excerpt}”</div></div></div>
                <div className="flex flex-row gap-1 lg:flex-col">
                  {p.decision === 'pending' ? (<><Button size="sm" onClick={() => apply(decide(st, p.id, 'accepted'))} data-testid="accept"><Check size={13} />{t('bi.rev.accept')}</Button><Button size="sm" variant="outline" onClick={() => setEditing(p.id)}><Pencil size={13} />{t('bi.rev.edit')}</Button><Button size="sm" variant="ghost" onClick={() => apply(decide(st, p.id, 'rejected'))}><X size={13} />{t('bi.rev.reject')}</Button></>)
                    : (<><Button size="sm" variant="outline" onClick={() => apply({ ...st, proposals: st.proposals.map((x) => (x.id === p.id ? { ...x, decision: 'pending', edited: false } : x)) })}><Undo2 size={13} />{t('bi.rev.undo')}</Button><Button size="sm" variant="ghost" onClick={() => setEditing(p.id)}><Pencil size={13} />{t('bi.rev.edit')}</Button></>)}
                </div>
              </div>); })}
          </CardBody></Card>))}
      <div className="flex justify-between"><Button variant="ghost" onClick={onBack}>{t('bi.nav.back')}</Button><Button onClick={onNext} data-testid="to-gaps">{t('bi.step.gaps')}</Button></div>
    </div>
  );
}

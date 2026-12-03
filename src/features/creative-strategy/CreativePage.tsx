import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronRight, Lightbulb, Plus, SlidersHorizontal, Layers3 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Menu } from '@/components/ui/dropdown';
import { Segmented, Tabs } from '@/components/ui/tabs';
import { Select } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/misc';
import { CollectionView } from '@/components/shared/CollectionView';
import { Kanban } from '@/components/shared/Kanban';
import { EntityForm } from '@/components/forms/EntityForm';
import { useT, useClientId, useClient, useCollection, useCan } from '@/hooks';
import { useView } from '@/hooks/useFilters';
import { useData } from '@/stores/dataStore';
import { OPTIONS, optTone } from '@/lib/options';
import { priorityScore, DEFAULT_WEIGHTS, type Weights } from '@/services/scoring';
import { cn, tx } from '@/lib/utils';
import { autoCode } from '@/lib/codes';
import type { CollectionName, Rec } from '@/types';
import { CreativeDetail } from './CreativeDetail';
import { WeightsDialog } from './WeightsDialog';

export const useWeights = (): Weights => { const c = useClient(); return { ...DEFAULT_WEIGHTS, ...(c?.scoreWeights ?? {}) }; };

export function ScoreBadge({ concept }: { concept: Rec }) {
  const w = useWeights(); const s = priorityScore(concept, w).score;
  return <Badge tone={s == null ? 'neutral' : s >= 75 ? 'success' : s >= 55 ? 'warning' : 'danger'}><span className="num">{s ?? 'N/A'}</span></Badge>;
}

export default function CreativePage() {
  const { t, L, lang, opt } = useT(); const cid = useClientId()!; const { can } = useCan(); const [sp, setSp] = useSearchParams();
  const [view, setView] = useView(`creative:${cid}`, 'tree');
  const [sub, setSub] = useView(`creative:sub:${cid}`, 'concepts');
  const pillars = useCollection('pillars', cid); const topics = useCollection('topics', cid); const angles = useCollection('angles', cid); const concepts = useCollection('concepts', cid); const insights = useCollection('insights', cid);
  const update = useData((s) => s.update); const allConcepts = useData((s) => s.db.concepts);
  const client = useClient();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [detail, setDetail] = useState<{ col: CollectionName; id: string } | null>(null);
  const [form, setForm] = useState<{ col: CollectionName; defaults?: Partial<Rec>; rec?: Rec } | null>(sp.get('new') ? { col: 'concepts' } : null);
  const [weights, setWeights] = useState(false);

  const addMenu = (['pillars', 'topics', 'angles', 'concepts'] as CollectionName[]).map((c) => ({ label: `${t('c.new')} — ${L({ pillars: { en: 'Content pillar', ar: 'محور محتوى' }, topics: { en: 'Topic', ar: 'موضوع' }, angles: { en: 'Marketing angle', ar: 'زاوية تسويقية' }, concepts: { en: 'Creative concept', ar: 'فكرة إبداعية' } }[c as 'pillars'])}`, onClick: () => setForm({ col: c, defaults: c === 'concepts' ? autoCode('concepts', allConcepts, client) : undefined }) }));
  const views = [{ value: 'tree', label: <><Layers3 size={14} />{t('c.tree')}</> }, { value: 'table', label: t('c.table') }, { value: 'kanban', label: t('c.board') }, { value: 'gallery', label: t('c.gallery') }];
  const stages = OPTIONS.conceptStatus.map((o) => ({ id: o.value, label: L(o.label) }));

  const Node = ({ icon, label, badge, depth, expandable, isOpen, onToggle, onClick, onAdd, sub: subText }: any) => (
    <div className="group flex items-center gap-1.5 rounded-btn py-1.5 hover:bg-surface2/70" style={{ paddingInlineStart: 8 + depth * 22 }}>
      <button className={cn('flex h-5 w-5 items-center justify-center text-muted', !expandable && 'invisible')} onClick={onToggle} aria-label={isOpen ? t('c.collapse') : t('c.expand')} aria-expanded={isOpen}><ChevronRight size={14} className={cn('transition-transform rtl:rotate-180', isOpen && 'rotate-90 rtl:rotate-90')} /></button>
      <span className="text-muted">{icon}</span>
      <button onClick={onClick} className="min-w-0 flex-1 truncate text-start text-sm font-medium hover:text-brand">{label}{subText && <span className="ms-2 text-xs font-normal text-muted">{subText}</span>}</button>
      <span className="flex items-center gap-1.5">{badge}</span>
      {onAdd && can('creative', 'create') && <button onClick={onAdd} className="rounded p-1 text-muted opacity-0 hover:bg-surface hover:text-brand focus:opacity-100 group-hover:opacity-100" aria-label={t('cr.addChild')} title={t('cr.addChild')}><Plus size={14} /></button>}
    </div>
  );
  const tog = (k: string) => setOpen((o) => ({ ...o, [k]: !(o[k] ?? false) }));
  const isOpen = (k: string) => open[k] ?? false;

  const tree = (
    <div className="rounded-card border border-line bg-surface p-2" role="tree" data-testid="creative-tree">
      {pillars.length === 0 && <EmptyState title={t('c.empty')} hint={t('c.emptyHint')} action={t('c.new')} onAction={() => setForm({ col: 'pillars' })} />}
      {pillars.map((p) => {
        const ts = topics.filter((x) => x.pillarId === p.id);
        return (<div key={p.id}>
          <Node depth={0} icon={<Layers3 size={15} />} label={tx(p.name, lang)} expandable={ts.length > 0} isOpen={isOpen(p.id)} onToggle={() => tog(p.id)} onClick={() => setDetail({ col: 'pillars', id: p.id })} onAdd={() => setForm({ col: 'topics', defaults: { pillarId: p.id, funnel: p.funnel } })}
            badge={<><Badge tone={optTone('funnel', p.funnel)}>{opt('funnel', p.funnel)}</Badge><Badge tone={optTone('priority', p.priority)}>{opt('priority', p.priority)}</Badge></>} sub={`${ts.length} ${L({ en: 'topics', ar: 'مواضيع' })}`} />
          {isOpen(p.id) && ts.map((tp) => {
            const as = angles.filter((a) => a.topicId === tp.id); const ins = insights.find((i) => i.id === tp.insightId);
            return (<div key={tp.id}>
              <Node depth={1} icon={<span className="text-[11px] font-bold">T</span>} label={tx(tp.name, lang)} expandable={as.length > 0} isOpen={isOpen(tp.id)} onToggle={() => tog(tp.id)} onClick={() => setDetail({ col: 'topics', id: tp.id })} onAdd={() => setForm({ col: 'angles', defaults: { topicId: tp.id } })}
                sub={ins ? `💡 ${tx(ins.text, lang).slice(0, 48)}…` : undefined} badge={<Badge tone={optTone('priority', tp.priority)}>{opt('priority', tp.priority)}</Badge>} />
              {isOpen(tp.id) && as.map((a) => {
                const cs = concepts.filter((c) => c.angleId === a.id);
                return (<div key={a.id}>
                  <Node depth={2} icon={<span className="text-[11px] font-bold">A</span>} label={tx(a.name, lang)} expandable={cs.length > 0} isOpen={isOpen(a.id)} onToggle={() => tog(a.id)} onClick={() => setDetail({ col: 'angles', id: a.id })} onAdd={() => setForm({ col: 'concepts', defaults: { angleId: a.id, topicId: tp.id, ...autoCode('concepts', allConcepts, client) } })}
                    badge={<Badge>{opt('angleCategory', a.category)}</Badge>} sub={`${cs.length} ${L({ en: 'concepts', ar: 'أفكار' })}`} />
                  {isOpen(a.id) && cs.map((c) => <Node key={c.id} depth={3} icon={<Lightbulb size={14} />} label={tx(c.title, lang)} sub={c.creativeId} onClick={() => setDetail({ col: 'concepts', id: c.id })} badge={<><Badge>{opt('format', c.format)}</Badge><Badge tone={optTone('conceptStatus', c.status)}>{opt('conceptStatus', c.status)}</Badge><ScoreBadge concept={c} /></>} />)}
                </div>);
              })}
            </div>);
          })}
        </div>);
      })}
    </div>
  );

  const tableTabs = [{ value: 'pillars', label: L({ en: 'Pillars', ar: 'المحاور' }), count: pillars.length }, { value: 'topics', label: L({ en: 'Topics', ar: 'المواضيع' }), count: topics.length }, { value: 'angles', label: L({ en: 'Angles', ar: 'الزوايا' }), count: angles.length }, { value: 'concepts', label: L({ en: 'Concepts', ar: 'الأفكار' }), count: concepts.length }];
  const sorted = useMemo(() => [...concepts].sort((a, b) => (priorityScore(b, weightsOf(client)).score ?? -1) - (priorityScore(a, weightsOf(client)).score ?? -1)), [concepts, client]);

  return (
    <div className="space-y-4">
      <PageHeader icon={<Lightbulb size={20} />} title={t('nav.creative')} sub="Audience Insight → Pillar → Topic → Angle → Concept → Hook → Script → Asset → Test → Result → Learning"
        actions={<><Button variant="outline" size="sm" onClick={() => setWeights(true)}><SlidersHorizontal size={14} />{t('cr.weights')}</Button>
          {can('creative', 'create') && <Menu trigger={<Button size="sm"><Plus size={15} />{t('c.new')}</Button>} items={addMenu} />}</>} />
      <Segmented items={views} value={view} onChange={setView} />
      {view === 'tree' && tree}
      {view === 'table' && <div className="space-y-3"><Tabs items={tableTabs} value={sub} onChange={setSub} />
        <CollectionView key={sub} col={sub as CollectionName} module="creative" scope={`cr:${sub}:${cid}`} clientId={cid} onOpen={(r) => setDetail({ col: sub as CollectionName, id: r.id })} defaults={sub === 'concepts' ? autoCode('concepts', allConcepts, client) : undefined} /></div>}
      {view === 'kanban' && (concepts.length === 0 ? <EmptyState title={t('c.empty')} /> :
        <Kanban columns={stages} items={concepts} getColumn={(r) => r.status ?? 'idea'} onMove={(r, col) => { if (can('creative', 'edit')) { update('concepts', r.id, { status: col }); toast.success(t('c.saved')); } }}
          renderCard={(r) => (<div className="space-y-1.5"><div className="flex items-center justify-between text-[11px] text-muted"><span className="num">{r.creativeId}</span><ScoreBadge concept={r} /></div>
            <button className="text-start text-sm font-medium hover:text-brand" onClick={() => setDetail({ col: 'concepts', id: r.id })}>{tx(r.title, lang)}</button>
            <div className="flex flex-wrap gap-1"><Badge>{opt('format', r.format)}</Badge><Badge tone="info">{opt('platform', r.platform)}</Badge></div>
            <Select aria-label={t('pr.moveTo')} className="h-7 text-xs" value={r.status} onChange={(e) => update('concepts', r.id, { status: e.target.value })}>{stages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></div>)} />)}
      {view === 'gallery' && (sorted.length === 0 ? <EmptyState title={t('c.empty')} /> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{sorted.map((c, i) => (
        <button key={c.id} onClick={() => setDetail({ col: 'concepts', id: c.id })} className="overflow-hidden rounded-card border border-line bg-surface text-start transition-shadow hover:shadow-md">
          <div className="flex h-32 flex-col justify-between p-3 text-white" style={{ background: `linear-gradient(135deg, ${['#451851', '#743F53', '#AE6B61', '#2B5C5A'][i % 4]}, #1b0a21)` }}><div className="flex justify-between text-[11px] opacity-90"><span>{c.creativeId}</span><span>{opt('format', c.format)}</span></div><p className="line-clamp-3 text-sm font-semibold leading-snug">“{tx(c.hook, lang)}”</p></div>
          <div className="space-y-1.5 p-3"><p className="line-clamp-1 text-sm font-medium">{tx(c.title, lang)}</p><div className="flex items-center gap-1.5"><Badge tone={optTone('conceptStatus', c.status)}>{opt('conceptStatus', c.status)}</Badge><Badge tone="info">{opt('platform', c.platform)}</Badge><span className="ms-auto"><ScoreBadge concept={c} /></span></div></div></button>))}</div>)}

      {detail && <CreativeDetail col={detail.col} id={detail.id} onClose={() => setDetail(null)} onNavigate={(col, id) => setDetail({ col, id })} onEdit={(col, rec) => { setDetail(null); setForm({ col, rec }); }} />}
      {form && <EntityForm col={form.col} open record={form.rec} clientId={cid} defaults={form.defaults} onOpenChange={(o) => { if (!o) { setForm(null); if (sp.get('new')) setSp({}); } }} onSaved={() => toast.success(t('c.saved'))} />}
      {weights && client && <WeightsDialog client={client} onClose={() => setWeights(false)} />}
    </div>
  );
}
const weightsOf = (c?: Rec): Weights => ({ ...DEFAULT_WEIGHTS, ...(c?.scoreWeights ?? {}) });

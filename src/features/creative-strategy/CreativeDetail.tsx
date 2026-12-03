import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { RecordDetail } from '@/components/shared/RecordDetail';
import { Badge } from '@/components/ui/badge';
import { useT, useClientId, useCollection, useClient } from '@/hooks';
import { priorityScore, DEFAULT_WEIGHTS } from '@/services/scoring';
import { deriveMetrics, suggestDecision } from '@/services/metrics';
import { OPTIONS, optTone } from '@/lib/options';
import { fmtMoney, fmtNum, fmtPct, tx } from '@/lib/utils';
import type { CollectionName, Rec } from '@/types';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <section><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h3>{children}</section>;

export function CreativeDetail({ col, id, onClose, onNavigate, onEdit }: { col: CollectionName; id: string; onClose: () => void; onNavigate: (c: CollectionName, id: string) => void; onEdit: (c: CollectionName, r: Rec) => void }) {
  const { t, L, lang, opt } = useT(); const cid = useClientId()!; const client = useClient();
  const rows = { pillars: useCollection('pillars', cid), topics: useCollection('topics', cid), angles: useCollection('angles', cid), concepts: useCollection('concepts', cid), insights: useCollection('insights', cid), content: useCollection('content', cid), tests: useCollection('tests', cid), learnings: useCollection('learnings', cid) };
  const rec = (rows as any)[col]?.find((r: Rec) => r.id === id) as Rec | undefined;
  const weights = { ...DEFAULT_WEIGHTS, ...(client?.scoreWeights ?? {}) };
  const link = (c: CollectionName, r: Rec, label: string) => <button key={r.id} onClick={() => onNavigate(c, r.id)} className="rounded-btn border border-line px-2.5 py-1.5 text-start text-sm hover:bg-surface2">{label}</button>;

  const chain = useMemo(() => {
    if (!rec) return [];
    const out: { c: CollectionName; r: Rec; label: string }[] = [];
    let angle: Rec | undefined, topic: Rec | undefined, pillar: Rec | undefined;
    if (col === 'concepts') angle = rows.angles.find((a) => a.id === rec.angleId);
    if (col === 'angles') angle = rec;
    if (angle) topic = rows.topics.find((x) => x.id === angle!.topicId);
    if (col === 'topics') topic = rec;
    if (topic) pillar = rows.pillars.find((p) => p.id === topic!.pillarId);
    if (col === 'pillars') pillar = rec;
    const ins = topic && rows.insights.find((i) => i.id === topic!.insightId);
    if (ins) out.push({ c: 'insights', r: ins, label: `💡 ${tx(ins.text, lang).slice(0, 40)}…` });
    if (pillar) out.push({ c: 'pillars', r: pillar, label: tx(pillar.name, lang) });
    if (topic) out.push({ c: 'topics', r: topic, label: tx(topic.name, lang) });
    if (angle) out.push({ c: 'angles', r: angle, label: tx(angle.name, lang) });
    if (col === 'concepts') out.push({ c: 'concepts', r: rec, label: rec.creativeId });
    return out;
  }, [rec, col, rows.angles, rows.topics, rows.pillars, rows.insights, lang]);

  if (!rec) return null;
  const header = chain.length > 1 && (
    <nav aria-label="Strategy chain" className="flex flex-wrap items-center gap-1 text-xs">
      {chain.map((c, i) => <span key={i} className="flex items-center gap-1">{i > 0 && <ChevronRight size={12} className="text-muted rtl:rotate-180" />}
        <button disabled={c.c === 'insights' || c.r.id === id} onClick={() => onNavigate(c.c, c.r.id)} className={c.r.id === id ? 'font-semibold text-brand' : 'text-muted hover:text-brand'}>{c.label}</button></span>)}
    </nav>
  );

  // performance (tests where this concept is control/variant)
  const testsOf = (conceptIds: string[]) => rows.tests.filter((x) => conceptIds.includes(x.variantId) || conceptIds.includes(x.controlId));
  const perf = (tests: Rec[], conceptIds: string[]) => tests.length === 0 ? <p className="text-sm text-muted">{t('cr.noConcepts')}</p> : (
    <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-xs"><thead className="text-muted"><tr>{['Test', 'Role', 'Spend', 'CTR', 'CPQL', 'ROAS', t('t.suggested')].map((h) => <th key={h} className="px-2 py-1 text-start font-medium">{h}</th>)}</tr></thead><tbody>
      {tests.map((x) => { const isVar = conceptIds.includes(x.variantId); const m = deriveMetrics(x, isVar ? 'v' : 'c'); const sd = suggestDecision(x); return (
        <tr key={x.id} className="border-t border-line"><td className="px-2 py-1.5">{x.testId}</td><td className="px-2">{isVar ? 'Variant' : 'Control'}</td><td className="px-2 num">{fmtMoney(m.spend, lang)}</td><td className="px-2 num">{fmtPct(m.ctr, lang, 2)}</td><td className="px-2 num">{m.cpql == null ? 'N/A' : fmtMoney(m.cpql, lang)}</td><td className="px-2 num">{m.roas == null ? 'N/A' : fmtNum(+m.roas.toFixed(2), lang)}</td><td className="px-2"><Badge tone={optTone('decision', sd.decision)}>{opt('decision', sd.decision)}</Badge></td></tr>); })}</tbody></table></div>);

  let children: React.ReactNode = null;
  if (col === 'pillars') {
    const ts = rows.topics.filter((x) => x.pillarId === id);
    children = <Section title={L({ en: 'Topics', ar: 'المواضيع' })}><div className="flex flex-col gap-1.5">{ts.map((x) => link('topics', x, tx(x.name, lang)))}{ts.length === 0 && <p className="text-sm text-muted">—</p>}</div></Section>;
  } else if (col === 'topics') {
    const as = rows.angles.filter((x) => x.topicId === id);
    children = <><Section title={L({ en: 'Marketing angles', ar: 'الزوايا التسويقية' })}><div className="flex flex-col gap-1.5">{as.map((x) => link('angles', x, `${tx(x.name, lang)} — ${opt('angleCategory', x.category)}`))}{as.length === 0 && <p className="text-sm text-muted">—</p>}</div></Section>
      <Section title={t('cr.history')}>{perf(testsOf(rows.concepts.filter((c) => as.some((a) => a.id === c.angleId)).map((c) => c.id)), rows.concepts.filter((c) => as.some((a) => a.id === c.angleId)).map((c) => c.id))}</Section></>;
  } else if (col === 'angles') {
    const cs = rows.concepts.filter((x) => x.angleId === id);
    children = <><Section title={t('cr.concepts')}><div className="flex flex-col gap-1.5">{cs.map((x) => link('concepts', x, `${x.creativeId} — ${tx(x.title, lang)}`))}{cs.length === 0 && <p className="text-sm text-muted">{t('cr.noConcepts')}</p>}</div></Section>
      <Section title={t('cr.history')}>{perf(testsOf(cs.map((c) => c.id)), cs.map((c) => c.id))}</Section></>;
  } else if (col === 'concepts') {
    const sc = priorityScore(rec, weights);
    const items = rows.content.filter((c) => c.conceptId === id);
    const tests = testsOf([id]);
    const ls = rows.learnings.filter((l) => tests.some((x) => x.id === l.testId));
    children = <>
      <Section title={`${t('cr.score')}: ${sc.score ?? 'N/A'} / 100`}>
        <div className="overflow-hidden rounded-btn border border-line"><table className="w-full text-xs"><thead className="bg-surface2 text-muted"><tr>{[L({ en: 'Criterion', ar: 'المعيار' }), L({ en: 'Rating (1-5)', ar: 'التقييم (1-5)' }), L({ en: 'Weight', ar: 'الوزن' }), L({ en: 'Contribution', ar: 'المساهمة' })].map((h) => <th key={h} className="px-2 py-1.5 text-start font-medium">{h}</th>)}</tr></thead><tbody>
          {sc.parts.map((p) => <tr key={p.key} className="border-t border-line"><td className="px-2 py-1.5">{L(OPTIONS.scoreKey.find((o) => o.value === p.key)!.label)}</td><td className="px-2 num">{p.raw ?? 'N/A'}</td><td className="px-2 num">{p.weight}</td><td className="px-2 num">{p.contribution == null ? '—' : (p.contribution / (sc.totalWeight || 1) * 100).toFixed(1)}</td></tr>)}</tbody></table></div>
        <p className="mt-2 text-xs text-muted">{t('cr.formula')}</p></Section>
      <Section title={t('nav.content')}><ul className="space-y-1 text-sm">{items.map((c) => <li key={c.id} className="flex items-center gap-2"><span className="num text-xs text-muted">{c.contentId}</span><span className="flex-1 truncate">{tx(c.title, lang)}</span><Badge tone={optTone('stage', c.stage)}>{opt('stage', c.stage)}</Badge></li>)}{items.length === 0 && <li className="text-muted">—</li>}</ul></Section>
      <Section title={t('cr.history')}>{perf(tests, [id])}</Section>
      {ls.length > 0 && <Section title={t('chain.learning')}><ul className="space-y-2 text-sm">{ls.map((l) => <li key={l.id} className="rounded-btn border border-line p-2">{tx(l.learning, lang)}</li>)}</ul></Section>}
    </>;
  }
  return <RecordDetail col={col} module="creative" rec={rec} onClose={onClose} onEdit={() => onEdit(col, rec)} header={header || undefined}>{children}</RecordDetail>;
}

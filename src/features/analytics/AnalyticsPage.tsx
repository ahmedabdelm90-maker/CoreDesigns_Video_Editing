import { useMemo, useState } from 'react';
import { Bar, BarChart } from 'recharts';
import { BarChart3 } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { ChartBox, ChartCard, GridLines, XAxis, YAxis, Tooltip, useAxis, tipStyle, StatCard } from '@/components/charts';
import { Select } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/misc';
import { useT, useClientId, useCollection } from '@/hooks';
import { deriveMetrics } from '@/services/metrics';
import { METRIC_ROWS, useFmt } from '@/features/creative-testing/TestingPage';
import { tx } from '@/lib/utils';
import type { Rec } from '@/types';

const DIMS = ['topic', 'angle', 'hook', 'format', 'audience', 'platform', 'campaign', 'period'] as const;
type Dim = (typeof DIMS)[number];

/** Aggregates variant+control metrics of every test by a chosen dimension (raw sums first, ratios derived after → no averaging of ratios). */
export default function AnalyticsPage() {
  const { t, L, lang, opt } = useT(); const cid = useClientId()!; const fmt = useFmt(); const axis = useAxis();
  const tests = useCollection('tests', cid); const concepts = useCollection('concepts', cid); const angles = useCollection('angles', cid); const topics = useCollection('topics', cid); const audiences = useCollection('audiences', cid); const campaigns = useCollection('campaigns', cid);
  const [dim, setDim] = useState<Dim>('angle'); const [metric, setMetric] = useState('roas');
  const labels: Record<Dim, string> = { topic: L({ en: 'Topics', ar: 'المواضيع' }), angle: L({ en: 'Marketing angles', ar: 'الزوايا' }), hook: L({ en: 'Hooks', ar: 'الهوكس' }), format: L({ en: 'Creative formats', ar: 'الفورمات' }), audience: L({ en: 'Audience segments', ar: 'شرائح الجمهور' }), platform: L({ en: 'Platforms', ar: 'المنصات' }), campaign: L({ en: 'Campaigns', ar: 'الحملات' }), period: L({ en: 'Time periods', ar: 'الفترات' }) };

  const rows = useMemo(() => {
    const groups = new Map<string, { name: string; sums: Record<string, number | null> }>();
    const addTo = (key: string, name: string, test: Rec, p: 'c' | 'v') => {
      const g = groups.get(key) ?? { name, sums: {} }; groups.set(key, g);
      for (const k of ['spend', 'reach', 'impressions', 'clicks', 'views3s', 'thruplays', 'leads', 'qualifiedLeads', 'purchases', 'revenue']) {
        const val = test[`${p}_${k}`]; if (val === '' || val == null) continue; g.sums[`v_${k}`] = (g.sums[`v_${k}`] ?? 0) + Number(val);
      }
    };
    for (const x of tests) for (const p of ['v', 'c'] as const) {
      const concept = concepts.find((c) => c.id === (p === 'v' ? x.variantId : x.controlId)); const angle = angles.find((a) => a.id === concept?.angleId);
      switch (dim) {
        case 'topic': { const tp = topics.find((y) => y.id === angle?.topicId); if (tp) addTo(tp.id, tx(tp.name, lang), x, p); break; }
        case 'angle': if (angle) addTo(angle.id, tx(angle.name, lang), x, p); break;
        case 'hook': if (concept) addTo(concept.id, tx(concept.hook, lang).slice(0, 38), x, p); break;
        case 'format': if (concept) addTo(concept.format, opt('format', concept.format), x, p); break;
        case 'audience': { const a = audiences.find((y) => y.id === x.audienceId); if (a) addTo(a.id, tx(a.name, lang), x, p); break; }
        case 'platform': if (concept) addTo(concept.platform, opt('platform', concept.platform), x, p); break;
        case 'campaign': { const c = campaigns.find((y) => y.id === x.campaignId); if (c) addTo(c.id, tx(c.name, lang), x, p); break; }
        case 'period': { const k = (x.startDate ?? '').slice(0, 7); if (k) addTo(k, k, x, p); break; }
      }
    }
    return [...groups.entries()].map(([id, g]) => ({ id, name: g.name, m: deriveMetrics(g.sums as any, 'v') as any })).sort((a, b) => a.name.localeCompare(b.name));
  }, [tests, concepts, angles, topics, audiences, campaigns, dim, lang, opt]);

  const metricDef = METRIC_ROWS.find((m) => m.key === metric)!;
  const chart = rows.map((r) => ({ name: r.name.length > 22 ? r.name.slice(0, 21) + '…' : r.name, value: r.m[metric] == null ? 0 : +(+r.m[metric]).toFixed(2), na: r.m[metric] == null }));
  const tot = useMemo(() => { const s: Record<string, number> = {}; for (const x of tests) for (const p of ['v', 'c']) for (const k of ['spend', 'leads', 'qualifiedLeads', 'purchases', 'revenue']) { const v = x[`${p}_${k}`]; if (v != null && v !== '') s[`v_${k}`] = (s[`v_${k}`] ?? 0) + Number(v); } return deriveMetrics(s as any, 'v'); }, [tests]);
  return (
    <div className="space-y-4">
      <PageHeader icon={<BarChart3 size={20} />} title={t('nav.analytics')} sub={L({ en: 'Compare topics, angles, hooks, formats, audiences, platforms, campaigns and periods. Demo data.', ar: 'قارن المواضيع والزوايا والهوكس والفورمات والجمهور والمنصات والحملات والفترات. بيانات تجريبية.' })} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Spend (tests)" value={fmt(tot.spend, 'money')} /><StatCard label="Leads" value={fmt(tot.leads, 'num')} /><StatCard label="Qualified leads" value={fmt(tot.qualifiedLeads, 'num')} /><StatCard label="Revenue" value={fmt(tot.revenue, 'money')} /><StatCard label="ROAS" value={fmt(tot.roas, 'x')} />
      </div>
      <div className="flex flex-wrap items-center gap-2"><label className="text-sm text-muted" htmlFor="dim">{t('a.compareBy')}</label>
        <Select id="dim" className="w-auto" value={dim} onChange={(e) => setDim(e.target.value as Dim)}>{DIMS.map((d) => <option key={d} value={d}>{labels[d]}</option>)}</Select>
        <label className="text-sm text-muted" htmlFor="metric">{t('a.metric')}</label><Select id="metric" className="w-auto" value={metric} onChange={(e) => setMetric(e.target.value)}>{METRIC_ROWS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</Select></div>
      {rows.length === 0 ? <EmptyState title={t('c.empty')} /> : <>
        <ChartCard title={`${metricDef.label} — ${labels[dim]}`} sub={L({ en: 'Aggregated from raw test data (sums first, then ratios). Bars with N/A show no data.', ar: 'مجمّع من بيانات الاختبارات الخام (المجاميع الأول ثم النسب). الأعمدة الفاضية = بيانات غير متاحة.' })}>
          <ChartBox height={280}><BarChart data={chart}><GridLines /><XAxis dataKey="name" {...axis.x} interval={0} /><YAxis {...axis.y} /><Tooltip {...tipStyle} formatter={(v: any, _n: any, p: any) => (p.payload.na ? 'N/A' : v)} /><Bar isAnimationActive={false} dataKey="value" fill="#451851" radius={[4, 4, 0, 0]} /></BarChart></ChartBox></ChartCard>
        <div className="overflow-x-auto rounded-card border border-line bg-surface"><table className="w-full min-w-[820px] text-xs"><thead className="bg-surface2 text-muted"><tr><th className="px-2 py-2 text-start font-medium">{labels[dim]}</th>{METRIC_ROWS.filter((m) => ['spend', 'impressions', 'ctr', 'cpm', 'leads', 'cpl', 'qualifiedLeads', 'cpql', 'purchases', 'revenue', 'roas'].includes(m.key)).map((m) => <th key={m.key} className="px-2 text-start font-medium">{m.label}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id} className="border-t border-line"><td className="px-2 py-2 font-medium">{r.name}</td>{METRIC_ROWS.filter((m) => ['spend', 'impressions', 'ctr', 'cpm', 'leads', 'cpl', 'qualifiedLeads', 'cpql', 'purchases', 'revenue', 'roas'].includes(m.key)).map((m) => <td key={m.key} className="px-2 num">{fmt(r.m[m.key], m.fmt)}</td>)}</tr>)}</tbody></table></div></>}
      <p className="text-xs text-muted">{t('t.noAutoWinner')}</p>
    </div>
  );
}

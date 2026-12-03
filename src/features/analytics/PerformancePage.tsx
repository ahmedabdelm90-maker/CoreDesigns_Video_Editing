import { Bar, BarChart, Legend } from 'recharts';
import { useNavigate } from 'react-router-dom';
import { TrendingUp } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { ChartBox, ChartCard, GridLines, XAxis, YAxis, Tooltip, useAxis, tipStyle } from '@/components/charts';
import { Badge } from '@/components/ui/badge';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { fmtMoney, fmtNum, tx } from '@/lib/utils';
import { optTone } from '@/lib/options';

export default function PerformancePage() {
  const { t, L, lang, opt } = useT(); const db = useData((s) => s.db); const nav = useNavigate(); const axis = useAxis();
  const clients = db.clients.filter((c) => c.status !== 'archived');
  const data = clients.map((c) => { const cs = db.campaigns.filter((x) => x.clientId === c.id); const sum = (k: string) => cs.reduce((a, x) => a + (x[k] ?? 0), 0); const sp = sum('a_spend'), rv = sum('a_revenue'), ld = sum('a_leads');
    return { id: c.id, name: c.name, spend: sp, revenue: rv, leads: ld, roas: sp ? rv / sp : null, cpl: ld ? sp / ld : null }; });
  return (
    <div className="space-y-4">
      <PageHeader icon={<TrendingUp size={20} />} title={t('nav.performance')} sub={t('d.demoNote')} />
      <ChartCard title={L({ en: 'Spend vs. revenue by client', ar: 'الإنفاق مقابل الإيراد لكل عميل' })} sub={L({ en: 'Campaign actuals (fictional demo data)', ar: 'الفعلي من الحملات (بيانات وهمية)' })}>
        <ChartBox height={280}><BarChart data={data}><GridLines /><XAxis dataKey="name" {...axis.x} /><YAxis {...axis.y} /><Tooltip {...tipStyle} formatter={(v: any) => fmtNum(v, lang)} /><Legend /><Bar isAnimationActive={false} dataKey="spend" name={L({ en: 'Spend', ar: 'الإنفاق' })} fill="#AE6B61" radius={[4, 4, 0, 0]} /><Bar dataKey="revenue" name={L({ en: 'Revenue', ar: 'الإيراد' })} fill="#451851" radius={[4, 4, 0, 0]} /></BarChart></ChartBox></ChartCard>
      <div className="overflow-x-auto rounded-card border border-line bg-surface"><table className="w-full min-w-[720px] text-sm"><thead className="bg-surface2 text-xs text-muted"><tr>{[t('c.client'), t('nav.campaigns'), 'Spend', 'Leads', 'CPL', 'Revenue', 'ROAS'].map((h) => <th key={h} className="px-3 py-2.5 text-start font-medium">{h}</th>)}</tr></thead>
        <tbody>{data.map((d) => <tr key={d.id} className="cursor-pointer border-t border-line hover:bg-surface2/60" onClick={() => nav(`/c/${d.id}/analytics`)}><td className="px-3 py-2.5 font-medium">{d.name}</td><td className="px-3">{db.campaigns.filter((x) => x.clientId === d.id).length}</td><td className="px-3 num">{fmtMoney(d.spend, lang)}</td><td className="px-3 num">{fmtNum(d.leads, lang)}</td><td className="px-3 num">{d.cpl == null ? 'N/A' : fmtMoney(d.cpl, lang)}</td><td className="px-3 num">{fmtMoney(d.revenue, lang)}</td><td className="px-3 num">{d.roas == null ? 'N/A' : d.roas.toFixed(2)}</td></tr>)}</tbody></table></div>
      <h2 className="text-sm font-semibold">{t('d.upcomingCampaigns')}</h2>
      <div className="grid gap-2 md:grid-cols-2">{db.campaigns.filter((c) => c.status === 'planned' || c.status === 'live').map((c) => <div key={c.id} className="flex items-center gap-2 rounded-card border border-line bg-surface p-3 text-sm"><span className="flex-1 truncate font-medium">{tx(c.name, lang)}</span><span className="text-xs text-muted">{db.clients.find((x) => x.id === c.clientId)?.name}</span><Badge tone={optTone('campaignStatus', c.status)}>{opt('campaignStatus', c.status)}</Badge></div>)}</div>
    </div>
  );
}

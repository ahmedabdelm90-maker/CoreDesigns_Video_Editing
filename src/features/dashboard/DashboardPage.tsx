import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart } from 'recharts';
import { Users, Wallet, CalendarCheck2, Send, Hammer, ShieldCheck, AlarmClock, Megaphone } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress, Avatar } from '@/components/ui/misc';
import { StatCard, ChartCard, ChartBox, GridLines, XAxis, YAxis, Tooltip, useAxis, tipStyle, PALETTE } from '@/components/charts';
import { useT } from '@/hooks';
import { useFilters } from '@/hooks/useFilters';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { OPTIONS } from '@/lib/options';
import { fmtMoney, fmtNum, fmtDate, monthName, today } from '@/lib/utils';
import { isOverdue, involves } from '@/lib/workflow';
import { progressOf } from '@/services/planning';

export default function DashboardPage() {
  const { t, L, lang, opt } = useT();
  const nav = useNavigate();
  const db = useData((s) => s.db);
  const { f, set, clear, active } = useFilters('dashboard');
  const setFilter = useUI((s) => s.setFilter);
  const axis = useAxis();

  const clients = db.clients.filter((c) => c.status !== 'archived');
  const year = f.year && f.year !== 'all' ? +f.year : null;
  const month = f.month && f.month !== 'all' ? +f.month : null;
  const quarter = f.quarter && f.quarter !== 'all' ? +f.quarter : null;

  const content = useMemo(() => db.content.filter((c) => {
    if (f.client && f.client !== 'all' && c.clientId !== f.client) return false;
    if (f.status && f.status !== 'all' && c.stage !== f.status) return false;
    if (f.member && f.member !== 'all' && !involves(c, f.member)) return false;
    const d = c.publishDate ? new Date(c.publishDate) : null;
    if (year && d && d.getFullYear() !== year) return false;
    if (month && d && d.getMonth() + 1 !== month) return false;
    if (quarter && d && Math.ceil((d.getMonth() + 1) / 3) !== quarter) return false;
    return true;
  }), [db.content, f, year, month, quarter]);
  const scopedClients = clients.filter((c) => !f.client || f.client === 'all' || c.id === f.client);
  const campaigns = db.campaigns.filter((c) => !f.client || f.client === 'all' || c.clientId === f.client);

  const counts = {
    planned: content.length,
    published: content.filter((c) => ['published', 'analysis'].includes(c.stage)).length,
    inProd: content.filter((c) => ['selected', 'copywriting', 'production', 'internalReview', 'revision'].includes(c.stage)).length,
    approvals: content.filter((c) => c.stage === 'clientApproval').length,
    overdue: content.filter(isOverdue).length,
  };
  const budget = scopedClients.reduce((a, c) => a + (c.monthlyBudget ?? 0), 0);
  const upcoming = campaigns.filter((c) => c.status === 'planned' || (c.status === 'live' && c.startDate > today()));

  const go = (path: string, filt?: Record<string, string>) => { if (filt) Object.entries(filt).forEach(([k, v]) => setFilter('tasks', k, v)); nav(path); };
  const byStatus = OPTIONS.stage.map((o) => ({ name: L(o.label), value: content.filter((c) => c.stage === o.value).length })).filter((x) => x.value > 0);
  const execution = scopedClients.map((c) => ({ name: c.name, pct: progressOf(db.content.filter((x) => x.clientId === c.id)), color: c.color }));
  const workload = db.team.filter((m) => m.role !== 'client').map((m) => ({ name: m.name.split(' ')[0], open: db.content.filter((c) => involves(c, m.id) && !['published', 'analysis'].includes(c.stage)).length, cap: m.capacity })).filter((x) => x.open > 0);

  return (
    <div className="space-y-5">
      <PageHeader title={t('d.title')} sub={t('d.sub')} actions={<Badge tone="warning">{t('d.demoNote')}</Badge>} />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('c.filters')}>
        <Select aria-label={t('c.client')} className="w-auto" value={f.client ?? 'all'} onChange={(e) => set('client', e.target.value)}><option value="all">{t('c.allClients')}</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select aria-label={t('c.year')} className="w-auto" value={f.year ?? 'all'} onChange={(e) => set('year', e.target.value)}><option value="all">{t('c.year')}: {t('c.all')}</option>{[2026, 2027].map((y) => <option key={y}>{y}</option>)}</Select>
        <Select aria-label={t('c.quarter')} className="w-auto" value={f.quarter ?? 'all'} onChange={(e) => set('quarter', e.target.value)}><option value="all">{t('c.quarter')}: {t('c.all')}</option>{[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}</Select>
        <Select aria-label={t('c.month')} className="w-auto" value={f.month ?? 'all'} onChange={(e) => set('month', e.target.value)}><option value="all">{t('c.month')}: {t('c.all')}</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{monthName(i, lang)}</option>)}</Select>
        <Select aria-label={t('c.member')} className="w-auto" value={f.member ?? 'all'} onChange={(e) => set('member', e.target.value)}><option value="all">{t('c.member')}: {t('c.all')}</option>{db.team.filter((m) => m.role !== 'client').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select>
        <Select aria-label={t('c.status')} className="w-auto" value={f.status ?? 'all'} onChange={(e) => set('status', e.target.value)}><option value="all">{t('c.status')}: {t('c.all')}</option>{OPTIONS.stage.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select>
        {active > 0 && <Button variant="ghost" size="sm" onClick={clear}>{t('c.clear')}</Button>}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-4">
        <StatCard label={t('d.activeClients')} value={fmtNum(scopedClients.filter((c) => c.status === 'active').length, lang)} icon={<Users size={16} />} feature="primary" onClick={() => nav('/clients')} />
        <StatCard label={t('d.budget')} value={fmtMoney(budget, lang)} icon={<Wallet size={16} />} feature="dark" onClick={() => nav('/performance')} />
        <StatCard label={t('d.planned')} value={fmtNum(counts.planned, lang)} icon={<CalendarCheck2 size={16} />} onClick={() => nav('/content-calendar')} />
        <StatCard label={t('d.published')} value={fmtNum(counts.published, lang)} icon={<Send size={16} />} tone="success" onClick={() => go('/tasks', { stage: 'published' })} />
        <StatCard label={t('d.inProduction')} value={fmtNum(counts.inProd, lang)} icon={<Hammer size={16} />} onClick={() => go('/tasks', { stage: 'production' })} />
        <StatCard label={t('d.pendingApprovals')} value={fmtNum(counts.approvals, lang)} icon={<ShieldCheck size={16} />} tone="warning" onClick={() => nav('/approvals')} />
        <StatCard label={t('d.overdueTasks')} value={fmtNum(counts.overdue, lang)} icon={<AlarmClock size={16} />} tone={counts.overdue ? 'danger' : undefined} onClick={() => go('/tasks', { overdue: 'yes' })} />
        <StatCard label={t('d.upcomingCampaigns')} value={fmtNum(upcoming.length, lang)} icon={<Megaphone size={16} />} onClick={() => nav('/performance')} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title={t('d.contentByStatus')} className="lg:col-span-1">
          <ChartBox height={250}><PieChart><Pie isAnimationActive={false} data={byStatus} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>{byStatus.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}</Pie><Tooltip {...tipStyle} /></PieChart></ChartBox>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted">{byStatus.slice(0, 8).map((s, i) => <li key={s.name} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />{s.name} <b className="ms-auto text-ink num">{s.value}</b></li>)}</ul>
        </ChartCard>
        <ChartCard title={t('d.workload')} sub={lang === 'ar' ? 'مهام مفتوحة لكل عضو' : 'Open items per member'} className="lg:col-span-2">
          <ChartBox height={290}><BarChart data={workload} margin={{ left: 0, right: 0 }}><GridLines /><XAxis dataKey="name" {...axis.x} /><YAxis {...axis.y} allowDecimals={false} /><Tooltip {...tipStyle} /><Bar isAnimationActive={false} dataKey="open" fill="#451851" radius={[4, 4, 0, 0]} /></BarChart></ChartBox>
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title={t('d.execution')} className="lg:col-span-1">
          <ul className="space-y-3">{execution.map((e) => <li key={e.name}><div className="mb-1 flex justify-between text-sm"><span>{e.name}</span><span className="num text-muted">{e.pct}%</span></div><Progress value={e.pct} /></li>)}</ul>
        </ChartCard>
        <ChartCard title={t('d.clientPerf')} className="lg:col-span-2">
          <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="text-xs text-muted"><tr>{[t('c.client'), t('cl.manager'), t('cl.budget'), 'Spend ⟶ Revenue (demo)', t('cl.progress')].map((h) => <th key={h} className="px-2 py-2 text-start font-medium">{h}</th>)}</tr></thead>
            <tbody>{scopedClients.map((c) => { const camps = db.campaigns.filter((x) => x.clientId === c.id); const sp = camps.reduce((a, x) => a + (x.a_spend ?? 0), 0), rv = camps.reduce((a, x) => a + (x.a_revenue ?? 0), 0); const m = db.team.find((x) => x.id === c.managerId);
              return <tr key={c.id} className="cursor-pointer border-t border-line hover:bg-surface2/60" onClick={() => nav(`/c/${c.id}/overview`)}>
                <td className="px-2 py-2.5 font-medium"><span className="me-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.name}</td>
                <td className="px-2"><span className="flex items-center gap-1.5">{m && <Avatar name={m.name} size={22} />}{m?.name}</span></td>
                <td className="px-2 num">{fmtMoney(c.monthlyBudget, lang)}</td><td className="px-2 num">{fmtMoney(sp, lang)} ⟶ {fmtMoney(rv, lang)}</td><td className="w-32 px-2"><Progress value={c.progress ?? 0} /></td></tr>; })}</tbody></table></div>
        </ChartCard>
      </div>

      <ChartCard title={t('d.upcomingCampaigns')} sub={t('d.demoNote')}>
        <ul className="divide-y divide-line">{[...campaigns].filter((c) => c.status !== 'completed').sort((a, b2) => (a.startDate > b2.startDate ? 1 : -1)).slice(0, 6).map((c) => (
          <li key={c.id} className="flex cursor-pointer flex-wrap items-center gap-3 py-2.5 text-sm hover:bg-surface2/50" onClick={() => nav(`/c/${c.clientId}/campaigns`)}>
            <span className="font-medium">{L(c.name)}</span><span className="text-muted">{db.clients.find((x) => x.id === c.clientId)?.name}</span><Badge>{opt('campaignStatus', c.status)}</Badge>
            <span className="ms-auto text-xs text-muted num">{fmtDate(c.startDate, lang)} → {fmtDate(c.endDate, lang)} · {fmtMoney(c.budget, lang)}</span></li>))}</ul>
      </ChartCard>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Bar, BarChart } from 'recharts';
import { UsersRound, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { Tabs } from '@/components/ui/tabs';
import { Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress, Avatar } from '@/components/ui/misc';
import { ChartBox, ChartCard, GridLines, XAxis, YAxis, Tooltip, useAxis, tipStyle } from '@/components/charts';
import { useT, useCollection } from '@/hooks';
import { useView } from '@/hooks/useFilters';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { MODULES, ACTIONS, DEFAULT_MATRIX, type Action, type Module } from '@/services/permissions';
import { OPTIONS } from '@/lib/options';
import { cn } from '@/lib/utils';
import { involves, isOverdue } from '@/lib/workflow';
import type { Role } from '@/types';

export default function TeamPage() {
  const { t, L, opt, lang } = useT(); const [tab, setTab] = useView('team', 'members');
  const team = useCollection('team'); const content = useData((s) => s.db.content); const clients = useData((s) => s.db.clients); const axis = useAxis();
  const matrix = useUI((s) => s.matrix) ?? DEFAULT_MATRIX; const setMatrix = useUI((s) => s.setMatrix);
  const [role, setRole] = useState<Role>('accountManager');
  const stats = useMemo(() => team.filter((m) => m.role !== 'client').map((m) => { const mine = content.filter((c) => involves(c, m.id)); const done = mine.filter((c) => ['published', 'analysis', 'approved', 'scheduled'].includes(c.stage)).length; const open = mine.length - done;
    return { id: m.id, name: m.name, role: m.role, total: mine.length, done, open, overdue: mine.filter(isOverdue).length, cap: m.capacity, approvals: content.filter((c) => c.reviewerId === m.id && ['internalReview', 'clientApproval'].includes(c.stage)).length }; }), [team, content]);
  const toggle = (mod: Module, a: Action) => { const cur = matrix[role][mod]; const next = cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]; setMatrix({ ...matrix, [role]: { ...matrix[role], [mod]: next } }); };
  return (
    <div className="space-y-4">
      <PageHeader icon={<UsersRound size={20} />} title={t('nav.team')} />
      <div role="note" className="flex items-start gap-2 rounded-card border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"><ShieldAlert size={18} className="mt-0.5 shrink-0" />{t('tm.warn')}</div>
      <Tabs value={tab} onChange={setTab} items={[{ value: 'members', label: t('tm.members') }, { value: 'workload', label: t('tm.workload') }, { value: 'matrix', label: t('tm.matrix') }]} />
      {tab === 'members' && <CollectionView col="team" module="team" scope="team" />}
      {tab === 'workload' && <div className="space-y-4">
        <ChartCard title={t('tm.workload')} sub={L({ en: 'Open items vs. weekly capacity', ar: 'مهام مفتوحة مقابل الطاقة الأسبوعية' })}><ChartBox height={260}><BarChart data={stats.map((s) => ({ name: s.name.split(' ')[0], open: s.open, cap: s.cap }))}><GridLines /><XAxis dataKey="name" {...axis.x} /><YAxis {...axis.y} allowDecimals={false} /><Tooltip {...tipStyle} /><Bar isAnimationActive={false} dataKey="open" fill="#451851" radius={[4, 4, 0, 0]} /><Bar dataKey="cap" fill="#EFE0CB" radius={[4, 4, 0, 0]} /></BarChart></ChartBox></ChartCard>
        <div className="overflow-x-auto rounded-card border border-line bg-surface"><table className="w-full min-w-[720px] text-sm"><thead className="bg-surface2 text-xs text-muted"><tr>{[t('c.member'), L({ en: 'Role', ar: 'الدور' }), L({ en: 'Assigned', ar: 'المعيّن' }), L({ en: 'Completion', ar: 'الإنجاز' }), t('c.overdue'), L({ en: 'Awaiting my approval', ar: 'بانتظار موافقتي' }), L({ en: 'Clients', ar: 'العملاء' })].map((h) => <th key={h} className="px-3 py-2.5 text-start font-medium">{h}</th>)}</tr></thead>
          <tbody>{stats.map((s) => <tr key={s.id} className="border-t border-line"><td className="px-3 py-2.5"><span className="flex items-center gap-2"><Avatar name={s.name} size={24} />{s.name}</span></td><td className="px-3 text-muted">{opt('role', s.role)}</td><td className="px-3 num">{s.total}</td><td className="w-40 px-3"><Progress value={s.total ? (s.done / s.total) * 100 : 0} tone="success" /></td><td className={cn('px-3 num', s.overdue && 'font-semibold text-danger')}>{s.overdue}</td><td className="px-3 num">{s.approvals}</td><td className="px-3 text-xs text-muted">{team.find((m) => m.id === s.id)?.clientIds?.map((id: string) => clients.find((c) => c.id === id)?.name).filter(Boolean).join('، ')}</td></tr>)}</tbody></table></div></div>}
      {tab === 'matrix' && <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2"><label htmlFor="role" className="text-sm text-muted">{t('tm.roles')}</label><Select id="role" className="w-auto" value={role} onChange={(e) => setRole(e.target.value as Role)}>{OPTIONS.role.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select><Button variant="ghost" size="sm" onClick={() => setMatrix(null)}>{L({ en: 'Reset matrix', ar: 'إعادة ضبط المصفوفة' })}</Button><Badge tone="warning">{t('c.demo')}</Badge></div>
        <div className="overflow-x-auto rounded-card border border-line bg-surface"><table className="w-full min-w-[640px] text-sm"><thead className="bg-surface2 text-xs text-muted"><tr><th className="px-3 py-2.5 text-start font-medium">{L({ en: 'Module', ar: 'الموديول' })}</th>{ACTIONS.map((a) => <th key={a} className="px-3 text-center font-medium">{a}</th>)}</tr></thead>
          <tbody>{MODULES.map((m) => <tr key={m} className="border-t border-line"><td className="px-3 py-2 font-medium">{m}</td>{ACTIONS.map((a) => <td key={a} className="px-3 text-center"><input type="checkbox" aria-label={`${m} ${a}`} checked={matrix[role][m].includes(a)} onChange={() => toggle(m, a)} /></td>)}</tr>)}</tbody></table></div>
        <p className="text-xs text-muted">{lang === 'ar' ? 'التغييرات هنا بتأثر على الواجهة التجريبية (إخفاء أزرار الحذف/التعديل) للعضو المختار في "العرض كـ" — مش حماية حقيقية.' : 'Changes affect the demo UI (hiding edit/delete buttons) for the member selected in "Viewing as" — not real security.'}</p></div>}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Cell, Pie, PieChart, Bar, BarChart } from 'recharts';
import { Share2, Pencil, Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/misc';
import { EntityForm } from '@/components/forms/EntityForm';
import { ChartBox, ChartCard, GridLines, XAxis, YAxis, Tooltip, useAxis, tipStyle, PALETTE } from '@/components/charts';
import { useT, useClientId, useCollection, useCan } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { validateMix } from '@/services/planning';
import { OPTIONS } from '@/lib/options';
import { cn, tx } from '@/lib/utils';
import type { Rec } from '@/types';

const KEYS = OPTIONS.mixKey.map((o) => o.value);

function MixEditor({ plan }: { plan: Rec }) {
  const { t, L, opt } = useT(); const { can } = useCan(); const update = useData((s) => s.update);
  const [mix, setMix] = useState<Record<string, number>>({ ...Object.fromEntries(KEYS.map((k) => [k, 0])), ...(plan.mix ?? {}) });
  useEffect(() => setMix({ ...Object.fromEntries(KEYS.map((k) => [k, 0])), ...(plan.mix ?? {}) }), [plan.id, plan.mix]);
  const { total, valid } = validateMix(mix);
  const dirty = JSON.stringify(mix) !== JSON.stringify({ ...Object.fromEntries(KEYS.map((k) => [k, 0])), ...(plan.mix ?? {}) });
  const data = KEYS.map((k) => ({ name: opt('mixKey', k), value: Number(mix[k]) || 0 }));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-2">
        {KEYS.map((k, i) => (
          <div key={k} className="flex items-center gap-2"><span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: PALETTE[i] }} />
            <label htmlFor={`mix-${k}`} className="flex-1 text-sm">{L(OPTIONS.mixKey[i].label)}</label>
            <input type="range" min={0} max={100} value={mix[k]} onChange={(e) => setMix({ ...mix, [k]: +e.target.value })} className="w-28 accent-[#451851]" aria-label={opt('mixKey', k)} disabled={!can('strategy', 'edit')} />
            <Input id={`mix-${k}`} type="number" min={0} max={100} className="w-20 num" value={mix[k]} disabled={!can('strategy', 'edit')} onChange={(e) => setMix({ ...mix, [k]: Math.max(0, Math.min(100, +e.target.value || 0)) })} /><span className="text-xs text-muted">%</span></div>))}
        <div className={cn('flex items-center justify-between rounded-btn border px-3 py-2 text-sm font-semibold', valid ? 'border-green-300 bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-300' : 'border-red-300 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300')} role="status">
          <span>{t('c.total')}: <span className="num">{total}%</span></span>{!valid && <span className="text-xs font-normal">{t('so.mixTotal')}</span>}</div>
        <div className="flex gap-2"><Button size="sm" disabled={!valid || !dirty} onClick={() => { update('socialPlans', plan.id, { mix }); toast.success(t('c.saved')); }}>{t('so.saveMix')}</Button>{dirty && <Button size="sm" variant="ghost" onClick={() => setMix({ ...Object.fromEntries(KEYS.map((k) => [k, 0])), ...(plan.mix ?? {}) })}>{t('c.cancel')}</Button>}</div>
      </div>
      <ChartBox height={240}><PieChart><Pie isAnimationActive={false} data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>{data.map((_, i) => <Cell key={i} fill={PALETTE[i]} />)}</Pie><Tooltip {...tipStyle} formatter={(v: any) => `${v}%`} /></PieChart></ChartBox>
    </div>
  );
}

export default function SocialPage() {
  const { t, L, lang, opt } = useT(); const cid = useClientId()!; const { can } = useCan();
  const plans = useCollection('socialPlans', cid); const pillars = useCollection('pillars', cid);
  const remove = useData((s) => s.remove);
  const [sel, setSel] = useState<string | null>(null); const [edit, setEdit] = useState<{ rec?: Rec } | null>(null); const [del, setDel] = useState<Rec | null>(null);
  const axis = useAxis();
  const current = useMemo(() => plans.find((p) => p.id === sel) ?? plans[0], [plans, sel]);
  const freq = plans.map((p) => ({ name: opt('platform', p.platform), value: p.frequency ?? 0 }));
  return (
    <div className="space-y-4">
      <PageHeader icon={<Share2 size={20} />} title={t('nav.social')} sub={L({ en: 'Platform roles, content mix, frequency and community strategy', ar: 'أدوار المنصات وتوزيع المحتوى والتكرار واستراتيجية المجتمع' })}
        actions={can('strategy', 'create') && <Button onClick={() => setEdit({})}><Plus size={16} />{L({ en: 'Add platform', ar: 'إضافة منصة' })}</Button>} />
      {plans.length === 0 ? <EmptyState title={t('c.empty')} hint={t('c.emptyHint')} action={t('c.new')} onAction={() => setEdit({})} /> : <>
        <div className="grid gap-3 md:grid-cols-3">
          {plans.map((p) => (
            <button key={p.id} onClick={() => setSel(p.id)} className={cn('rounded-card border bg-surface p-4 text-start transition-shadow hover:shadow-md', current?.id === p.id ? 'border-brand ring-1 ring-brand/30' : 'border-line')} aria-pressed={current?.id === p.id}>
              <div className="flex items-center justify-between"><h3 className="font-semibold">{opt('platform', p.platform)}</h3><Badge tone="brand">{p.frequency ?? 0}/{L({ en: 'wk', ar: 'أسبوع' })}</Badge></div>
              <p className="mt-2 line-clamp-2 text-[13px] text-muted">{tx(p.role, lang)}</p></button>))}
        </div>
        {current && (
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2"><CardHeader title={`${opt('platform', current.platform)} — ${t('so.role')}`} action={<div className="flex gap-1">{can('strategy', 'edit') && <Button variant="ghost" size="sm" onClick={() => setEdit({ rec: current })}><Pencil size={13} />{t('c.edit')}</Button>}{can('strategy', 'delete') && <Button variant="ghost" size="sm" onClick={() => setDel(current)}><Trash2 size={13} /></Button>}</div>} />
              <CardBody><dl className="grid gap-3 text-sm sm:grid-cols-2">
                {[['role', L({ en: 'Strategic role', ar: 'الدور الاستراتيجي' })], ['objective', L({ en: 'Objective', ar: 'الهدف' })], ['community', L({ en: 'Community management', ar: 'إدارة المجتمع' })], ['organic', L({ en: 'Organic growth', ar: 'النمو العضوي' })], ['distribution', L({ en: 'Distribution', ar: 'التوزيع' })]].map(([k, l]) => <div key={k}><dt className="text-xs text-muted">{l}</dt><dd className="mt-0.5">{tx(current[k], lang) || '—'}</dd></div>)}
                <div><dt className="text-xs text-muted">{L({ en: 'KPIs', ar: 'المؤشرات' })}</dt><dd className="mt-0.5 flex flex-wrap gap-1">{(current.kpis ?? []).map((k: any, i: number) => <Badge key={i}>{tx(k, lang)}</Badge>)}</dd></div>
                <div><dt className="text-xs text-muted">{L({ en: 'Journey stages', ar: 'مراحل الرحلة' })}</dt><dd className="mt-0.5 flex flex-wrap gap-1">{(current.journey ?? []).map((k: string) => <Badge key={k} tone="info">{opt('journey', k)}</Badge>)}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-muted">{t('nav.creative')}</dt><dd className="mt-0.5 flex flex-wrap gap-1">{(current.pillarIds?.length ? current.pillarIds : pillars.map((p) => p.id)).map((id: string) => <Badge key={id} tone="brand">{tx(pillars.find((p) => p.id === id)?.name, lang)}</Badge>)}</dd></div>
              </dl></CardBody></Card>
            <ChartCard title={L({ en: 'Publishing frequency', ar: 'تكرار النشر' })}><ChartBox height={200}><BarChart data={freq}><GridLines /><XAxis dataKey="name" {...axis.x} /><YAxis {...axis.y} allowDecimals={false} /><Tooltip {...tipStyle} /><Bar isAnimationActive={false} dataKey="value" fill="#AE6B61" radius={[4, 4, 0, 0]} /></BarChart></ChartBox></ChartCard>
            <Card className="lg:col-span-3"><CardHeader title={`${t('so.mix')} — ${opt('platform', current.platform)}`} sub={t('so.mixBody')} /><CardBody><MixEditor plan={current} /></CardBody></Card>
          </div>)}
      </>}
      {edit && <EntityForm col="socialPlans" open record={edit.rec} clientId={cid} defaults={{ mix: { educational: 30, promotional: 25, socialProof: 20, behindScenes: 15, entertainment: 10 } }} onOpenChange={(o) => !o && setEdit(null)} onSaved={(r) => { setSel(r.id); toast.success(t('c.saved')); }} />}
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t('c.deleteTitle')} body={t('c.deleteBody')} confirmLabel={t('c.delete')} onConfirm={() => { if (del) { remove('socialPlans', del.id); setSel(null); toast.success(t('c.deleted')); } }} />
    </div>
  );
}

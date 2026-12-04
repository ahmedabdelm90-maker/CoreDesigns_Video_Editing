import { useMemo, useState } from 'react';
import { tx } from '@/lib/utils';
import { useParams } from 'react-router-dom';
import { Bar, BarChart, Legend } from 'recharts';
import { FileText, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { ContactWhatsApp } from '@/features/portal/ui/ContactWhatsApp';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Select, Textarea } from '@/components/ui/input';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Progress } from '@/components/ui/misc';
import { ChartBox, GridLines, XAxis, YAxis, Tooltip, useAxis, tipStyle } from '@/components/charts';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { OPTIONS } from '@/lib/options';
import { buildReport } from '@/services/reports';
import { cn } from '@/lib/utils';

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="print-page"><h3 className="mb-2 border-b border-line pb-1 text-sm font-semibold text-primary dark:text-brand">{title}</h3>{children}</section>;

export default function ReportsPage({ mode = 'client' }: { mode?: 'client' | 'global' }) {
  const { t, L, lang } = useT(); const params = useParams(); const db = useData((s) => s.db); const axis = useAxis();
  const clients = db.clients.filter((c) => c.status !== 'archived');
  const [clientId, setClientId] = useState(mode === 'client' ? params.clientId! : clients[0]?.id);
  const [scope, setScope] = useState('all'); const [template, setTemplate] = useState('monthly'); const [generated, setGenerated] = useState(false);
  const scopeOffers = db.offers.filter((o) => o.clientId === clientId && o.archived !== 'yes');
  const scopeName = scope === '__brand' ? t('of.scopeBrand') : tx(db.offers.find((o) => o.id === scope)?.name, lang);
  const base0 = useMemo(() => (generated && clientId ? buildReport(db, clientId, template, lang, scope) : null), [generated, db, clientId, template, lang, scope]);
  const base = base0 && scope !== 'all' ? { ...base0, title: `${base0.title} — ${scopeName}` } : base0;
  const [edits, setEdits] = useState<Record<string, string>>({});
  const text = (k: string, def: string) => edits[`${clientId}:${template}:${lang}:${k}`] ?? def;
  const setText = (k: string, v: string) => setEdits({ ...edits, [`${clientId}:${template}:${lang}:${k}`]: v });
  const create = useData((s) => s.create);
  const save = () => { if (!base) return; create('reports', { clientId, template, offerScope: scope, title: base.title, savedAt: new Date().toISOString(), edits }); toast.success(t('c.saved')); };

  return (
    <div className="space-y-4">
      <PageHeader icon={<FileText size={20} />} title={t('nav.reports')} sub={L({ en: 'Report templates built from the selected client\'s data. PDF export uses the browser\'s Print → Save as PDF.', ar: 'قوالب تقارير مبنية على بيانات العميل. تصدير PDF بيتم من طباعة المتصفح ← حفظ كـ PDF.' })}  actions={clientId ? <ContactWhatsApp clientId={clientId} event="monthlyReport" vars={{ report_url: `${window.location.origin}/portal/${clientId}/reports` }} relatedKind="report" label={L({ en: 'Share via WhatsApp', ar: 'إرسال عبر واتساب' })} /> : undefined} />
      <Card className="no-print"><CardHeader title={t('rp.templates')} /><CardBody>
        <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{OPTIONS.reportTemplate.map((o) => <button key={o.value} onClick={() => { setTemplate(o.value); setGenerated(false); }} aria-pressed={template === o.value} className={cn('rounded-btn border px-3 py-2 text-start text-sm', template === o.value ? 'border-brand bg-primary-soft/60 font-semibold' : 'border-line hover:bg-surface2')}>{L(o.label)}</button>)}</div>
        <div className="flex flex-wrap items-center gap-2">{mode === 'global' && <Select aria-label={t('c.client')} className="w-auto" value={clientId} onChange={(e) => { setClientId(e.target.value); setGenerated(false); }}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}
          <Select aria-label={t('of.report.scope')} className="w-auto min-w-[200px]" value={scope} onChange={(e) => { setScope(e.target.value); setGenerated(false); }}><option value="all">{t('of.report.scope')}: {t('of.scopeAll')}</option><option value="__brand">{t('of.scopeBrand')}</option>{scopeOffers.map((o) => <option key={o.id} value={o.id}>{tx(o.name, lang)}</option>)}</Select>
          <Button onClick={() => setGenerated(true)}>{t('rp.generate')}</Button>{base && <><Button variant="outline" onClick={() => window.print()}><Printer size={15} />{t('c.print')}</Button><Button variant="outline" onClick={save}>{t('c.save')}</Button></>}</div></CardBody></Card>

      {base && (
        <article className="space-y-5 rounded-card border border-line bg-surface p-6 print:border-0" data-testid="report">
          <header className="border-b-2 border-primary pb-3"><p className="text-xs uppercase tracking-widest text-accent">STRATEGY OS · {t('c.demo')}</p><h2 className="mt-1 text-2xl font-bold text-primary dark:text-brand">{base.title}</h2><p className="text-sm text-muted">{t('rp.period')}: {base.period}</p></header>
          <Block title={t('rp.exec')}><Textarea rows={4} value={text('summary', base.summary)} onChange={(e) => setText('summary', e.target.value)} aria-label={t('rp.exec')} /></Block>
          <Block title={t('rp.objectives')}><ul className="list-disc space-y-1 ps-5 text-sm">{base.objectives.length ? base.objectives.map((o, i) => <li key={i}>{o}</li>) : <li className="text-muted">—</li>}</ul></Block>
          <Block title={t('rp.tva')}><div className="space-y-3">{base.tva.map((r) => <div key={r.label}><div className="mb-1 flex justify-between text-sm"><span>{r.label}</span><span className="num text-muted">{r.actual} / {r.target} {r.pct != null && `(${r.pct}%)`}</span></div><Progress value={r.pct ?? 0} tone={r.pct != null && r.pct >= 90 ? 'success' : 'warning'} /></div>)}</div></Block>
          <Block title={t('rp.metrics')}><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{base.metrics.map((m) => <div key={m.label} className="rounded-btn border border-line p-3"><div className="text-xs text-muted">{m.label}</div><div className="mt-1 text-lg font-semibold num">{m.value}</div></div>)}</div></Block>
          <Block title={`${t('rp.charts')} — ${base.chart.title}`}>{base.chart.data.length === 0 ? <p className="text-sm text-muted">—</p> : <ChartBox height={240}><BarChart data={base.chart.data}><GridLines /><XAxis dataKey="name" {...axis.x} interval={0} /><YAxis {...axis.y} /><Tooltip {...tipStyle} /><Bar isAnimationActive={false} dataKey="value" name={base.chart.series2 ? L({ en: 'Spend', ar: 'الإنفاق' }) : base.chart.title} fill="#451851" radius={[4, 4, 0, 0]} />{base.chart.series2 && <Bar dataKey="value2" name={base.chart.series2} fill="#AE6B61" radius={[4, 4, 0, 0]} isAnimationActive={false} />}{base.chart.series2 && <Legend />}</BarChart></ChartBox>}</Block>
          {([['insights', 'rp.insights', base.insights], ['problems', 'rp.problems', base.problems], ['learnings', 'rp.learnings', base.learnings], ['recs', 'rp.recs', base.recs], ['next', 'rp.next', base.next]] as const).map(([k, tk, arr]) => (
            <Block key={k} title={t(tk)}><Textarea rows={Math.max(3, arr.length + 1)} value={text(k, arr.map((x) => `- ${x}`).join('\n'))} onChange={(e) => setText(k, e.target.value)} aria-label={t(tk)} /></Block>))}
          <footer className="border-t border-line pt-2 text-[11px] text-muted">{t('demo.banner')}</footer>
        </article>)}
    </div>
  );
}

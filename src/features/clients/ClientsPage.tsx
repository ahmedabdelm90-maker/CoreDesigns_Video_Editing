import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Archive, ArchiveRestore, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Progress, Avatar } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { useFilters } from '@/hooks/useFilters';
import { fmtDate, fmtMoney, tx } from '@/lib/utils';
import { optTone } from '@/lib/options';
import { isOverdue } from '@/lib/workflow';
import type { Rec } from '@/types';
import { Users } from 'lucide-react';

export default function ClientsPage() {
  const { t, lang, opt } = useT();
  const nav = useNavigate();
  const db = useData((s) => s.db); const update = useData((s) => s.update); const removeDraft = useData((s) => s.remove); const drafts = db.onboardingDrafts;
  const { f, set } = useFilters('clients');
  const showArchived = f.showArchived === 'yes';
  const [arch, setArch] = useState<Rec | null>(null);

  const card = (c: Rec, actions: React.ReactNode) => {
    const m = db.team.find((x) => x.id === c.managerId);
    const items = db.content.filter((x) => x.clientId === c.id);
    const deadlines = items.filter((x) => x.dueDate >= '2026-12-03' && !['published', 'analysis'].includes(x.stage)).sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1)).slice(0, 2);
    return (
      <div className="flex h-full flex-col rounded-card border border-line bg-surface p-4 transition-shadow hover:shadow-md" data-testid="client-card">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white" style={{ background: c.color }} aria-hidden>{c.name.slice(0, 2).toUpperCase()}</div>
          <div className="min-w-0 flex-1"><h3 className="truncate font-semibold">{c.name}</h3><p className="truncate text-xs text-muted">{tx(c.industry, lang)}</p></div>
          <Badge tone={optTone('clientStatus', c.status)}>{opt('clientStatus', c.status)}</Badge>{actions}
        </div>
        <p className="mt-3 line-clamp-2 text-[13px]"><span className="text-muted">{t('cl.objective')}: </span>{c.objective}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div><dt className="text-muted">{t('cl.manager')}</dt><dd className="mt-0.5 flex items-center gap-1.5 font-medium">{m && <Avatar name={m.name} size={20} />}{m?.name ?? '—'}</dd></div>
          <div><dt className="text-muted">{t('cl.budget')}</dt><dd className="mt-0.5 font-medium num">{fmtMoney(c.monthlyBudget, lang)}</dd></div>
          <div className="col-span-2"><dt className="text-muted">{t('cl.contract')}</dt><dd className="mt-0.5 font-medium num">{fmtDate(c.contractStart, lang, { month: 'short', year: 'numeric' })} → {fmtDate(c.contractEnd, lang, { month: 'short', year: 'numeric' })}</dd></div>
        </dl>
        <div className="mt-3"><div className="mb-1 flex justify-between text-xs"><span className="text-muted">{t('cl.progress')}</span><span className="num">{c.progress ?? 0}%</span></div><Progress value={c.progress ?? 0} /></div>
        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
          <Badge tone={items.filter((x) => x.stage === 'clientApproval').length ? 'warning' : 'neutral'}>{t('cl.approvals')}: {items.filter((x) => x.stage === 'clientApproval').length}</Badge>
          {items.filter(isOverdue).length > 0 && <Badge tone="danger">{t('c.overdue')}: {items.filter(isOverdue).length}</Badge>}
        </div>
        {deadlines.length > 0 && <ul className="mt-2 space-y-0.5 text-xs text-muted">{deadlines.map((d) => <li key={d.id} className="truncate">• {fmtDate(d.dueDate, lang)} — {tx(d.title, lang)}</li>)}</ul>}
        <Button className="mt-auto w-full" variant="outline" size="sm" onClick={() => nav(`/c/${c.id}/overview`)}><ExternalLink size={14} />{t('c.openWorkspace')}</Button>
      </div>
    );
  };

  return (
    <div>
      <PageHeader icon={<Users size={20} />} title={t('nav.clients')} sub={t('demo.banner')} />
      {drafts.length > 0 && <Card className="mb-4" data-testid="onboarding-drafts"><CardBody className="space-y-2"><div className="text-sm font-medium">{lang === 'ar' ? 'مسودات إضافة عملاء' : 'Client onboarding drafts'}</div>
        <ul className="divide-y divide-line text-sm">{drafts.map((d) => <li key={d.id} className="flex items-center gap-2 py-1.5"><span className="min-w-0 flex-1 truncate" dir="auto">{d.name}</span><Badge tone="neutral">{d.source === 'brief' ? (lang === 'ar' ? 'من بريف' : 'From brief') : (lang === 'ar' ? 'يدوي' : 'Manual')}</Badge><Button size="sm" variant="outline" onClick={() => nav(`/clients/new/classic?draft=${d.id}`)}>{lang === 'ar' ? 'استكمال' : 'Resume'}</Button><Button size="sm" variant="ghost" onClick={() => removeDraft('onboardingDrafts', d.id)}>{t('c.delete')}</Button></li>)}</ul></CardBody></Card>}
      {db.onboardings.some((o) => o.status === 'draft') && <Card className="mb-4" data-testid="onboarding-drafts-v2"><CardBody className="space-y-2"><div className="text-sm font-medium">{lang === 'ar' ? 'تجهيز عملاء غير مكتمل' : 'Incomplete client onboardings'}</div>
        <ul className="divide-y divide-line text-sm">{db.onboardings.filter((o) => o.status === 'draft').map((o) => <li key={o.id} className="flex items-center gap-2 py-1.5"><span className="min-w-0 flex-1 truncate" dir="auto">{o.name || (lang === 'ar' ? 'مسودة بدون اسم' : 'Untitled draft')}</span><Badge tone="neutral">{(lang === 'ar' ? 'الخطوة ' : 'Step ')}{(o.step ?? 0) + 1}/8</Badge><Button size="sm" variant="outline" onClick={() => nav(`/clients/new?o=${o.id}`)}>{lang === 'ar' ? 'استكمال' : 'Resume'}</Button></li>)}</ul></CardBody></Card>}
      <CollectionView col="clients" module="clients" scope="clients" filter={(r) => showArchived || r.status !== 'archived'} renderCard={card} onCreate={() => nav('/clients/new')} addLabel={t('cl.add')}
        onOpen={(r) => nav(`/c/${r.id}/overview`)}
        toolbarExtra={<label className="flex items-center gap-1.5 text-[13px] text-muted"><input type="checkbox" checked={showArchived} onChange={(e) => set('showArchived', e.target.checked ? 'yes' : 'no')} />{t('cl.showArchived')}</label>}
        extraActions={(r) => [r.status === 'archived'
          ? { label: t('c.restore'), icon: <ArchiveRestore size={14} />, onClick: () => { update('clients', r.id, { status: 'active' }); toast.success(t('c.restore')); } }
          : { label: t('c.archive'), icon: <Archive size={14} />, onClick: () => setArch(r) }]} />
      <ConfirmDialog open={!!arch} onOpenChange={(o) => !o && setArch(null)} title={t('cl.archiveTitle')} body={t('cl.archiveBody')} confirmLabel={t('c.archive')} danger={false}
        onConfirm={() => { if (arch) { update('clients', arch.id, { status: 'archived' }); toast.success(t('c.archive')); } }} />
    </div>
  );
}

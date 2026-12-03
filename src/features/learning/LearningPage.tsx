import { useState } from 'react';
import { BookOpenCheck } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { RecordDetail } from '@/components/shared/RecordDetail';
import { EntityForm } from '@/components/forms/EntityForm';
import { Tabs } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody } from '@/components/ui/card';
import { useT, useClientId, useCollection } from '@/hooks';
import { useView } from '@/hooks/useFilters';
import { optTone } from '@/lib/options';
import { fmtDate, tx } from '@/lib/utils';
import type { Rec } from '@/types';

const TABS: { v: string; kind?: string; k: string }[] = [{ v: 'all', k: 'l.all' }, { v: 'winningAngle', kind: 'winningAngle', k: 'l.winningAngles' }, { v: 'winningHook', kind: 'winningHook', k: 'l.winningHooks' }, { v: 'winningTopic', kind: 'winningTopic', k: 'l.winningTopics' }, { v: 'failed', kind: 'failed', k: 'l.failed' }, { v: 'audience', kind: 'audience', k: 'l.insights' }, { v: 'optimization', kind: 'optimization', k: 'l.optimization' }, { v: 'decision', kind: 'decision', k: 'l.decisions' }];

export default function LearningPage() {
  const { t, lang, opt, L } = useT(); const cid = useClientId()!;
  const rows = useCollection('learnings', cid);
  const [tab, setTab] = useView(`learn:${cid}`, 'all');
  const [detail, setDetail] = useState<Rec | null>(null); const [edit, setEdit] = useState<Rec | null>(null);
  const live = detail ? rows.find((r) => r.id === detail.id) ?? detail : null;
  const cur = TABS.find((x) => x.v === tab) ?? TABS[0];
  return (
    <div className="space-y-3">
      <PageHeader icon={<BookOpenCheck size={20} />} title={t('nav.learning')} sub={L({ en: 'Permanent strategic memory — every new monthly plan starts from what was learned.', ar: 'ذاكرة استراتيجية دائمة — كل خطة شهرية جديدة بتبدأ من اللي اتعلمناه.' })} />
      <Tabs items={TABS.map((x) => ({ value: x.v, label: t(x.k), count: x.kind ? rows.filter((r) => r.kind === x.kind).length : rows.length }))} value={tab} onChange={setTab} />
      <CollectionView key={tab} col="learnings" module="learning" scope={`learn:${cid}:${tab}`} clientId={cid} filter={(r) => !cur.kind || r.kind === cur.kind} onOpen={setDetail} defaults={{ date: '2026-12-03', kind: cur.kind ?? 'optimization', confidence: 'medium' }}
        renderCard={(r, actions) => (
          <Card className="h-full cursor-pointer hover:shadow-md" ><CardBody onClick={() => setDetail(r)}>
            <div className="flex items-center justify-between gap-2"><Badge tone={optTone('learningKind', r.kind)}>{opt('learningKind', r.kind)}</Badge><span onClick={(e) => e.stopPropagation()}>{actions}</span></div>
            <p className="mt-2 line-clamp-4 text-sm font-medium">{tx(r.learning, lang)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted"><span className="num">{fmtDate(r.date, lang, { day: 'numeric', month: 'short', year: 'numeric' })}</span><Badge tone={optTone('confidence', r.confidence)}>{opt('confidence', r.confidence)}</Badge>{r.decision && <Badge tone={optTone('decision', r.decision)}>{opt('decision', r.decision)}</Badge>}</div></CardBody></Card>)} />
      {live && !edit && <RecordDetail col="learnings" module="learning" rec={live} onClose={() => setDetail(null)} onEdit={() => setEdit(live)} />}
      {edit && <EntityForm col="learnings" open record={edit} clientId={cid} onOpenChange={(o) => { if (!o) { setEdit(null); setDetail(null); } }} />}
    </div>
  );
}

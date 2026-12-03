import { useState } from 'react';
import { FlaskConical, Info } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { RecordDetail } from '@/components/shared/RecordDetail';
import { EntityForm } from '@/components/forms/EntityForm';
import { Badge } from '@/components/ui/badge';
import { useT, useClientId, useCollection, useRecordTitle } from '@/hooks';
import { deriveMetrics, suggestDecision } from '@/services/metrics';
import { optTone } from '@/lib/options';
import { fmtMoney, fmtNum, fmtPct } from '@/lib/utils';
import type { Rec } from '@/types';

export const METRIC_ROWS: { key: string; label: string; fmt: 'money' | 'num' | 'pct' | 'x'; better: 'hi' | 'lo' }[] = [
  { key: 'spend', label: 'Spend', fmt: 'money', better: 'lo' }, { key: 'reach', label: 'Reach', fmt: 'num', better: 'hi' }, { key: 'impressions', label: 'Impressions', fmt: 'num', better: 'hi' }, { key: 'frequency', label: 'Frequency', fmt: 'x', better: 'lo' },
  { key: 'cpm', label: 'CPM', fmt: 'money', better: 'lo' }, { key: 'ctr', label: 'CTR', fmt: 'pct', better: 'hi' }, { key: 'cpc', label: 'CPC', fmt: 'money', better: 'lo' }, { key: 'hookRate', label: 'Hook Rate', fmt: 'pct', better: 'hi' },
  { key: 'holdRate', label: 'Video Hold Rate', fmt: 'pct', better: 'hi' }, { key: 'leads', label: 'Leads', fmt: 'num', better: 'hi' }, { key: 'cpl', label: 'CPL', fmt: 'money', better: 'lo' }, { key: 'qualifiedLeads', label: 'Qualified Leads', fmt: 'num', better: 'hi' },
  { key: 'cpql', label: 'Cost / Qualified Lead', fmt: 'money', better: 'lo' }, { key: 'purchases', label: 'Purchases', fmt: 'num', better: 'hi' }, { key: 'cpa', label: 'CPA', fmt: 'money', better: 'lo' }, { key: 'convRate', label: 'Conversion Rate', fmt: 'pct', better: 'hi' },
  { key: 'revenue', label: 'Revenue', fmt: 'money', better: 'hi' }, { key: 'roas', label: 'ROAS', fmt: 'x', better: 'hi' },
];
export function useFmt() {
  const { lang } = useT();
  return (v: number | null | undefined, f: 'money' | 'num' | 'pct' | 'x') => v == null ? 'N/A' : f === 'money' ? fmtMoney(v, lang) : f === 'pct' ? fmtPct(v, lang, 2) : f === 'x' ? fmtNum(+v.toFixed(2), lang) : fmtNum(v, lang);
}

export default function TestingPage() {
  const { t, L, lang, opt } = useT(); const cid = useClientId()!; const title = useRecordTitle(); const fmt = useFmt();
  const [detail, setDetail] = useState<Rec | null>(null); const [edit, setEdit] = useState<Rec | null>(null);
  const tests = useCollection('tests', cid); const live = detail ? tests.find((x) => x.id === detail.id) ?? detail : null;
  return (
    <div className="space-y-3">
      <PageHeader icon={<FlaskConical size={20} />} title={t('nav.testing')} sub={t('t.noAutoWinner')} />
      <CollectionView col="tests" module="testing" scope={`tests:${cid}`} clientId={cid} onOpen={setDetail} defaults={{ status: 'planned', decision: 'insufficient' }} />
      {live && !edit && (() => {
        const c = deriveMetrics(live, 'c'), v = deriveMetrics(live, 'v'); const sd = suggestDecision(live);
        return (
          <RecordDetail col="tests" module="testing" rec={live} onClose={() => setDetail(null)} onEdit={() => setEdit(live)}
            header={<div className="space-y-3">
              <div className="rounded-card border border-line bg-surface2/60 p-3 text-sm"><div className="mb-1 flex items-center gap-2 font-semibold"><Info size={14} />{t('t.winner')}: <Badge tone={optTone('decision', sd.decision)}>{opt('decision', sd.decision)}</Badge></div>
                <ul className="list-disc space-y-0.5 ps-5 text-xs text-muted">{(lang === 'ar' ? sd.reasonsAr : sd.reasons).map((r, i) => <li key={i}>{r}</li>)}</ul><p className="mt-1 text-[11px] text-muted">{t('t.noAutoWinner')}</p></div>
              <div className="overflow-x-auto rounded-btn border border-line"><table className="w-full min-w-[420px] text-xs"><thead className="bg-surface2 text-muted"><tr><th className="px-2 py-1.5 text-start font-medium">{t('a.metric')}</th><th className="px-2 text-start font-medium">Control · {title('concepts', live.controlId)}</th><th className="px-2 text-start font-medium">Variant · {title('concepts', live.variantId)}</th></tr></thead>
                <tbody>{METRIC_ROWS.map((m) => { const a = (c as any)[m.key] as number | null, b2 = (v as any)[m.key] as number | null; const win = a != null && b2 != null && a !== b2 ? ((m.better === 'hi') === (b2 > a) ? 'v' : 'c') : null;
                  return <tr key={m.key} className="border-t border-line"><td className="px-2 py-1.5 text-muted">{m.label}</td><td className={`px-2 num ${win === 'c' ? 'font-semibold text-success' : ''}`}>{fmt(a, m.fmt)}</td><td className={`px-2 num ${win === 'v' ? 'font-semibold text-success' : ''}`}>{fmt(b2, m.fmt)}</td></tr>; })}</tbody></table></div>
              <p className="text-[11px] text-muted">{L({ en: 'Green = better value on that metric only; it is not a verdict. N/A = data unavailable (not zero).', ar: 'الأخضر = أفضل قيمة في المؤشر ده فقط، مش حكم نهائي. N/A = البيانات غير متاحة (مش صفر).' })}</p></div>} />);
      })()}
      {edit && <EntityForm col="tests" open record={edit} clientId={cid} onOpenChange={(o) => { if (!o) { setEdit(null); setDetail(null); } }} />}
    </div>
  );
}

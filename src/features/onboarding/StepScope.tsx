import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FileDown, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useData } from '@/stores/dataStore';
import { downloadDocx, downloadPdf } from '../documents/browser';
import type { DocModel } from '../documents/model';
import { appendixBlocks } from '../contracts/generate';
import { useProvider } from '../agreements/store';
import type { ContractSnapshot } from '../contracts/types';
import { ScopeEditor, ScopeBadge } from './ScopeEditor';
import type { OnboardingData } from './model';
import type { StepProps } from './stepProps';

/** Scope of work as a stand-alone document (also reused as the contract appendix). */
export function scopeDoc(d: Pick<OnboardingData, 'services' | 'business'>, provider: ReturnType<typeof useProvider>, lang: 'ar' | 'en'): DocModel {
  const ar = lang === 'ar'; const snap = { services: d.services.map((s) => ({ ...s, clientId: '', order: 0, createdAt: '', updatedAt: '' })), provider } as unknown as ContractSnapshot; const title = ar ? `نطاق العمل — ${d.business.brandName}` : `Scope of Work — ${d.business.brandName}`;
  return { lang, title, meta: { subject: title, author: provider.legalName || provider.commercialName }, header: { logo: provider.logo, text: provider.commercialName || provider.legalName }, footer: { text: provider.footer, pageNumbers: true }, blocks: [{ k: 'title', runs: [{ t: title }] }, ...appendixBlocks(snap, ar)] };
}
export default function StepScope({ data, setData, lang }: StepProps) {
  const ar = lang === 'ar'; const team = useData((s) => s.db.team); const provider = useProvider(); const [open, setOpen] = useState<string | null>(data.services[0]?.id ?? null); const [busy, setBusy] = useState(false);
  const doc = useMemo(() => scopeDoc(data, provider, lang), [data, provider, lang]);
  if (!data.services.length) return <Card><CardBody className="text-sm text-muted">{ar ? 'اختار خدمة واحدة على الأقل في خطوة "الخدمات المطلوبة" عشان نقترح نطاق العمل.' : 'Select at least one service in "Required Services" to get a proposed scope.'}</CardBody></Card>;
  const exp = async (k: 'pdf' | 'docx') => { setBusy(true); try { await (k === 'pdf' ? downloadPdf : downloadDocx)(doc, `scope-of-work-${data.business.brandName || 'client'}`); } catch { toast.error(ar ? 'تعذر إنشاء الملف' : 'Could not generate the file'); } finally { setBusy(false); } };
  return (
    <div className="space-y-3" data-testid="step-scope">
      <Card><CardBody className="flex flex-wrap items-center gap-2 text-sm"><FileText size={16} className="text-brand" /><span className="flex-1 text-muted">{ar ? 'نطاق العمل مقترح تلقائيًا من قوالب الخدمات — عدّل أي جزء قبل الاعتماد. لكل خدمة جدولها الزمني.' : 'The scope is proposed from service templates — edit any part before approval. Each service has its own timeline.'}</span>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => exp('docx')} data-testid="scope-docx"><FileDown size={13} />Word</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => exp('pdf')} data-testid="scope-pdf"><FileDown size={13} />PDF</Button></CardBody></Card>
      {data.services.map((s) => { const o = open === s.id; return (
        <Card key={s.id} data-testid={`scope-${s.serviceId}`}>
          <button type="button" aria-expanded={o} className="flex w-full items-center gap-2 px-4 py-3 text-start" onClick={() => setOpen(o ? null : s.id)}>{o ? <ChevronDown size={16} /> : <ChevronRight size={16} className="rtl:rotate-180" />}<span className="flex-1 text-sm font-semibold">{ar ? s.name.ar : s.name.en}</span><ScopeBadge s={s} ar={ar} /></button>
          {o && <CardBody className="border-t border-line"><ScopeEditor svc={s} lang={lang} team={team as unknown as { id: string; name: unknown }[]} onChange={(n) => setData((d) => ({ ...d, services: d.services.map((x) => (x.id === n.id ? n : x)) }))} /></CardBody>}
        </Card>); })}
    </div>
  );
}

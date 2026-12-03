import { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Field } from '@/components/ui/input';
import { cn, uid } from '@/lib/utils';
import { useCatalog } from '../agreements/store';
import { defaultScope, categoryName, type ServiceDef } from '../agreements/services';
import { emptyPricing } from '../agreements/finance';
import { norm } from './search';
import type { ServiceDraft } from './model';
import type { StepProps } from './stepProps';

export const newServiceDraft = (def: Pick<ServiceDef, 'id' | 'categoryId' | 'name'> & { custom?: boolean }, ar: boolean): ServiceDraft => { const id = uid('cs'); return { id, serviceId: def.id, custom: !!def.custom, name: def.name, categoryId: def.categoryId, scope: defaultScope(def, ar), pricing: emptyPricing(id) }; };

/** Searchable multi-select over the (admin-managed) catalog, plus free custom services. No packages and no fixed prices. */
export default function StepServices({ data, setData, lang }: StepProps) {
  const ar = lang === 'ar'; const { categories, services } = useCatalog(); const [q, setQ] = useState(''); const [custom, setCustom] = useState({ en: '', ar: '', cat: 'cat_strategy' });
  const sel = new Map(data.services.filter((s) => !s.custom).map((s) => [s.serviceId, s]));
  const toggle = (def: ServiceDef) => setData((d) => ({ ...d, services: d.services.some((s) => s.serviceId === def.id && !s.custom) ? d.services.filter((s) => !(s.serviceId === def.id && !s.custom)) : [...d.services, newServiceDraft(def, ar)] }));
  const nq = norm(q); const match = (s: ServiceDef) => !nq || norm(s.name.en).includes(nq) || norm(s.name.ar).includes(nq);
  const groups = useMemo(() => categories.filter((c) => !c.archived).map((c) => ({ c, items: services.filter((s) => s.categoryId === c.id && !s.archived && match(s)) })).filter((g) => g.items.length), [categories, services, nq]); // eslint-disable-line react-hooks/exhaustive-deps
  const addCustom = () => { const name = { en: custom.en.trim() || custom.ar.trim(), ar: custom.ar.trim() || custom.en.trim() }; if (!name.en) return; setData((d) => ({ ...d, services: [...d.services, newServiceDraft({ id: `custom_${uid('s')}`, categoryId: custom.cat, name, custom: true }, ar)] })); setCustom({ en: '', ar: '', cat: custom.cat }); };
  return (
    <div className="space-y-4" data-testid="step-services">
      <Card><CardHeader title={ar ? 'اختار الخدمات المطلوبة' : 'Select the required services'} sub={ar ? 'تقدر تختار أكتر من خدمة. كل خدمة ليها نطاقها وسعرها ومدتها بشكل مستقل — مفيش باقات ثابتة.' : 'Select as many as needed. Each service has its own scope, price and duration — there are no fixed packages.'} action={<Badge tone="brand" data-testid="services-count">{data.services.length} {ar ? 'مختارة' : 'selected'}</Badge>} />
        <CardBody className="space-y-4">
          <div className="relative"><Search size={15} className="pointer-events-none absolute start-3 top-2.5 text-muted" /><Input aria-label={ar ? 'بحث في الخدمات' : 'Search services'} data-testid="service-search" className="ps-9" placeholder={ar ? 'ابحث عن خدمة…' : 'Search services…'} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {groups.map(({ c, items }) => (<div key={c.id}><p className="mb-1.5 text-[13px] font-semibold text-muted">{ar ? c.name.ar : c.name.en}</p>
            <div className="flex flex-wrap gap-1.5">{items.map((s) => { const on = sel.has(s.id); return <button key={s.id} type="button" aria-pressed={on} data-testid={`svc-${s.id}`} onClick={() => toggle(s)} className={cn('flex items-center gap-1.5 rounded-btn border px-2.5 py-1.5 text-[13px] transition-colors', on ? 'border-brand bg-primary-soft/60 font-medium text-brand' : 'border-line hover:border-brand/50')}>{on && <Check size={13} />}{ar ? s.name.ar : s.name.en}</button>; })}</div></div>))}
          {!groups.length && <p className="text-sm text-muted">{ar ? 'مفيش خدمة بالاسم ده — تقدر تضيفها كخدمة مخصصة تحت.' : 'No service matches — add it as a custom service below.'}</p>}
        </CardBody></Card>
      <Card><CardHeader title={ar ? 'خدمة مخصصة' : 'Custom service'} sub={ar ? 'لأي خدمة مش موجودة في الكتالوج.' : 'For anything not in the catalog.'} /><CardBody>
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_180px_auto]">
          <Field label={ar ? 'الاسم (عربي)' : 'Name (Arabic)'}><Input dir="rtl" data-testid="custom-ar" value={custom.ar} onChange={(e) => setCustom({ ...custom, ar: e.target.value })} /></Field>
          <Field label={ar ? 'الاسم (إنجليزي)' : 'Name (English)'}><Input dir="ltr" data-testid="custom-en" value={custom.en} onChange={(e) => setCustom({ ...custom, en: e.target.value })} /></Field>
          <Field label={ar ? 'التصنيف' : 'Category'}><Select value={custom.cat} onChange={(e) => setCustom({ ...custom, cat: e.target.value })}>{categories.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{ar ? c.name.ar : c.name.en}</option>)}</Select></Field>
          <Button onClick={addCustom} disabled={!custom.en.trim() && !custom.ar.trim()} data-testid="add-custom"><Plus size={14} />{ar ? 'إضافة' : 'Add'}</Button></div></CardBody></Card>
      {data.services.length > 0 && <Card><CardHeader title={ar ? 'الخدمات المختارة' : 'Selected services'} /><CardBody className="space-y-1.5" data-testid="selected-services">
        {data.services.map((s) => <div key={s.id} className="flex items-center gap-2 rounded-btn bg-surface2 px-2.5 py-1.5 text-sm"><span className="flex-1">{ar ? s.name.ar : s.name.en}</span>{s.custom && <Badge tone="info">{ar ? 'مخصصة' : 'Custom'}</Badge>}<span className="text-xs text-muted">{categoryName(s.categoryId, ar, categories)}</span><Button variant="ghost" size="icon" aria-label={ar ? 'إزالة' : 'Remove'} onClick={() => setData((d) => ({ ...d, services: d.services.filter((x) => x.id !== s.id) }))}><X size={14} /></Button></div>)}</CardBody></Card>}
    </div>
  );
}

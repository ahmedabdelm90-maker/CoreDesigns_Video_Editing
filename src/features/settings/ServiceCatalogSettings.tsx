import { useState } from 'react';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Plus, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/dialog';
import { cn, uid } from '@/lib/utils';
import { useData } from '@/stores/dataStore';
import { useT } from '@/hooks';
import { useCatalog, materializeCatalog } from '../agreements/store';
import type { Rec } from '@/types';

/** Admin-managed service catalog: add, edit, archive, reorder and re-categorise services. The first edit copies the built-in defaults so they can be restored. */
export default function ServiceCatalogSettings() {
  const { lang } = useT(); const ar = lang === 'ar'; const { categories, services, customised } = useCatalog(); const update = useData((s) => s.update); const create = useData((s) => s.create); const applyDb = useData((s) => s.applyDb);
  const [showArchived, setShowArchived] = useState(false); const [confirm, setConfirm] = useState(false);
  const edit = (col: 'serviceCategories' | 'serviceCatalog', id: string, p: Partial<Rec>) => { materializeCatalog(); update(col, id, p); };
  const swap = (col: 'serviceCategories' | 'serviceCatalog', list: { id: string; order: number }[], i: number, dir: -1 | 1) => { const a = list[i], b = list[i + dir]; if (!b) return; materializeCatalog(); update(col, a.id, { order: b.order }); update(col, b.id, { order: a.order }); };
  const addService = (categoryId: string) => { materializeCatalog(); const inCat = services.filter((s) => s.categoryId === categoryId); create('serviceCatalog', { id: uid('svc'), categoryId, name: { en: 'New service', ar: 'خدمة جديدة' }, order: Math.max(0, ...services.map((s) => s.order)) + 1 + inCat.length * 0 } as never); toast.success(ar ? 'اتضافت خدمة — عدّل اسمها' : 'Service added — edit its name'); };
  const addCategory = () => { materializeCatalog(); create('serviceCategories', { id: uid('cat'), name: { en: 'New category', ar: 'تصنيف جديد' }, order: Math.max(0, ...categories.map((c) => c.order)) + 1 } as never); };
  const restore = () => { const db = useData.getState().db; applyDb({ ...db, serviceCategories: [], serviceCatalog: [] }); toast.success(ar ? 'اتاستعاد الكتالوج الافتراضي' : 'Default catalog restored'); };
  const cats = categories.filter((c) => showArchived || !c.archived);
  return (
    <div className="space-y-3" data-testid="service-catalog">
      <Card><CardBody className="flex flex-wrap items-center gap-2"><p className="min-w-0 flex-1 text-sm text-muted">{ar ? 'الخدمات المتاحة عند إضافة عميل. التعديل هنا مش بيغيّر عقود أو اتفاقات عملاء حاليين (لأنها بتحتفظ بنسختها).' : 'Services offered during client onboarding. Edits here never change existing clients\' agreements (they keep their own copy).'}</p>
        <label className="flex cursor-pointer items-center gap-1.5 text-xs"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />{ar ? 'عرض المؤرشف' : 'Show archived'}</label>
        <Button size="sm" variant="outline" onClick={addCategory} data-testid="add-category"><Plus size={13} />{ar ? 'تصنيف' : 'Category'}</Button>{customised && <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}><RotateCcw size={13} />{ar ? 'استعادة الافتراضي' : 'Restore defaults'}</Button>}</CardBody></Card>
      {cats.map((c, ci) => { const list = services.filter((s) => s.categoryId === c.id && (showArchived || !s.archived)); return (
        <Card key={c.id} data-testid={`cat-${c.id}`} className={cn(c.archived && 'opacity-60')}>
          <CardHeader title={<div className="flex flex-wrap items-center gap-1.5"><Input aria-label={ar ? 'اسم التصنيف (عربي)' : 'Category name (AR)'} dir="rtl" className="h-8 w-44" value={c.name.ar} onChange={(e) => edit('serviceCategories', c.id, { name: { ...c.name, ar: e.target.value } })} /><Input aria-label={ar ? 'اسم التصنيف (إنجليزي)' : 'Category name (EN)'} dir="ltr" className="h-8 w-44" value={c.name.en} onChange={(e) => edit('serviceCategories', c.id, { name: { ...c.name, en: e.target.value } })} />{c.archived && <Badge tone="warning">{ar ? 'مؤرشف' : 'Archived'}</Badge>}</div>}
            action={<div className="flex gap-0.5"><Button size="icon" variant="ghost" aria-label={ar ? 'أعلى' : 'Up'} disabled={ci === 0} onClick={() => swap('serviceCategories', cats, ci, -1)}><ArrowUp size={14} /></Button><Button size="icon" variant="ghost" aria-label={ar ? 'أسفل' : 'Down'} disabled={ci === cats.length - 1} onClick={() => swap('serviceCategories', cats, ci, 1)}><ArrowDown size={14} /></Button><Button size="icon" variant="ghost" aria-label={c.archived ? (ar ? 'استعادة' : 'Restore') : (ar ? 'أرشفة' : 'Archive')} onClick={() => edit('serviceCategories', c.id, { archived: !c.archived })}>{c.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}</Button></div>} />
          <CardBody className="space-y-1">
            {list.map((s, i) => <div key={s.id} className={cn('flex flex-wrap items-center gap-1.5 rounded-btn px-1.5 py-1 hover:bg-surface2', s.archived && 'opacity-50')} data-service={s.id}>
              <Input aria-label={ar ? 'الاسم (عربي)' : 'Name (AR)'} dir="rtl" className="h-8 min-w-[150px] flex-1" value={s.name.ar} onChange={(e) => edit('serviceCatalog', s.id, { name: { ...s.name, ar: e.target.value } })} /><Input aria-label={ar ? 'الاسم (إنجليزي)' : 'Name (EN)'} dir="ltr" className="h-8 min-w-[150px] flex-1" value={s.name.en} onChange={(e) => edit('serviceCatalog', s.id, { name: { ...s.name, en: e.target.value } })} />
              <Select aria-label={ar ? 'التصنيف' : 'Category'} className="h-8 w-44" value={s.categoryId} onChange={(e) => edit('serviceCatalog', s.id, { categoryId: e.target.value })}>{categories.filter((x) => !x.archived || x.id === s.categoryId).map((x) => <option key={x.id} value={x.id}>{ar ? x.name.ar : x.name.en}</option>)}</Select>
              <Button size="icon" variant="ghost" aria-label={ar ? 'أعلى' : 'Up'} disabled={i === 0} onClick={() => swap('serviceCatalog', list, i, -1)}><ArrowUp size={13} /></Button><Button size="icon" variant="ghost" aria-label={ar ? 'أسفل' : 'Down'} disabled={i === list.length - 1} onClick={() => swap('serviceCatalog', list, i, 1)}><ArrowDown size={13} /></Button>
              <Button size="icon" variant="ghost" aria-label={s.archived ? (ar ? 'استعادة' : 'Restore') : (ar ? 'أرشفة' : 'Archive')} data-testid={`archive-${s.id}`} onClick={() => edit('serviceCatalog', s.id, { archived: !s.archived })}>{s.archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}</Button></div>)}
            <Button size="sm" variant="outline" onClick={() => addService(c.id)} data-testid={`add-service-${c.id}`}><Plus size={13} />{ar ? 'خدمة' : 'Service'}</Button>
          </CardBody></Card>); })}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={ar ? 'استعادة الكتالوج الافتراضي؟' : 'Restore the default catalog?'} body={ar ? 'هتتشال تعديلاتك على الكتالوج. عملاء حاليين محتفظين بخدماتهم.' : 'Your catalog edits will be removed. Existing clients keep their services.'} confirmLabel={ar ? 'استعادة' : 'Restore'} onConfirm={restore} />
    </div>
  );
}

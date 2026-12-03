import { useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { ListInput } from '@/components/shared/ListInput';
import { buildSchema } from '@/schemas/buildSchema';
import { getEntity, type FieldDef } from '@/lib/entities';
import { OPTIONS } from '@/lib/options';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { cn, tx } from '@/lib/utils';
import type { Rec } from '@/types';

function useRefOptions(f: FieldDef, clientId?: string) {
  const rows = useData((s) => (f.ref ? s.db[f.ref] : []));
  const { lang } = useT();
  return useMemo(() => {
    if (!f.ref) return [];
    const cfg = getEntity(f.ref);
    return rows.filter((r) => !cfg.scoped || !clientId || r.clientId === clientId).map((r) => ({ value: r.id, label: tx(r[cfg.titleKey], lang) }));
  }, [rows, f.ref, clientId, lang]);
}

function RefSelect({ f, value, onChange, clientId, multi, id }: { f: FieldDef; value: any; onChange: (v: any) => void; clientId?: string; multi?: boolean; id: string }) {
  const options = useRefOptions(f, clientId);
  const { t } = useT();
  if (!multi) return (
    <Select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">— {t('c.none')} —</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  );
  const sel: string[] = value ?? [];
  return (
    <div id={id} className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-btn border border-line p-2">
      {options.map((o) => {
        const on = sel.includes(o.value);
        return <button type="button" key={o.value} aria-pressed={on} onClick={() => onChange(on ? sel.filter((x) => x !== o.value) : [...sel, o.value])}
          className={cn('rounded-md border px-2 py-1 text-xs', on ? 'border-brand bg-primary-soft/60 text-primary dark:text-brand' : 'border-line text-muted hover:bg-surface2')}>{o.label}</button>;
      })}
      {options.length === 0 && <span className="text-xs text-muted">—</span>}
    </div>
  );
}

export function FieldInput({ f, control, register, error, clientId, id }: { f: FieldDef; control: any; register: any; error?: string; clientId?: string; id: string }) {
  const { L, lang, opt, t } = useT();
  const common = { id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-err` : undefined } as const;
  switch (f.type) {
    case 'textarea': return <Textarea {...common} placeholder={f.placeholder ? L(f.placeholder) : undefined} {...register(f.key)} />;
    case 'number': case 'money': case 'percent': case 'rating':
      return <Input {...common} type="number" step="any" inputMode="decimal" min={f.type === 'rating' ? 1 : f.min} max={f.type === 'rating' ? 5 : f.max}
        {...register(f.key, { setValueAs: (v: any) => (v === '' || v == null ? null : Number(v)) })} />;
    case 'date': return <Input {...common} type="date" {...register(f.key)} />;
    case 'url': return <Input {...common} type="url" dir="ltr" placeholder="https://" {...register(f.key)} />;
    case 'select': return (
      <Select {...common} {...register(f.key)}>
        <option value="">— {t('c.none')} —</option>
        {OPTIONS[f.options!].map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}
      </Select>
    );
    case 'multi': return (
      <Controller control={control} name={f.key} render={({ field }) => (
        <div id={id} className="flex flex-wrap gap-1.5">
          {OPTIONS[f.options!].map((o) => { const on = (field.value ?? []).includes(o.value);
            return <button type="button" key={o.value} aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter((x: string) => x !== o.value) : [...(field.value ?? []), o.value])}
              className={cn('rounded-md border px-2 py-1 text-xs', on ? 'border-brand bg-primary-soft/60 text-primary dark:text-brand' : 'border-line text-muted hover:bg-surface2')}>{opt(f.options!, o.value)}</button>; })}
        </div>)} />
    );
    case 'ref': return <Controller control={control} name={f.key} render={({ field }) => <RefSelect id={id} f={f} value={field.value} onChange={field.onChange} clientId={clientId} />} />;
    case 'refMulti': return <Controller control={control} name={f.key} render={({ field }) => <RefSelect id={id} f={f} multi value={field.value} onChange={field.onChange} clientId={clientId} />} />;
    case 'list': return <Controller control={control} name={f.key} render={({ field }) => <ListInput id={id} value={field.value ?? []} onChange={field.onChange} />} />;
    default: void lang; return <Input {...common} placeholder={f.placeholder ? L(f.placeholder) : undefined} {...register(f.key)} />;
  }
}

/** Schema-driven create/edit drawer. Validation = Zod (built from entity config); warns on unsaved changes. */
export function EntityForm({ col, open, onOpenChange, record, defaults, clientId, onSaved, hideKeys = [], title, aside, transform }: {
  col: Parameters<typeof getEntity>[0]; open: boolean; onOpenChange: (o: boolean) => void; record?: Rec; defaults?: Partial<Rec>; clientId?: string; onSaved?: (r: Rec) => void; hideKeys?: string[]; title?: string; aside?: (values: Record<string, any>) => React.ReactNode; transform?: (vals: Record<string, any>, record?: Rec) => Record<string, any>;
}) {
  const { t, L, lang } = useT();
  const cfg = getEntity(col);
  const create = useData((s) => s.create); const update = useData((s) => s.update);
  const schema = useMemo(() => buildSchema(cfg, { required: t('c.required'), number: t('c.invalidNumber') }), [cfg, t]);
  const initial = useMemo(() => {
    const base: Record<string, any> = {};
    for (const f of cfg.fields) base[f.key] = ['multi', 'refMulti', 'list'].includes(f.type) ? [] : ['number', 'money', 'percent', 'rating'].includes(f.type) ? null : '';
    const merged: Record<string, any> = { ...base, ...(defaults ?? {}), ...(record ?? {}) };
    // Demo data stores some text as {en, ar}; the editor works on the current-language string.
    for (const f of cfg.fields) {
      const v = merged[f.key];
      if (f.type === 'list' && Array.isArray(v)) merged[f.key] = v.map((x) => tx(x, lang));
      else if (v && typeof v === 'object' && !Array.isArray(v) && 'en' in v) merged[f.key] = tx(v, lang);
    }
    return merged;
  }, [cfg, defaults, record, lang]);
  const { register, control, handleSubmit, watch, formState: { errors, isDirty, dirtyFields } } = useForm({ resolver: zodResolver(schema), defaultValues: initial });
  const [confirmClose, setConfirmClose] = useState(false);
  const values = watch();
  const fields = cfg.fields.filter((f) => !hideKeys.includes(f.key) && (!f.showIf || f.showIf(values)));

  const sections = useMemo(() => {
    const out: { name: string; items: FieldDef[] }[] = [];
    for (const f of fields) { const n = f.section ? L(f.section) : ''; let s = out.find((x) => x.name === n); if (!s) { s = { name: n, items: [] }; out.push(s); } s.items.push(f); }
    return out;
  }, [fields, L]);

  const submit = handleSubmit((vals) => {
    let data = { ...(transform ? transform(vals, record) : vals), ...(clientId && cfg.scoped ? { clientId } : {}) } as Record<string, any>;
    // Editing: save only fields the user actually changed. Untouched fields (e.g. bilingual text) keep their stored value.
    if (record) { const dirty = new Set(Object.keys(dirtyFields)); data = Object.fromEntries(Object.entries(data).filter(([k]) => dirty.has(k) || !cfg.fields.some((f) => f.key === k))); }
    let saved: Rec;
    if (record) { update(col, record.id, data as Partial<Rec>); saved = { ...record, ...data } as Rec; } else saved = create(col, data as Partial<Rec>);
    onSaved?.(saved); onOpenChange(false);
  });
  const requestClose = (o: boolean) => { if (!o && isDirty) setConfirmClose(true); else onOpenChange(o); };

  return (
    <>
      <Modal side sideWide={!!aside} open={open} onOpenChange={requestClose} title={title ?? `${record ? t('c.edit') : t('c.new')} — ${L(cfg.singular)}`}
        footer={<><Button variant="outline" onClick={() => requestClose(false)}>{t('c.cancel')}</Button><Button onClick={submit}>{t('c.save')}</Button></>}>
        <div className={aside ? 'grid gap-6 lg:grid-cols-[1fr_340px]' : ''}>
        <form onSubmit={submit} noValidate className="space-y-6">
          {sections.map((s) => (
            <fieldset key={s.name} className="space-y-3">
              {s.name && <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{s.name}</legend>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {s.items.map((f) => {
                  const err = (errors as any)[f.key]?.message as string | undefined;
                  const wide = f.wide || ['textarea', 'list', 'refMulti', 'multi'].includes(f.type);
                  return (
                    <Field key={f.key} htmlFor={`f-${f.key}`} label={L(f.label)} required={f.required} error={err} hint={f.help ? L(f.help) : undefined} className={wide ? 'sm:col-span-2' : ''}>
                      <FieldInput f={f} id={`f-${f.key}`} control={control} register={register} error={err} clientId={clientId ?? record?.clientId} />
                    </Field>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <button type="submit" className="hidden" />
        </form>
        {aside && <aside className="lg:sticky lg:top-0 lg:self-start" aria-label={t('c.preview')}>{aside(values)}</aside>}
        </div>
      </Modal>
      <ConfirmDialog open={confirmClose} onOpenChange={setConfirmClose} title={t('c.unsaved')} confirmLabel={t('c.discard')} onConfirm={() => onOpenChange(false)} />
    </>
  );
}

export type EntityFormExtra = Pick<Parameters<typeof EntityForm>[0], 'aside' | 'transform'>;

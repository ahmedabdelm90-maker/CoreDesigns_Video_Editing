import { useMemo, useState, type ReactNode } from 'react';
import { Plus, Search, MoreHorizontal, Pencil, Copy, Trash2, ArrowUpDown, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Menu } from '@/components/ui/dropdown';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/tabs';
import { EntityForm } from '@/components/forms/EntityForm';
import { Val } from './Val';
import { getEntity } from '@/lib/entities';
import { OPTIONS } from '@/lib/options';
import { autoCode } from '@/lib/codes';
import { useCan, useT, useCollection, useRecordTitle } from '@/hooks';
import { useFilters, useView } from '@/hooks/useFilters';
import { useData } from '@/stores/dataStore';
import { tx } from '@/lib/utils';
import type { CollectionName, Rec } from '@/types';
import type { Module } from '@/services/permissions';
import { LayoutGrid, Rows3 } from 'lucide-react';

export interface CollectionViewProps {
  col: CollectionName; clientId?: string; module: Module; scope: string;
  defaults?: Partial<Rec>; filter?: (r: Rec) => boolean; onOpen?: (r: Rec) => void;
  renderCard?: (r: Rec, actions: ReactNode) => ReactNode; toolbarExtra?: ReactNode; hideKeys?: string[]; addLabel?: string;
  columns?: string[]; onCreate?: () => void; duplicateOverrides?: Partial<Rec>; editExtra?: Pick<import('@/components/forms/EntityForm').EntityFormExtra, 'aside' | 'transform'>; extraActions?: (r: Rec) => import('@/components/ui/dropdown').MenuItem[]; renderExtraViews?: (rows: Rec[]) => { value: string; label: ReactNode; node: ReactNode }[];
}

export function CollectionView({ col, clientId, module, scope, defaults, filter, onOpen, renderCard, toolbarExtra, hideKeys, addLabel, columns, renderExtraViews, onCreate, extraActions, duplicateOverrides, editExtra }: CollectionViewProps) {
  const cfg = getEntity(col);
  const { t, L, lang } = useT();
  const { can } = useCan();
  const all = useCollection(col, cfg.scoped ? clientId : undefined);
  const clients = useData((s) => s.db.clients);
  const dup = useData((s) => s.duplicate); const remove = useData((s) => s.remove);
  const allRows = useData((s) => s.db[col]);
  const { f, set, clear, active } = useFilters(scope);
  const defaultView = renderCard ? 'grid' : 'table';
  const [view, setView] = useView(scope + ':view', defaultView);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [edit, setEdit] = useState<{ rec?: Rec } | null>(null);
  const [del, setDel] = useState<Rec | null>(null);

  const cols = (columns ?? cfg.columns).map((k) => cfg.fields.find((x) => x.key === k)!).filter(Boolean);
  const rows = useMemo(() => {
    let r = filter ? all.filter(filter) : all;
    for (const k of cfg.filters) if (f[k] && f[k] !== 'all') r = r.filter((x) => x[k] === f[k]);
    if (q.trim()) { const s = q.toLowerCase(); r = r.filter((x) => cfg.searchKeys.some((k) => tx(x[k], lang).toLowerCase().includes(s))); }
    if (sort) r = [...r].sort((a, b) => { const A = a[sort.key] ?? '', B = b[sort.key] ?? ''; return (A > B ? 1 : A < B ? -1 : 0) * sort.dir; });
    return r;
  }, [all, filter, f, q, sort, cfg, lang]);

  const client = clients.find((c) => c.id === clientId);
  const openCreate = () => (onCreate ? onCreate() : setEdit({}));
  const actions = (r: Rec) => (
    <Menu trigger={<Button variant="ghost" size="icon" aria-label={t('c.actions')} onClick={(e) => e.stopPropagation()}><MoreHorizontal size={16} /></Button>}
      items={[
        { label: t('c.edit'), icon: <Pencil size={14} />, onClick: () => setEdit({ rec: r }), hidden: !can(module, 'edit') },
        { label: t('c.duplicate'), icon: <Copy size={14} />, hidden: !can(module, 'create'), onClick: () => {
          const code = autoCode(col, allRows, client);
          dup(col, r.id, { ...(duplicateOverrides ?? {}), ...code, ...(cfg.titleKey && typeof r[cfg.titleKey] === 'string' ? { [cfg.titleKey]: `${r[cfg.titleKey]} (${t('c.duplicate')})` } : {}) });
          toast.success(t('c.duplicated'));
        } },
        ...(extraActions?.(r) ?? []),
        { separator: true, label: '', hidden: !can(module, 'delete') },
        { label: t('c.delete'), icon: <Trash2 size={14} />, danger: true, onClick: () => setDel(r), hidden: !can(module, 'delete') },
      ]} />
  );

  const extra = renderExtraViews?.(rows) ?? [];
  const viewItems = [
    { value: 'table', label: <><Rows3 size={14} />{t('c.table')}</> },
    ...(renderCard ? [{ value: 'grid', label: <><LayoutGrid size={14} />{t('c.grid')}</> }] : []),
    ...extra.map((e) => ({ value: e.value, label: e.label })),
  ];
  const currentView = viewItems.some((v) => v.value === view) ? view : defaultView;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 no-print">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input aria-label={t('c.search')} placeholder={t('c.search')} className="ps-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {cfg.filters.map((k) => <FilterSelect key={k} field={cfg.fields.find((x) => x.key === k)!} clientId={clientId} value={f[k] ?? 'all'} onChange={(v) => set(k, v)} />)}
        {(active > 0 || q) && <Button variant="ghost" size="sm" onClick={() => { clear(); setQ(''); }}><X size={14} />{t('c.clear')}</Button>}
        <div className="ms-auto flex items-center gap-2">
          {toolbarExtra}
          {viewItems.length > 1 && <Segmented items={viewItems} value={currentView} onChange={setView} />}
          {can(module, 'create') && <Button onClick={openCreate}><Plus size={16} />{addLabel ?? `${t('c.new')} ${L(cfg.singular)}`}</Button>}
        </div>
      </div>
      <p className="text-xs text-muted no-print">{rows.length} {t('c.of')} {all.length} {t('c.records')}</p>

      {all.length === 0 ? (
        <EmptyState title={t('c.empty')} hint={t('c.emptyHint')} action={can(module, 'create') ? `${t('c.new')} ${L(cfg.singular)}` : undefined} onAction={openCreate} />
      ) : rows.length === 0 ? (
        <EmptyState title={t('c.noResults')} action={t('c.clear')} onAction={() => { clear(); setQ(''); }} />
      ) : extra.find((e) => e.value === currentView) ? extra.find((e) => e.value === currentView)!.node
      : currentView === 'grid' && renderCard ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{rows.map((r) => <div key={r.id}>{renderCard(r, actions(r))}</div>)}</div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-surface2 text-xs text-muted">
              <tr>
                {cols.map((c) => (
                  <th key={c.key} className="px-3 py-2.5 text-start font-medium">
                    <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: (s.dir * -1) as 1 | -1 } : { key: c.key, dir: 1 }))}>{L(c.label)}<ArrowUpDown size={12} /></button>
                  </th>
                ))}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line hover:bg-surface2/60" onClick={() => onOpen?.(r)} style={{ cursor: onOpen ? 'pointer' : undefined }}>
                  {cols.map((c, i) => <td key={c.key} className={`px-3 py-2.5 align-top ${i === 0 ? 'font-medium' : ''} max-w-[320px]`}><Val field={c} rec={r} compact /></td>)}
                  <td className="px-1">{actions(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {edit && <EntityForm col={col} open record={edit.rec} clientId={clientId} hideKeys={hideKeys} {...(editExtra ?? {})}
        defaults={edit.rec ? undefined : { ...(defaults ?? {}), ...autoCode(col, allRows, client) }}
        onOpenChange={(o) => { if (!o) setEdit(null); }} onSaved={() => toast.success(edit.rec ? t('c.saved') : t('c.created'))} />}
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t('c.deleteTitle')} body={t('c.deleteBody')} confirmLabel={t('c.delete')}
        onConfirm={() => { if (del) { remove(col, del.id); toast.success(t('c.deleted')); } }} />
    </div>
  );
}

const NO_ROWS: never[] = [];
function FilterSelect({ field, clientId, value, onChange }: { field: import('@/lib/entities').FieldDef; clientId?: string; value: string; onChange: (v: string) => void }) {
  const { L, t } = useT();
  const title = useRecordTitle();
  const rows = useData((s) => (field.ref ? s.db[field.ref] : NO_ROWS));
  const options = useMemo(() => field.options
    ? OPTIONS[field.options].map((o) => ({ value: o.value, label: L(o.label) }))
    : rows.filter((r) => !clientId || r.clientId === clientId || field.ref === 'team' || field.ref === 'clients').map((r) => ({ value: r.id, label: title(field.ref!, r.id) })),
  [field, rows, clientId, L, title]);
  return (
    <Select aria-label={L(field.label)} className="w-auto min-w-[130px] max-w-[190px]" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="all">{L(field.label)}: {t('c.all')}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  );
}

import { useMemo, type ReactNode } from 'react';
import { Pencil } from 'lucide-react';
import { Modal } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Val } from './Val';
import { getEntity } from '@/lib/entities';
import { useT, useCan } from '@/hooks';
import type { CollectionName, Rec } from '@/types';
import type { Module } from '@/services/permissions';
import { tx } from '@/lib/utils';

/** Read-only detail drawer built from the entity config (sections, typed values). */
export function RecordDetail({ col, rec, onClose, onEdit, module, children, header }: { col: CollectionName; rec: Rec; onClose: () => void; onEdit?: () => void; module: Module; children?: ReactNode; header?: ReactNode }) {
  const { L, lang, t } = useT(); const { can } = useCan();
  const cfg = getEntity(col);
  const sections = useMemo(() => {
    const out: { name: string; items: typeof cfg.fields }[] = [];
    for (const f of cfg.fields) { if (f.showIf && !f.showIf(rec)) continue; const n = f.section ? L(f.section) : ''; let s = out.find((x) => x.name === n); if (!s) { s = { name: n, items: [] }; out.push(s); } s.items.push(f); }
    return out;
  }, [cfg, rec, L]);
  return (
    <Modal side open onOpenChange={(o) => !o && onClose()} title={tx(rec[cfg.titleKey], lang)}
      footer={<>{onEdit && can(module, 'edit') && <Button variant="outline" onClick={onEdit}><Pencil size={14} />{t('c.edit')}</Button>}<Button onClick={onClose}>{t('c.close')}</Button></>}>
      <div className="space-y-5">
        {header}
        {sections.map((s) => (
          <section key={s.name}>{s.name && <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{s.name}</h3>}
            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              {s.items.filter((f) => f.key !== cfg.titleKey).map((f) => <div key={f.key} className={f.wide || ['textarea', 'list'].includes(f.type) ? 'sm:col-span-2' : ''}><dt className="text-xs text-muted">{L(f.label)}</dt><dd className="mt-0.5 text-sm"><Val field={f} rec={rec} /></dd></div>)}
            </dl></section>
        ))}
        {children}
      </div>
    </Modal>
  );
}

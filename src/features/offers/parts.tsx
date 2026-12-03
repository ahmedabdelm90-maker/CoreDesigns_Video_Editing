import { useState } from 'react';
import { Plus, Trash2, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/misc';
import { useT, useCan } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { financials, completion, linkedRecords, linkedTotal } from '@/services';
import { fmtMoney, fmtNum, fmtPct, uid } from '@/lib/utils';
import type { Rec } from '@/types';

/** Financial figures are hidden when the offer is confidential and the current (demo) role has no finance access. */
export function useFinanceAccess(offer?: Rec) {
  const { can } = useCan();
  const allowed = can('finance', 'view');
  return { allowed, hidden: offer?.financialConfidential === 'yes' && !allowed, confidential: offer?.financialConfidential === 'yes' };
}
export const FIN_KEYS = ['sellingPrice', 'unitCost', 'variableCosts', 'opCosts', 'targetCac', 'financialConfidential'];

export function CompletionBar({ offer, compact }: { offer: Rec; compact?: boolean }) {
  const { t } = useT(); const c = completion(offer);
  return (
    <div className="min-w-[120px]">
      <div className="mb-1 flex items-center justify-between text-xs"><span className="text-muted">{t('of.completion')}</span><span className="num font-medium">{c.pct}%</span></div>
      <Progress value={c.pct} tone={c.pct === 100 ? 'success' : c.pct >= 60 ? 'brand' : 'warning'} />
      {!compact && <div className="mt-1"><Badge tone={c.pct === 100 ? 'success' : 'warning'}>{c.pct === 100 ? t('of.complete') : t('of.draft')}</Badge></div>}
    </div>
  );
}

/** Auto-calculated metrics. Missing inputs → "N/A", never 0. */
export function FinancialSummary({ offer }: { offer: Rec }) {
  const { t, lang } = useT(); const fin = financials(offer); const acc = useFinanceAccess(offer);
  if (acc.hidden) return <Card><CardBody className="flex items-center gap-2 text-sm text-muted"><Lock size={15} />{t('of.fin.hidden')}</CardBody></Card>;
  const rows: [string, string, string?][] = [
    [t('of.fin.price'), fmtMoney(fin.price, lang)], [t('of.fin.cost'), fmtMoney(fin.unitCost, lang)], [t('of.fin.gp'), fmtMoney(fin.grossProfit, lang)],
    [t('of.fin.gm'), fin.grossMargin == null ? 'N/A' : fmtPct(fin.grossMargin * 100, lang)], [t('of.fin.cmv'), fmtMoney(fin.contribution, lang)],
    [t('of.fin.cm'), fin.contributionMargin == null ? 'N/A' : fmtPct(fin.contributionMargin * 100, lang)], [t('of.fin.be'), fin.breakEvenRoas == null ? 'N/A' : `${fmtNum(+fin.breakEvenRoas.toFixed(2), lang)}×`],
    [t('of.fin.cac'), fmtMoney(fin.targetCac, lang)],
  ];
  return (
    <Card>
      <CardHeader title={t('of.fin.title')} action={acc.confidential ? <Badge tone="warning"><Lock size={11} />{t('of.fin.conf')}</Badge> : undefined} />
      <CardBody>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className={`num text-base font-semibold ${v === 'N/A' ? 'text-muted' : ''}`}>{v}</dd></div>)}</dl>
        <div className="mt-3 space-y-1 text-xs text-muted">
          {fin.grossProfit == null && <p>{t('of.fin.need')}</p>}
          {fin.partial && <p>⚠ {t('of.fin.partial')}</p>}
          {fin.cacWithinContribution != null && <p className={fin.cacWithinContribution ? 'text-success' : 'text-danger'}>{fin.cacWithinContribution ? t('of.fin.cacOk') : t('of.fin.cacBad')}</p>}
        </div>
      </CardBody>
    </Card>
  );
}

type Row = Record<string, any>;
function RowsEditor({ offer, field, cols, title, help, addLabel }: { offer: Rec; field: 'variants' | 'packages'; cols: { key: string; label: string; num?: boolean; wide?: boolean }[]; title: string; help?: string; addLabel: string }) {
  const { lang } = useT(); const update = useData((s) => s.update); const { can } = useCan(); const edit = can('business', 'edit');
  const rows: Row[] = offer[field] ?? [];
  const save = (next: Row[]) => update('offers', offer.id, { [field]: next });
  const val = (v: any) => (v && typeof v === 'object' && 'en' in v ? v[lang] || v.en : v ?? '');
  return (
    <Card>
      <CardHeader title={title} sub={help} action={edit && <Button size="sm" variant="outline" onClick={() => save([...rows, { id: uid('r') }])}><Plus size={14} />{addLabel}</Button>} />
      <CardBody className="overflow-x-auto p-0">
        {rows.length === 0 ? <p className="p-4 text-sm text-muted">—</p> : (
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-surface2 text-xs text-muted"><tr>{cols.map((c) => <th key={c.key} className="px-2 py-2 text-start font-medium">{c.label}</th>)}<th className="w-10" /></tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={r.id ?? i} className="border-t border-line align-top">
                {cols.map((c) => (
                  <td key={c.key} className="px-1.5 py-1.5">
                    <Input aria-label={c.label} disabled={!edit} type={c.num ? 'number' : 'text'} className={c.wide ? 'min-w-[160px]' : 'min-w-[90px]'} defaultValue={val(r[c.key])}
                      onBlur={(e) => { const raw = e.target.value; const v = c.num ? (raw === '' ? null : Number(raw)) : raw; if (v !== val(r[c.key]) && !(v === '' && val(r[c.key]) === '')) save(rows.map((x, j) => (j === i ? { ...x, [c.key]: v } : x))); }} />
                  </td>
                ))}
                <td className="px-1">{edit && <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => { save(rows.filter((_, j) => j !== i)); toast.success('✓'); }}><Trash2 size={14} /></Button>}</td>
              </tr>))}</tbody>
          </table>
        )}
      </CardBody>
    </Card>
  );
}

export function VariantsEditor({ offer }: { offer: Rec }) {
  const { t } = useT();
  return <RowsEditor offer={offer} field="variants" title={t('of.variants')} help={t('of.variantsHelp')} addLabel={t('of.addVariant')} cols={[
    { key: 'sku', label: t('of.v.sku') }, { key: 'model', label: t('of.v.model') }, { key: 'size', label: t('of.v.size') }, { key: 'color', label: t('of.v.color') }, { key: 'material', label: t('of.v.material') },
    { key: 'price', label: t('of.v.price'), num: true }, { key: 'cost', label: t('of.v.cost'), num: true }, { key: 'stock', label: t('of.v.stock'), num: true }]} />;
}
export function PackagesEditor({ offer }: { offer: Rec }) {
  const { t } = useT();
  return <RowsEditor offer={offer} field="packages" title={t('of.packages')} addLabel={t('of.addPkg')} cols={[
    { key: 'name', label: t('of.p.name'), wide: true }, { key: 'included', label: t('of.p.included'), wide: true }, { key: 'excluded', label: t('of.p.excluded'), wide: true }, { key: 'price', label: t('of.p.price'), num: true },
    { key: 'timeline', label: t('of.p.timeline') }, { key: 'audience', label: t('of.p.audience'), wide: true }, { key: 'terms', label: t('of.p.terms'), wide: true }]} />;
}

/** Archive / duplicate / delete (with linked-records warning). Delete never removes campaigns or performance records. */
export function useOfferActions() {
  const { t, lang } = useT(); const db = useData((s) => s.db); const update = useData((s) => s.update); const dup = useData((s) => s.duplicate); const removeOffer = useData((s) => s.removeOffer);
  const [del, setDel] = useState<Rec | null>(null);
  const archive = (o: Rec) => { update('offers', o.id, { archived: o.archived === 'yes' ? 'no' : 'yes' }); toast.success(o.archived === 'yes' ? t('of.unarchive') : t('of.archive')); };
  const duplicate = (o: Rec) => {
    const siblings = db.offers.filter((x) => x.clientId === o.clientId);
    const name = typeof o.name === 'object' ? { en: `${o.name.en} (${t('of.dupSuffix')})`, ar: `${o.name.ar} (${t('of.dupSuffix')})` } : `${o.name} (${t('of.dupSuffix')})`;
    const copy = dup('offers', o.id, { name, archived: 'no', order: Math.max(0, ...siblings.map((x) => x.order ?? 0)) + 1, legacyKey: undefined, demo: o.demo });
    toast.success(t('c.duplicated')); return copy;
  };
  const linked = del ? linkedTotal(linkedRecords(db, del.clientId!, del.id)) : 0;
  const dialog = (onDeleted?: () => void) => (
    <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t('of.del.title')} confirmLabel={t('of.del.confirm')}
      body={linked ? `${fmtNum(linked, lang)} ${t('of.del.linked')}` : t('of.del.none')} onConfirm={() => { if (del) { removeOffer(del.id); toast.success(t('of.deleted')); onDeleted?.(); } }} />
  );
  return { archive, duplicate, askDelete: setDel, dialog };
}

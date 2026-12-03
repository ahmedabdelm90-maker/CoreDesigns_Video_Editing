import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useData } from '@/stores/dataStore';
import { ISSUE_TEXT, downloadCsv } from '../reports';
import { rollbackImportRecord } from '../run';
import { ADAPTER_BY_ID } from '../fields';
import { toast } from 'sonner';
import { useBi } from './shared';

export function ImportHistory({ cid }: { cid: string }) {
  const { bi, ar } = useBi(); const rows = useData((s) => s.db.catalogImports).filter((r) => r.clientId === cid).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const [rb, setRb] = useState<string | null>(null); const [open, setOpen] = useState<string | null>(null);
  const tone = (s: unknown) => (s === 'completed' ? 'success' : s === 'rolledBack' ? 'neutral' : s === 'importing' ? 'info' : 'warning') as 'success' | 'neutral' | 'info' | 'warning';
  const label = (s: unknown) => ({ completed: bi('Completed', 'مكتمل'), cancelled: bi('Cancelled', 'ملغي'), failed: bi('Failed', 'فشل'), rolledBack: bi('Rolled back', 'تم التراجع'), importing: bi('Interrupted', 'متقطع') } as Record<string, string>)[String(s)] ?? String(s);
  if (!rows.length) return <Card><CardBody className="py-10 text-center text-sm text-muted" data-testid="history-empty">{bi('No imports yet for this client.', 'مفيش استيرادات لسه للعميل ده.')}</CardBody></Card>;
  return (
    <Card data-testid="import-history"><CardBody className="overflow-x-auto"><table className="w-full min-w-[820px] text-sm"><thead className="text-xs text-muted"><tr>{[bi('Date', 'التاريخ'), bi('Platform', 'المنصة'), bi('File', 'الملف'), bi('New', 'جديد'), bi('Updated', 'محدّث'), bi('Skipped', 'متخطى'), bi('Failed', 'فشل'), bi('By', 'بواسطة'), bi('Status', 'الحالة'), ''].map((h, i) => <th key={i} className="py-1 text-start">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => { const c = r.counts as Record<string, number>; const ch = (r.changes as { updated: { id: string }[] } | undefined)?.updated ?? []; return (
        <Fragment key={r.id}><tr className="border-t border-line align-top" data-testid="history-row">
          <td className="num py-2">{String(r.createdAt).slice(0, 16).replace('T', ' ')}</td><td>{ADAPTER_BY_ID[r.platform as string]?.label ?? String(r.platform)}{r.store ? ` · ${r.store}` : ''}</td><td dir="auto" className="max-w-[200px] truncate" title={String(r.fileName)}>{String(r.fileName)}</td>
          <td className="num">{c?.created ?? 0}</td><td className="num">{c?.updated ?? 0}</td><td className="num">{c?.skipped ?? 0}</td><td className="num">{c?.failed ?? 0}</td><td>{String(r.userName ?? '—')}</td><td><Badge tone={tone(r.status)}>{label(r.status)}</Badge></td>
          <td className="flex flex-wrap gap-1 py-1.5"><Button size="sm" variant="ghost" onClick={() => setOpen(open === r.id ? null : r.id as string)} data-testid="history-review">{bi('Review', 'مراجعة')}</Button>
            <Button size="sm" variant="ghost" aria-label={bi('Download report', 'تحميل التقرير')} onClick={() => downloadCsv(`import-${r.id}-report.csv`, [[bi('Name', 'الاسم'), bi('Rows', 'الصفوف'), bi('Reason', 'السبب')], ...((r.failed as { name: string; rows: number[]; reason: string }[]) ?? []).map((f) => [f.name, (f.rows ?? []).join(' '), f.reason.split(',').map((x) => ISSUE_TEXT[x]?.[ar ? 1 : 0] ?? x).join('; ')])])}><Download size={13} /></Button>
            {(r.retrySheets as unknown[] | undefined)?.length ? <Link to={`/c/${cid}/catalog/import?retry=${r.id}`}><Button size="sm" variant="ghost">{bi('Retry failed', 'إعادة الفاشل')}</Button></Link> : null}
            <Button size="sm" variant="ghost" disabled={r.status === 'rolledBack' || r.status === 'importing'} onClick={() => setRb(r.id as string)} data-testid="history-rollback">{bi('Roll back', 'تراجع')}</Button></td></tr>
        {open === r.id && <tr className="bg-surface2/40"><td colSpan={10} className="p-3 text-xs" data-testid="history-detail"><p>{bi('Mode', 'الوضع')}: <b>{String(r.mode)}</b> · {bi('Files', 'الملفات')}: {((r.files as string[]) ?? []).join(', ')} · {bi('Changes', 'التغييرات')}: {((r.changes as { created: string[] })?.created ?? []).length} {bi('created', 'اتعمل')}, {ch.length} {bi('updated', 'اتحدّث')}</p>
          {((r.failed as { name: string; rows: number[]; reason: string }[]) ?? []).slice(0, 15).map((f, i) => <p key={i} className="text-muted">• {f.name || '—'} ({(f.rows ?? []).join(', ')}): {f.reason.split(',').map((x) => ISSUE_TEXT[x]?.[ar ? 1 : 0] ?? x).join('; ')}</p>)}</td></tr>}</Fragment>); })}</tbody></table>
      <ConfirmDialog open={!!rb} onOpenChange={(o) => !o && setRb(null)} title={bi('Roll back this import?', 'تتراجع عن الاستيراد ده؟')} body={bi('Linked or later-edited products are kept.', 'المنتجات المربوطة أو اللي اتعدلت بعد كده بتفضل.')} confirmLabel={bi('Roll back', 'تراجع')} onConfirm={() => { const x = rb && rollbackImportRecord(rb); if (x) toast.success(bi(`${x.removed} removed, ${x.restored} restored, ${x.kept} kept`, `${x.removed} اتشال، ${x.restored} اتسترجع، ${x.kept} فضل`)); }} />
    </CardBody></Card>
  );
}

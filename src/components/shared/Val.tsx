import type { Rec } from '@/types';
import { Badge } from '@/components/ui/badge';
import { useT, useRecordTitle } from '@/hooks';
import { optTone } from '@/lib/options';
import { fmtDate, fmtMoney, fmtNum, fmtPct, tx } from '@/lib/utils';
import type { FieldDef } from '@/lib/entities';
import { useData } from '@/stores/dataStore';

/** Renders any field value according to its declared type. Missing numbers show N/A (never 0). */
export function Val({ field, rec, compact }: { field: FieldDef; rec: Rec; compact?: boolean }) {
  const { lang, opt, t } = useT();
  const title = useRecordTitle();
  const db = useData((s) => s.db);
  const v = rec[field.key];
  if (v == null || v === '' || (Array.isArray(v) && v.length === 0)) return <span className="text-muted">—</span>;
  switch (field.type) {
    case 'select': return <Badge tone={optTone(field.options!, v)}>{opt(field.options!, v)}</Badge>;
    case 'multi': return <span className="flex flex-wrap gap-1">{(v as string[]).slice(0, compact ? 3 : 20).map((x) => <Badge key={x}>{opt(field.options!, x)}</Badge>)}{compact && v.length > 3 && <Badge>+{v.length - 3}</Badge>}</span>;
    case 'ref': return <span>{title(field.ref!, v)}</span>;
    case 'refMulti': return <span>{(v as string[]).map((id) => title(field.ref!, id)).filter(Boolean).join('، ')}</span>;
    case 'list': return <span className="line-clamp-2">{(v as any[]).map((x) => tx(x, lang)).join(' · ')}</span>;
    case 'money': return <span className="num">{fmtMoney(+v, lang)}</span>;
    case 'percent': return <span className="num">{fmtPct(+v, lang, 0)}</span>;
    case 'number': return <span className="num">{fmtNum(+v, lang)}</span>;
    case 'rating': return <span className="num">{fmtNum(+v, lang)}/5</span>;
    case 'date': return <span className="num">{fmtDate(v, lang, { day: 'numeric', month: 'short', year: 'numeric' })}</span>;
    case 'url': return <a className="text-info underline" href={v} target="_blank" rel="noreferrer" dir="ltr">{String(v).replace(/^https?:\/\//, '').slice(0, 32)}</a>;
    default: { void db; void t; return <span className={compact ? 'line-clamp-2' : 'whitespace-pre-line'}>{tx(v, lang)}</span>; }
  }
}

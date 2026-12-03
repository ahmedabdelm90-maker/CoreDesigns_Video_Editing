import type { Lang } from '@/types';

/** Currency formatting for the stated pricing currency. Missing values are never shown as zero. */
export function fmtCur(n: number | null | undefined, cur: string | undefined, lang: Lang): string {
  if (n == null || Number.isNaN(n)) return lang === 'ar' ? 'غير محدد' : 'Not specified';
  const loc = lang === 'ar' ? 'ar-EG' : 'en-US';
  try { return new Intl.NumberFormat(loc, { style: 'currency', currency: cur || 'EGP', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n); }
  catch { return `${new Intl.NumberFormat(loc).format(n)} ${cur ?? ''}`.trim(); }
}

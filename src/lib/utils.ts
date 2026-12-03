import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Bi, Lang } from '@/types';

export const cn = (...i: ClassValue[]) => twMerge(clsx(i));
export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
export const now = () => new Date().toISOString();
export const b = (en: string, ar: string): Bi => ({ en, ar });
export const tx = (v: Bi | undefined | null, lang: Lang): string =>
  v == null ? '' : typeof v === 'string' ? v : (v[lang] ?? v.en ?? '');

export const fmtNum = (n: number | null | undefined, lang: Lang, o?: Intl.NumberFormatOptions) =>
  n == null || Number.isNaN(n) ? 'N/A' : new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US', o).format(n);
export const fmtMoney = (n: number | null | undefined, lang: Lang, cur = 'EGP') =>
  n == null ? 'N/A' : `${fmtNum(Math.round(n), lang)} ${lang === 'ar' ? 'ج.م' : cur}`;
export const fmtPct = (n: number | null | undefined, lang: Lang, d = 1) =>
  n == null ? 'N/A' : `${fmtNum(+n.toFixed(d), lang)}%`;
export const fmtDate = (d: string | undefined | null, lang: Lang, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => {
  if (!d) return '—';
  const dt = new Date(d);
  return Number.isNaN(+dt) ? '—' : new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', o).format(dt);
};
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Demo anchor date so overdue/upcoming logic is stable regardless of the viewer's clock. Replace with iso(new Date()) in production. */
export const DEMO_TODAY = '2026-12-03';
export const today = () => DEMO_TODAY;
export const monthName = (m: number, lang: Lang, y = 2026) =>
  new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long' }).format(new Date(y, m, 1));
export const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const safeDiv = (a?: number | null, b?: number | null) => (a == null || b == null || b === 0 ? null : a / b);
export const download = (name: string, content: string, type = 'application/json') => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
};

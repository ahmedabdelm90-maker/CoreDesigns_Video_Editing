import type { Issue, ProductDraft } from './group';

export const toCsv = (rows: (string | number | null | undefined)[][]): string => '﻿' + rows.map((r) => r.map((c) => { const s = c == null ? '' : String(c); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
export function downloadBlob(name: string, data: BlobPart, type: string) { const a = document.createElement('a'); const url = URL.createObjectURL(new Blob([data], { type })); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
export const downloadCsv = (name: string, rows: (string | number | null | undefined)[][]) => downloadBlob(name, toCsv(rows), 'text/csv;charset=utf-8');

export const ISSUE_TEXT: Record<string, [string, string]> = {
  storage: ['Browser storage is full — this batch was not saved (nothing partial was kept)', 'مساحة تخزين المتصفح امتلأت — الدفعة دي متحفظتش (ومفيش حاجة ناقصة اتسابت)'],
  missingName: ['Missing product name', 'اسم المنتج ناقص'], invalidPrice: ['Invalid price', 'سعر غير صالح'], negativePrice: ['Negative price', 'سعر بالسالب'], missingPrice: ['Missing price', 'السعر ناقص'], zeroPrice: ['Price is zero', 'السعر صفر'],
  duplicateSku: ['Duplicate SKU in the file', 'SKU مكرر في الملف'], duplicateId: ['Duplicate product ID / handle in the file', 'رقم أو رابط مكرر في الملف'], duplicateVariantSku: ['Duplicate variant SKU', 'SKU مكرر بين الخيارات'],
  missingCategory: ['No category', 'بدون تصنيف'], invalidImage: ['Invalid image URL (ignored)', 'رابط صورة غير صالح (اتتجاهل)'], invalidStock: ['Invalid inventory value (ignored)', 'قيمة مخزون غير صالحة (اتتجاهلت)'], unsupportedStatus: ['Unsupported status (treated as Active)', 'حالة غير مدعومة (اتعاملت كنشط)'],
  orphanVariant: ['Variant whose parent product was not found', 'خيار منتجه الأب مش موجود'], unattachedRow: ['Row not attached to any product', 'سطر غير مرتبط بمنتج'], invalidUrl: ['Invalid product URL (ignored)', 'رابط منتج غير صالح (اتتجاهل)'],
  currencyMixed: ['Different currency from the rest of the file', 'عملة مختلفة عن باقي الملف'], originalBelowPrice: ['Original price is not above selling price', 'السعر الأصلي مش أعلى من سعر البيع'], costAbovePrice: ['Cost is above selling price', 'التكلفة أعلى من سعر البيع'],
};
const lbl = (i: Issue, ar: boolean) => (ISSUE_TEXT[i.code]?.[ar ? 1 : 0] ?? i.code) + (i.value ? ` (${i.value})` : '');

/** Error / warning report of a validation run (downloadable CSV). */
export function errorReport(products: ProductDraft[], ar: boolean): (string | number)[][] {
  const out: (string | number)[][] = [[ar ? 'السطر' : 'Row', ar ? 'المنتج' : 'Product', 'SKU', ar ? 'النوع' : 'Severity', ar ? 'المشكلة' : 'Issue']];
  for (const p of products) for (const i of p.issues) out.push([i.rowNum ?? p.rowNums[0] ?? '', p.name, p.sku ?? '', i.severity === 'error' ? (ar ? 'خطأ' : 'Error') : (ar ? 'تنبيه' : 'Warning'), lbl(i, ar)]);
  return out;
}

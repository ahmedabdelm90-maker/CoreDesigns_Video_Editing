import { downloadBlob, toCsv } from './reports';

export const TEMPLATE_COLUMNS: { key: string; en: string; ar: string; required: boolean; note: [string, string]; sample: [string, string, string] }[] = [
  { key: 'Product Name', en: 'Product Name', ar: 'اسم المنتج', required: true, note: ['Required. The product name shown to customers.', 'مطلوب. اسم المنتج كما يظهر للعميل.'], sample: ['Oversize T-Shirt', 'Oversize T-Shirt - Black / M', 'Leather Wallet'] },
  { key: 'Product ID', en: 'Product ID', ar: 'رقم المنتج', required: false, note: ['Optional but recommended: your store\'s product ID. Used to detect existing products on later imports.', 'اختياري ومُفضّل: رقم المنتج في متجرك. بيستخدم لاكتشاف المنتجات الموجودة في الاستيرادات القادمة.'], sample: ['1001', '1001-BLK-M', '1002'] },
  { key: 'SKU', en: 'SKU', ar: 'كود المنتج (SKU)', required: false, note: ['Optional but recommended. Must be unique per product / variant.', 'اختياري ومُفضّل. لازم يكون فريد لكل منتج / خيار.'], sample: ['TEE-1', 'TEE-BLK-M', 'WAL-1'] },
  { key: 'Category', en: 'Category', ar: 'التصنيف', required: false, note: ['Optional. Use "Parent > Child" for hierarchy.', 'اختياري. استخدم "أب > ابن" للتصنيفات المتداخلة.'], sample: ['Clothing', '', 'Accessories > Wallets'] },
  { key: 'Subcategory', en: 'Subcategory', ar: 'التصنيف الفرعي', required: false, note: ['Optional.', 'اختياري.'], sample: ['T-Shirts', '', ''] },
  { key: 'Description', en: 'Description', ar: 'الوصف', required: false, note: ['Optional.', 'اختياري.'], sample: ['Heavy cotton tee', '', 'Genuine leather'] },
  { key: 'Selling Price', en: 'Selling Price', ar: 'سعر البيع', required: false, note: ['Optional. Numbers only (Arabic digits are accepted). Leave empty if unknown — it is never treated as zero.', 'اختياري. أرقام فقط (الأرقام العربية مقبولة). سيبه فاضي لو مش معروف — مش بيتحسب صفر.'], sample: ['450', '450', '600'] },
  { key: 'Original Price', en: 'Original Price', ar: 'السعر الأصلي', required: false, note: ['Optional. Price before the discount.', 'اختياري. السعر قبل الخصم.'], sample: ['550', '', ''] },
  { key: 'Cost', en: 'Cost', ar: 'التكلفة', required: false, note: ['Optional. Needed to calculate margins.', 'اختياري. مطلوب لحساب هامش الربح.'], sample: ['200', '200', '300'] },
  { key: 'Currency', en: 'Currency', ar: 'العملة', required: false, note: ['Optional. EGP, SAR, AED, USD…', 'اختياري. EGP أو SAR أو AED أو USD…'], sample: ['EGP', 'EGP', 'EGP'] },
  { key: 'Stock', en: 'Stock', ar: 'المخزون', required: false, note: ['Optional. Whole number ≥ 0.', 'اختياري. رقم صحيح ≥ 0.'], sample: ['20', '12', '8'] },
  { key: 'Product URL', en: 'Product URL', ar: 'رابط المنتج', required: false, note: ['Optional. Full link starting with https://', 'اختياري. رابط كامل يبدأ بـ https://'], sample: ['https://shop.example.com/tee', '', ''] },
  { key: 'Image URL', en: 'Image URL', ar: 'رابط الصورة', required: false, note: ['Optional. One or more links separated by comma.', 'اختياري. رابط أو أكتر مفصولين بفاصلة.'], sample: ['https://cdn.example.com/tee.jpg', '', ''] },
  { key: 'Parent Product ID', en: 'Parent Product ID', ar: 'رقم المنتج الأب', required: false, note: ['Optional. For a variant row: the Product ID of its parent product.', 'اختياري. لو الصف خيار (variant): رقم المنتج الأب.'], sample: ['', '1001', ''] },
  { key: 'Color', en: 'Color', ar: 'اللون', required: false, note: ['Optional. Variant attribute.', 'اختياري. خاصية الخيار.'], sample: ['', 'Black', ''] },
  { key: 'Size', en: 'Size', ar: 'المقاس', required: false, note: ['Optional. Variant attribute.', 'اختياري. خاصية الخيار.'], sample: ['', 'M', ''] },
  { key: 'Status', en: 'Status', ar: 'الحالة', required: false, note: ['Optional: active, draft, archived, out of stock, discontinued.', 'اختياري: active أو draft أو archived أو out of stock أو discontinued (أو نشط / مسودة).'], sample: ['active', 'active', 'draft'] },
];
const sampleRows = () => [0, 1, 2].map((i) => TEMPLATE_COLUMNS.map((c) => c.sample[i]));

/** CSV template: header + sample rows (instructions are in the Excel file and in the import wizard). */
export const downloadTemplateCsv = () => downloadBlob('strategy-os-products-template.csv', toCsv([TEMPLATE_COLUMNS.map((c) => c.key), ...sampleRows()]), 'text/csv;charset=utf-8');

/** Excel template: "Products" sheet (header + samples), "Instructions" sheet (required/optional, bilingual). */
export async function downloadTemplateXlsx(ar: boolean) {
  const mod = await import('exceljs'); const ExcelJS: any = (mod as any).default ?? mod; const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Products'); ws.addRow(TEMPLATE_COLUMNS.map((c) => c.key)); for (const r of sampleRows()) ws.addRow(r);
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }; TEMPLATE_COLUMNS.forEach((c, i) => { const cell = ws.getRow(1).getCell(i + 1); cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.required ? 'FFAE6B61' : 'FF451851' } }; ws.getColumn(i + 1).width = Math.max(16, c.key.length + 4); });
  const ins = wb.addWorksheet(ar ? 'تعليمات' : 'Instructions'); ins.views = [{ rightToLeft: ar }];
  ins.addRow([ar ? 'تعليمات استيراد المنتجات' : 'Product import instructions']).font = { bold: true, size: 14 };
  ins.addRow([ar ? 'الأعمدة الحمراء/المميزة مطلوبة، الباقي اختياري. الأسماء العربية والإنجليزية للأعمدة مقبولة. خيارات المنتج الواحد: اكتب رقم المنتج الأب في عمود "Parent Product ID".' : 'Only Product Name is required; everything else is optional. Arabic and English column names are accepted. For variants, write the parent product ID in "Parent Product ID".']);
  ins.addRow([]); ins.addRow([ar ? 'العمود' : 'Column', ar ? 'الاسم العربي' : 'Arabic name', ar ? 'مطلوب؟' : 'Required?', ar ? 'ملاحظات' : 'Notes']).font = { bold: true };
  for (const c of TEMPLATE_COLUMNS) ins.addRow([c.key, c.ar, c.required ? (ar ? 'مطلوب' : 'Required') : (ar ? 'اختياري' : 'Optional'), c.note[ar ? 1 : 0]]);
  ins.getColumn(1).width = 22; ins.getColumn(2).width = 22; ins.getColumn(3).width = 12; ins.getColumn(4).width = 90;
  const buf = await wb.xlsx.writeBuffer(); downloadBlob('strategy-os-products-template.xlsx', buf, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

import { it } from 'vitest'; import fs from 'node:fs';
import { PdfWriter } from '@/features/documents/pdf'; import { fonts } from '/home/user/CoreDesigns_Video_Editing/tests/helpers/fonts';
it('spike', async () => {
  const model = ({ lang: 'ar', title: 'عقد', header: { text: 'اسم الشركة', sub: 'CORE Designs' }, footer: { text: 'فوتر العقد', pageNumbers: true }, blocks: [
    { k: 'title', runs: [{ t: 'عقد خدمات تسويقية' }], sub: 'MSA-2026-001' },
    { k: 'h', level: 1, runs: [{ t: '1. أطراف العقد' }] },
    { k: 'p', runs: [{ t: 'تم الاتفاق بين شركة ' }, { t: 'CORE Designs', b: true }, { t: ' (الطرف الأول) والسيد أحمد محمد، هاتف +20 100 123 4567، على تقديم خدمات التسويق بقيمة 15,000 جنيه شهريًا (غير شاملة الضريبة).' }] },
    { k: 'li', runs: [{ t: 'إدارة السوشيال ميديا وإنشاء المحتوى' }] }, { k: 'li', runs: [{ t: 'Media Buying على Meta Ads و TikTok' }], ordered: true, n: 2 },
    { k: 'table', header: true, rows: [[[{ k: 'p', runs: [{ t: 'الخدمة' }] }], [{ k: 'p', runs: [{ t: 'السعر' }] }]], [[{ k: 'p', runs: [{ t: 'إدارة السوشيال' }] }], [{ k: 'p', runs: [{ t: '10,000 EGP' }] }]]] },
    { k: 'question', id: 'brief.overview', num: '1.1', text: 'ما هي نبذة عن البيزنس؟', help: 'اكتب بإيجاز', example: 'نصنع ركنات', type: 'longText', required: true },
    { k: 'sig', parties: [{ title: 'الطرف الأول', name: 'Provider', role: 'المدير' }, { title: 'الطرف الثاني', name: 'العميل' }] },
  ] } as any);
  const bytes = await PdfWriter.build(model, fonts()); const { buildDocx } = await import('@/features/documents/docx'); fs.writeFileSync('/tmp/s7/spike.docx', await buildDocx(model));
  fs.writeFileSync('/tmp/s7/spike.pdf', bytes);
});

import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs'; import JSZip from 'jszip'; import { PDFDocument, PDFCheckBox, PDFTextField } from 'pdf-lib';
import { DEFAULT_TEMPLATE } from '../src/features/questionnaire/bank';
import { generateQuestionnaire } from '../src/features/questionnaire/generate';
import { questionnaireDoc, buildXlsx } from '../src/features/questionnaire/export';
import { parseXlsx, parseDocx, parsePdf, coerce } from '../src/features/questionnaire/import';
import { buildDocx } from '../src/features/documents/docx'; import { PdfWriter } from '../src/features/documents/pdf'; import { parseXml } from '../src/features/questionnaire/xml';
import { fonts } from './helpers/fonts';

const secs = generateQuestionnaire(DEFAULT_TEMPLATE, { serviceIds: ['media_buying'], mode: 'all', known: {} });
const opts = (lang: 'ar' | 'en') => ({ lang, title: lang === 'ar' ? 'استبيان البيزنس' : 'Business questionnaire', clientName: 'Acme', templateId: 'tpl_default', mode: 'all' as const, provider: { name: lang === 'ar' ? 'كور ديزاينز' : 'Core Designs', footer: 'Confidential' } });

describe('XLSX round trip (deterministic by question id)', () => {
  it('exports ids + hidden meta and re-imports typed answers', async () => {
    const buf = await buildXlsx(secs, opts('ar')); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    const ws = wb.worksheets[0]; expect(ws.getCell('A1').value).toBe('ID'); expect(wb.getWorksheet('_meta')?.state).toBe('hidden');
    const fill: Record<string, string> = { 'q.biz.name': 'أكمي', 'q.price.min': '١٬٥٠٠', 'q.price.max': '20,000', 'q.obj.list': 'مبيعات ; وعي', 'q.media.tracking': 'نعم', 'q.model.type': 'متجر إلكتروني', 'q.comp.list': 'X | x.com | سعره أقل\nY | | ', 'q.media.pixel': 'بيكسل بس', 'q.ecom.aov': 'abc' };
    ws.eachRow((r, i) => { if (i > 1) { const id = String(r.getCell(1).value); if (fill[id] !== undefined) r.getCell(9).value = fill[id]; } });
    const out = new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer); const res = await parseXlsx(out, DEFAULT_TEMPLATE);
    expect(res.templateId).toBe('tpl_default'); expect(res.answers['q.biz.name']).toBe('أكمي'); expect(res.answers['q.price.min']).toBe(1500); expect(res.answers['q.price.max']).toBe(20000);
    expect(res.answers['q.obj.list']).toEqual(['sales', 'awareness']); expect(res.answers['q.media.tracking']).toBe(true); expect(res.answers['q.model.type']).toBe('ecommerce'); expect(res.answers['q.media.pixel']).toBe('pixel');
    expect(res.answers['q.comp.list']).toEqual([{ name: 'X', link: 'x.com', note: 'سعره أقل' }, { name: 'Y', link: '', note: '' }]);
    expect(res.answers['q.offer.overview']).toBeUndefined(); expect(res.unknownIds).toEqual([]);
  });
  it('invalid numbers are reported, never turned into 0', () => {
    const issues: never[] = []; const q = DEFAULT_TEMPLATE.questions.find((x) => x.id === 'q.price.min')!; expect(coerce(q, 'abc', issues)).toBeNull(); expect(issues.length).toBe(1);
  });
});

describe('DOCX export', () => {
  for (const lang of ['ar', 'en'] as const) it(`${lang}: valid package, well-formed XML, stable ids, RTL`, async () => {
    const bytes = await buildDocx(questionnaireDoc(secs, opts(lang))); const zip = await JSZip.loadAsync(bytes);
    for (const f of ['[Content_Types].xml', 'word/document.xml', 'docProps/custom.xml']) expect(zip.file(f), f).toBeTruthy();
    const xml = await zip.file('word/document.xml')!.async('string'); expect(() => parseXml(xml)).not.toThrow(); expect(xml).toContain('[Q:q.biz.name]');
    if (lang === 'ar') expect(xml).toContain('<w:bidi'); expect(await zip.file('docProps/custom.xml')!.async('string')).toContain('strategyos.template');
  });
  it('re-import reads typed answers, ticked options and tables', async () => {
    const bytes = await buildDocx(questionnaireDoc(secs, opts('en'))); const zip = await JSZip.loadAsync(bytes); let xml = await zip.file('word/document.xml')!.async('string');
    const inject = (id: string, text: string) => { const i = xml.indexOf(`[Q:${id}]`); const j = xml.indexOf('<w:p/>', xml.indexOf('</w:tc>', i)); xml = xml.slice(0, j) + `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>` + xml.slice(j + 6); };
    inject('q.biz.name', 'Acme &amp; Co'); inject('q.price.min', '1500');
    const t = xml.indexOf('[Q:q.model.type]'); const e = xml.indexOf('☐ E-commerce', t); xml = xml.slice(0, e) + '☒ E-commerce' + xml.slice(e + '☐ E-commerce'.length);
    zip.file('word/document.xml', xml); const res = await parseDocx(await zip.generateAsync({ type: 'uint8array' }), DEFAULT_TEMPLATE);
    expect(res.answers['q.biz.name']).toBe('Acme & Co'); expect(res.answers['q.price.min']).toBe(1500); expect(res.answers['q.model.type']).toBe('ecommerce'); expect(res.templateId).toBe('tpl_default');
  });
});

describe('PDF export', () => {
  for (const lang of ['ar', 'en'] as const) it(`${lang}: valid A4 PDF with fillable fields named by question id; re-import works`, async () => {
    const bytes = await PdfWriter.build(questionnaireDoc(secs, opts(lang)), fonts()); expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes); expect(doc.getPage(0).getSize().width).toBeCloseTo(595.28, 0); const form = doc.getForm(); const names = form.getFields().map((f) => f.getName());
    expect(names).toContain('q.biz.name'); expect(names).toContain('q.model.type::ecommerce'); expect(names).toContain('q.media.tracking::yes');
    form.getTextField('q.biz.name').setText('Acme'); form.getTextField('q.price.min').setText('2,500'); (form.getCheckBox('q.model.type::b2b') as PDFCheckBox).check(); (form.getCheckBox('q.media.tracking::no') as PDFCheckBox).check();
    for (const f of form.getFields()) expect(f instanceof PDFTextField || f instanceof PDFCheckBox).toBe(true);
    const res = await parsePdf(await doc.save(), DEFAULT_TEMPLATE); expect(res.answers['q.biz.name']).toBe('Acme'); expect(res.answers['q.price.min']).toBe(2500); expect(res.answers['q.model.type']).toBe('b2b'); expect(res.answers['q.media.tracking']).toBe(false);
  }, 30000);
});

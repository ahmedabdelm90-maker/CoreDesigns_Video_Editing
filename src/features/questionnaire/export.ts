import ExcelJS from 'exceljs';
import type { DocModel, QBlock, Block } from '../documents/model';
import type { GenSection, Question, Answer } from './types';

export interface ExportOpts { lang: 'ar' | 'en'; title: string; subtitle?: string; clientName?: string; templateId: string; mode: 'all' | 'unanswered'; provider?: { name?: string; sub?: string; logo?: string; footer?: string } }
const lab = (l: { en: string; ar: string }, lang: 'ar' | 'en') => l[lang];
export const typeLabel = (t: Question['type'], ar: boolean) => ({ shortText: ['Short text', 'نص قصير'], longText: ['Long text', 'نص طويل'], number: ['Number', 'رقم'], currency: ['Amount', 'مبلغ'], date: ['Date (YYYY-MM-DD)', 'تاريخ (YYYY-MM-DD)'], singleChoice: ['Choose one', 'اختيار واحد'], multiChoice: ['Choose all that apply', 'اختيار متعدد'], yesNo: ['Yes / No', 'نعم / لا'], url: ['Link (URL)', 'رابط'], table: ['Table', 'جدول'], repeatable: ['Repeatable records', 'سجلات متكررة'] }[t][ar ? 1 : 0]);
export const yesNoLabels = (ar: boolean) => (ar ? ['نعم', 'لا'] : ['Yes', 'No']);

/** The shared document model behind the questionnaire's preview, Word and PDF exports. */
export function questionnaireDoc(sections: GenSection[], o: ExportOpts): DocModel {
  const ar = o.lang === 'ar'; const blocks: Block[] = [];
  blocks.push({ k: 'title', runs: [{ t: o.title }], sub: [o.clientName, o.subtitle].filter(Boolean).join(' · ') || undefined });
  blocks.push({ k: 'p', runs: [{ t: ar ? 'من فضلك أجب عن الأسئلة التالية. الأسئلة المميزة بعلامة * إجبارية. لو إجابة سؤال مش متاحة سيبه فاضي ومتكتبش أرقام تقديرية.' : 'Please answer the questions below. Questions marked * are required. If you do not know an answer, leave it blank rather than guessing.' }], muted: true });
  let sn = 0;
  for (const s of sections) {
    sn++; blocks.push({ k: 'h', level: 1, runs: [{ t: `${sn}. ${lab(s.title, o.lang)}` }] });
    if (s.intro) blocks.push({ k: 'p', runs: [{ t: lab(s.intro, o.lang) }], muted: true });
    s.questions.forEach((q, i) => blocks.push(qBlock(q, `${sn}.${i + 1}`, o.lang)));
  }
  return {
    lang: o.lang, title: o.title,
    meta: { ref: o.templateId, subject: o.title, keywords: 'questionnaire', author: o.provider?.name, props: { 'strategyos.kind': 'questionnaire', 'strategyos.template': o.templateId, 'strategyos.mode': o.mode, 'strategyos.questionIds': sections.flatMap((s) => s.questions.map((q) => q.id)).join(',') } },
    header: o.provider ? { logo: o.provider.logo, text: o.provider.name, sub: o.provider.sub } : undefined, footer: { text: o.provider?.footer, pageNumbers: true }, blocks,
  };
}
function qBlock(q: Question, num: string, lang: 'ar' | 'en'): QBlock {
  return { k: 'question', id: q.id, num, text: lab(q.text, lang), help: q.help ? lab(q.help, lang) : undefined, example: q.example ? lab(q.example, lang) : undefined, type: q.type, required: q.required, options: q.options?.map((x) => ({ value: x.value, label: x[lang] })), columns: q.columns?.map((c) => ({ key: c.key, label: c[lang] })) };
}

/** XLSX: structured Question / Answer columns. The ID column (and the hidden _meta sheet) is what the re-import maps on. */
export async function buildXlsx(sections: GenSection[], o: ExportOpts): Promise<Uint8Array> {
  const ar = o.lang === 'ar'; const wb = new ExcelJS.Workbook(); wb.creator = o.provider?.name ?? 'STRATEGY OS'; wb.created = new Date();
  const ws = wb.addWorksheet(ar ? 'الاستبيان' : 'Questionnaire', { views: [{ rightToLeft: ar, state: 'frozen', ySplit: 1 }] });
  const H = ['ID', ar ? 'القسم' : 'Section', '#', ar ? 'السؤال' : 'Question', ar ? 'النوع' : 'Type', ar ? 'إجباري' : 'Required', ar ? 'الخيارات / الصيغة' : 'Options / format', ar ? 'ملاحظات' : 'Help', ar ? 'الإجابة' : 'Answer'];
  ws.columns = [{ width: 18 }, { width: 22 }, { width: 6 }, { width: 50 }, { width: 16 }, { width: 9 }, { width: 38 }, { width: 36 }, { width: 50 }];
  const head = ws.addRow(H); head.font = { bold: true, color: { argb: 'FFFFFFFF' } }; head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF451851' } }; head.alignment = { vertical: 'middle', wrapText: true };
  const [Y, N] = yesNoLabels(ar); let sn = 0;
  for (const s of sections) {
    sn++;
    s.questions.forEach((q, i) => {
      const fmt = q.options?.length ? q.options.map((x) => x[o.lang]).join(' ; ') : q.columns?.length ? `${q.columns.map((c) => c[o.lang]).join(' | ')}${ar ? ' — صف لكل سطر' : ' — one row per line'}` : q.type === 'yesNo' ? `${Y} / ${N}` : '';
      const r = ws.addRow([q.id, lab(s.title, o.lang), `${sn}.${i + 1}`, lab(q.text, o.lang), typeLabel(q.type, ar), q.required ? (ar ? 'نعم' : 'Yes') : '', fmt + (q.type === 'multiChoice' ? (ar ? ' (افصل بـ ;)' : ' (separate with ;)') : ''), q.help ? lab(q.help, o.lang) : '', '']);
      r.alignment = { vertical: 'top', wrapText: true }; const a = r.getCell(9); a.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFBEA' } }; a.protection = { locked: false };
      if (q.type === 'yesNo') a.dataValidation = { type: 'list', allowBlank: true, formulae: [`"${Y},${N}"`] };
      else if (q.type === 'singleChoice' && q.options && q.options.join('').length < 200 && !q.options.some((x) => x[o.lang].includes(','))) a.dataValidation = { type: 'list', allowBlank: true, formulae: [`"${q.options.map((x) => x[o.lang]).join(',')}"`] };
      else if (q.type === 'number' || q.type === 'currency') a.dataValidation = { type: 'decimal', operator: 'greaterThanOrEqual', formulae: [0], allowBlank: true, showErrorMessage: true, errorTitle: ar ? 'رقم' : 'Number', error: ar ? 'اكتب رقم فقط' : 'Enter a number only' };
      if (q.type === 'longText' || q.type === 'table' || q.type === 'repeatable') r.height = 48;
      if (q.required) r.getCell(6).font = { bold: true, color: { argb: 'FFB42318' } };
    });
  }
  ws.getColumn(1).font = { color: { argb: 'FF8A8590' }, size: 9 };
  const meta = wb.addWorksheet('_meta', { state: 'hidden' });
  for (const [k, v] of [['kind', 'strategyos-questionnaire'], ['template', o.templateId], ['lang', o.lang], ['mode', o.mode], ['generated', new Date().toISOString()]]) meta.addRow([k, v]);
  return new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer);
}
export const formatAnswer = (a: Answer, q: Question, lang: 'ar' | 'en'): string => {
  if (a == null) return ''; if (typeof a === 'boolean') return yesNoLabels(lang === 'ar')[a ? 0 : 1];
  if (Array.isArray(a)) return a.length && typeof a[0] === 'object' ? (a as Record<string, string>[]).map((r) => (q.columns ?? []).map((c) => r[c.key] ?? '').join(' | ')).join('\n') : (a as string[]).map((v) => q.options?.find((o) => o.value === v)?.[lang] ?? v).join(' ; ');
  if (q.options && typeof a === 'string') return q.options.find((o) => o.value === a)?.[lang] ?? a; return String(a);
};

import { pmToBlocks, textToPM, type Block, type DocModel, type Inline, type PMNode } from '../documents/model';
import { PRICING_MODELS, type LineResult } from '../agreements/finance';
import { freqLabel } from '../agreements/services';
import { BASE_CLAUSES, TYPE_OVERRIDES, DEFAULT_VALUES, type ClauseDef } from './clauses';
import { CONTRACT_TYPES, type Clause, type ContractContent, type ContractSnapshot, type ContractType } from './types';

export const BLANK = '________';
const money = (n: number | null | undefined, cur: string) => (n == null ? null : `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${cur}`);
const nm = (o: { en: string; ar: string }, ar: boolean) => (ar ? o.ar : o.en);

export interface BuildOpts { type: ContractType; lang: 'ar' | 'en'; ref: string; date: string; startDate: string; endDate: string; name?: string; vars?: Record<string, string>; includeAppendix?: boolean }
export const defaultVars = (): Record<string, string> => ({ notice_days: String(DEFAULT_VALUES.noticeDays), cure_days: String(DEFAULT_VALUES.cureDays), acceptance_days: String(DEFAULT_VALUES.acceptanceDays), governing_law: '', jurisdiction: '', approval_text: '', additional_terms: '', renewal_text: '' });

const paras = (t: string): string => t;
/** The 28-clause library in one language, with the contract type's wording applied. Also used to re-add a removed clause. */
export function libraryClauses(type: ContractType, lang: 'ar' | 'en'): Clause[] {
  const ov = TYPE_OVERRIDES[type]; const ar = lang === 'ar';
  return BASE_CLAUSES.map((d: ClauseDef, i) => { const base = ar ? d.ar : d.en; const body = ov[d.key]?.[lang] ?? base.body; return { id: `cl_${d.key}`, key: d.key, title: base.title, body: textToPM(paras(body)), auto: d.auto, enabled: true, front: d.front, order: i + 1 }; });
}
/** Builds the editable contract (28 clauses) from the type's wording. Nothing here depends on client data: placeholders are resolved at render. */
export function buildContent(snap: ContractSnapshot, o: BuildOpts): ContractContent {
  const ar = o.lang === 'ar'; const ov = TYPE_OVERRIDES[o.type]; const p = snap.provider;
  const clauses: Clause[] = libraryClauses(o.type, o.lang); void ov;
  return {
    lang: o.lang, type: o.type, name: o.name ?? nm(CONTRACT_TYPES.find((t) => t.value === o.type)!, ar), ref: o.ref, date: o.date, startDate: o.startDate, endDate: o.endDate, clauses, vars: { ...defaultVars(), ...o.vars },
    header: { logo: p.logo, text: p.commercialName || p.legalName, sub: '' }, footer: { text: p.footer, pageNumbers: true }, includeAppendix: o.includeAppendix ?? true,
  };
}

export interface Resolved { map: Record<string, string>; missing: string[] }
function periodText(months: number | null, ar: boolean): string | null { if (months == null) return null; return ar ? `${months} ${months >= 3 && months <= 10 ? 'أشهر' : 'شهرًا'}` : `${months} month${months === 1 ? '' : 's'}`; }
export function placeholders(c: ContractContent, s: ContractSnapshot): Resolved {
  const ar = c.lang === 'ar'; const cur = s.financialInput.currency; const f = s.financial; const miss = new Set<string>(); const sig = s.contacts.find((x) => x.isSignatory); const prim = s.contacts.find((x) => x.isPrimary) ?? s.contacts[0];
  const req = (key: string, v: string | null | undefined) => { if (v && v.trim()) return v.trim(); miss.add(key); return BLANK; };
  const addr = [s.legal?.address, s.legal?.city, s.legal?.country].filter(Boolean).join('، ');
  const pay = s.financialInput.payment;
  const payText = pay.mode === 'monthlyAdvance' ? (ar ? 'تُسدد كل دفعة مقدمًا قبل بدء الفترة التي تخصها' : 'Each instalment is paid in advance of the period it covers') : pay.mode === 'upfrontPercent' ? (ar ? `تُسدد دفعة مقدمة بنسبة ${pay.upfrontPct ?? BLANK}% من القيمة الثابتة عند التوقيع، ويُسدد الباقي على أقساط شهرية` : `An upfront payment of ${pay.upfrontPct ?? BLANK}% of the fixed fees is due on signing, the balance in monthly instalments`) : (ar ? 'تُسدد الدفعات وفق الجدول المتفق عليه' : 'Payments are due on the agreed schedule');
  const dueBits = [pay.dueDay ? (ar ? `يوم ${pay.dueDay} من كل شهر` : `due on day ${pay.dueDay} of each month`) : '', pay.netDays ? (ar ? `خلال ${pay.netDays} يومًا من تاريخ الفاتورة` : `within ${pay.netDays} days of invoice`) : ''].filter(Boolean).join(ar ? '، ' : ', ');
  const adText = s.financialInput.adBudgetMonthly != null ? (ar ? `الميزانية الإعلانية الشهرية المقدّرة هي ${money(s.financialInput.adBudgetMonthly, cur)}، وهي تقدير قابل للتعديل باتفاق الطرفين وليست رسومًا لمقدم الخدمة.` : `The estimated monthly advertising budget is ${money(s.financialInput.adBudgetMonthly, cur)}; it is an estimate adjustable by agreement and is not a fee to the Service Provider.`) : (ar ? 'تُحدد الميزانية الإعلانية باتفاق كتابي بين الطرفين.' : 'The advertising budget shall be agreed by the parties in writing.');
  const v = c.vars; const map: Record<string, string> = {
    contract_title: c.name, contract_ref: req('contract_ref', c.ref), contract_date: req('contract_date', c.date),
    provider_name: req('provider_name', s.provider.commercialName || s.provider.legalName), provider_legal_name: req('provider_legal_name', s.provider.legalName), provider_rep: req('provider_rep', s.provider.representative),
    business_name: req('business_name', s.brandName), legal_name: req('legal_name', s.legal?.legalName || s.brandName), signatory_name: req('signatory_name', sig?.fullName),
    client_name: req('client_name', prim?.fullName), client_phone: req('client_phone', prim?.phone), client_email: req('client_email', prim?.email), client_address: req('client_address', addr),
    selected_services: s.services.map((x) => nm(x.name, ar)).join(ar ? '، ' : ', ') || BLANK,
    scope_of_work: s.services.map((x) => `${nm(x.name, ar)}${x.scope.description ? `: ${x.scope.description}` : ''}`).join('\n') || BLANK,
    monthly_fees: money(f.monthlyFixedFees, cur) ?? BLANK, one_time_fees: money(f.oneTimeFees, cur) ?? BLANK, total_value: money(f.contractServiceValue, cur) ?? (miss.add('total_value'), BLANK),
    ad_budget: money(s.financialInput.adBudgetMonthly, cur) ?? BLANK, ad_budget_text: adText,
    start_date: req('start_date', c.startDate), end_date: req('end_date', c.endDate), duration: periodText(s.months, ar) ?? (miss.add('duration'), BLANK),
    payment_terms: `${payText}${dueBits ? (ar ? ` (${dueBits})` : ` (${dueBits})`) : ''}.`,
    notice_days: v.notice_days || BLANK, cure_days: v.cure_days || BLANK, acceptance_days: v.acceptance_days || BLANK,
    governing_law: req('governing_law', v.governing_law), jurisdiction: req('jurisdiction', v.jurisdiction),
    approval_text: v.approval_text ?? '', additional_terms: v.additional_terms?.trim() || s.provider.defaultTerms?.trim() || (ar ? 'لا توجد شروط إضافية ما لم يُتفق عليها كتابيًا.' : 'There are no additional conditions unless agreed in writing.'),
    renewal_text: v.renewal_text?.trim() || (ar ? `لا يتجدد هذا العقد تلقائيًا. يجوز للطرفين تجديده باتفاق كتابي قبل تاريخ الانتهاء (${c.endDate || BLANK}) بمدة لا تقل عن ${v.notice_days || BLANK} يومًا، بنفس الشروط أو بشروط يتفقان عليها.` : `This agreement does not renew automatically. The parties may renew it by written agreement at least ${v.notice_days || BLANK} days before the end date (${c.endDate || BLANK}), on the same or agreed revised terms.`),
  };
  return { map, missing: [...miss] };
}
export const PLACEHOLDER_KEYS = ['client_name', 'business_name', 'legal_name', 'provider_name', 'provider_legal_name', 'provider_rep', 'client_phone', 'client_email', 'client_address', 'signatory_name', 'selected_services', 'scope_of_work', 'monthly_fees', 'one_time_fees', 'total_value', 'ad_budget', 'start_date', 'end_date', 'duration', 'payment_terms', 'contract_ref', 'contract_date', 'contract_title'];

const sub = (t: string, m: Record<string, string>) => t.replace(/\{\{\s*([\w]+)\s*\}\}/g, (x, k: string) => (k in m ? m[k] : x));
export function resolvePM(n: PMNode, m: Record<string, string>): PMNode { return n.type === 'text' ? { ...n, text: sub(n.text ?? '', m) } : n.content ? { ...n, content: n.content.map((c) => resolvePM(c, m)) } : n; }
/** Unresolved `{{x}}` left in the text (typos in custom clauses) — surfaced as warnings. */
export function unknownPlaceholders(c: ContractContent, known: Record<string, string>): string[] { const out = new Set<string>(); const visit = (n: PMNode) => { if (n.type === 'text') for (const m of (n.text ?? '').matchAll(/\{\{\s*(\w+)\s*\}\}/g)) if (!(m[1] in known)) out.add(m[1]); n.content?.forEach(visit); }; c.clauses.filter((x) => x.enabled).forEach((x) => visit(x.body)); return [...out]; }

const T = (s: string, o: Partial<Inline> = {}): Inline[] => [{ t: s, ...o }];
const cell = (s: string, b = false): Block[] => [{ k: 'p', runs: T(s, { b }) }];
const row = (...cs: string[]): Block[][] => cs.map((x) => cell(x));
const head = (...cs: string[]): Block[][] => cs.map((x) => cell(x, true));

function feesBlocks(s: ContractSnapshot, ar: boolean): Block[] {
  const cur = s.financialInput.currency; const f = s.financial; const out: Block[] = []; const byId = new Map(f.lines.map((l) => [l.serviceId, l]));
  const modelName = (id: string) => { const sv = s.financialInput.services.find((x) => x.serviceId === id); const m = PRICING_MODELS.find((x) => x.value === sv?.model); return m ? (ar ? m.ar : m.en) : ''; };
  const rows: Block[][][] = [head(ar ? 'الخدمة' : 'Service', ar ? 'نموذج التسعير' : 'Pricing model', ar ? 'المبلغ الثابت' : 'Fixed amount', ar ? 'المبلغ التقديري (غير مضمون)' : 'Estimated amount (not guaranteed)')];
  for (const sv of s.services) {
    const l: LineResult | undefined = byId.get(sv.id) ?? byId.get(sv.pricing.serviceId); const p = sv.pricing;
    const fixed = l?.fixedPerPeriod != null ? `${money(l.fixedPerPeriod, cur)}${l.frequency === 'oneTime' || p.model === 'project' ? (ar ? ' (مرة واحدة)' : ' (one-time)') : ` / ${freqLabel(l.frequency === 'monthly' ? 'monthly' : l.frequency, ar)}`}` : (ar ? '—' : '—');
    const basis = p.commissionPct != null ? (ar ? `${p.commissionPct}% من ${p.estimatedBasisMonthly != null ? `${money(p.estimatedBasisMonthly, cur)} شهريًا (تقدير)` : 'الأساس المتفق عليه'}` : `${p.commissionPct}% of ${p.estimatedBasisMonthly != null ? `${money(p.estimatedBasisMonthly, cur)} per month (estimate)` : 'the agreed basis'}`) : '';
    const est = l?.estVariableMonthly != null ? `${money(l.estVariableMonthly, cur)} / ${ar ? 'شهر' : 'month'}${basis ? ` — ${basis}` : ''}` : basis || '—';
    rows.push(row(nm(sv.name, ar), modelName(sv.pricing.serviceId), fixed, est));
  }
  out.push({ k: 'table', header: true, widths: [3, 2.4, 2.6, 3.2], rows });
  const sum: Block[][][] = [];
  const add = (label: string, v: string | null, bold = false) => { if (v != null) sum.push([cell(label, bold), cell(v, bold)]); };
  add(ar ? 'الرسوم الشهرية الثابتة' : 'Fixed monthly fees', f.monthlyFixedFees > 0 ? money(f.monthlyFixedFees, cur) : null);
  add(ar ? 'الرسوم لمرة واحدة' : 'One-time fees', f.oneTimeFees > 0 ? money(f.oneTimeFees, cur) : null);
  add(ar ? 'الخصومات' : 'Discounts', f.discountsTotal > 0 ? `- ${money(f.discountsTotal, cur)}` : null);
  add(ar ? 'الضرائب على الرسوم الثابتة' : 'Tax on fixed fees', f.taxFixed > 0 ? money(f.taxFixed, cur) : null);
  add(ar ? 'إجمالي قيمة الخدمات الثابتة للعقد (قبل الضريبة)' : 'Total fixed service value (before tax)', f.contractServiceValue != null ? money(f.contractServiceValue, cur) : BLANK, true);
  if (f.estimatedVariableMonthly > 0) add(ar ? 'الرسوم المتغيرة التقديرية شهريًا (غير مضمونة)' : 'Estimated variable fees per month (not guaranteed)', money(f.estimatedVariableMonthly, cur));
  if (sum.length) out.push({ k: 'spacer', h: 6 }, { k: 'table', widths: [6, 4], rows: sum });
  if (f.estimatedVariableMonthly > 0) out.push({ k: 'p', small: true, muted: true, runs: T(ar ? 'ملاحظة: المبالغ التقديرية والمرتبطة بالأداء مبنية على فروض الاتفاق ولا تُعد رسومًا مضمونة؛ تُحسب فعليًا على الأساس المتفق عليه.' : 'Note: estimated and performance-based amounts rest on the agreement\'s assumptions and are not guaranteed fees; they are calculated on the agreed basis as actually incurred.') });
  return out;
}

export interface Rendered { doc: DocModel; missing: string[]; unknown: string[] }
/** The single render path: preview, DOCX and PDF all consume this DocModel. */
export function renderContract(c: ContractContent, s: ContractSnapshot): Rendered {
  const ar = c.lang === 'ar'; const { map, missing } = placeholders(c, s); const blocks: Block[] = []; const cur = s.financialInput.currency; let n = 0;
  const clauses = c.clauses.filter((x) => x.enabled).sort((a, b) => a.order - b.order);
  const front = clauses.filter((x) => x.front); const body = clauses.filter((x) => !x.front);
  for (const cl of front) {
    const bl = pmToBlocks(resolvePM(cl.body, map)); if (cl.key === 'title') { blocks.push({ k: 'title', runs: T(plainOf(bl) || c.name), sub: undefined }); continue; }
    blocks.push(...bl.map((b) => (b.k === 'p' ? { ...b, align: 'center' as const } : b)));
  }
  for (const cl of body) {
    const isApx = cl.auto === 'appendix'; if (isApx && !c.includeAppendix) continue;
    if (isApx) blocks.push({ k: 'pagebreak' }); else n++;
    blocks.push({ k: 'h', level: 1, runs: T(isApx ? cl.title : `${n}. ${cl.title}`) });
    blocks.push(...pmToBlocks(resolvePM(cl.body, map)).filter((b) => !(b.k === 'p' && b.runs.every((r) => !r.t.trim()))));
    switch (cl.auto) {
      case 'parties': blocks.push(...partiesBlocks(s, ar)); break;
      case 'services': s.services.forEach((x, i) => blocks.push({ k: 'li', ordered: true, n: i + 1, runs: T(nm(x.name, ar), { b: true }).concat(x.scope.description ? T(` — ${x.scope.description}`) : []) })); if (!s.services.length) blocks.push({ k: 'p', runs: T(BLANK) }); break;
      case 'deliverables': blocks.push(deliverablesTable(s, ar)); break;
      case 'fees': blocks.push(...feesBlocks(s, ar)); break;
      case 'payment': if (s.schedule.length) blocks.push({ k: 'table', header: true, widths: [4, 2.5, 3.5], rows: [head(ar ? 'الدفعة' : 'Instalment', ar ? 'تاريخ الاستحقاق' : 'Due date', ar ? 'المبلغ' : 'Amount'), ...s.schedule.map((i) => row(i.label, i.dueDate ?? (ar ? 'يحدد لاحقًا' : 'To be set'), i.kind === 'estimated' ? (ar ? 'متغير — يُحسب فعليًا (غير مضمون)' : 'Variable — billed as incurred (not guaranteed)') : (money(i.amount, cur) ?? '—')))] }); break;
      case 'signatures': blocks.push({ k: 'sig', parties: [{ title: ar ? 'الطرف الأول (مقدم الخدمة)' : 'First party (Service Provider)', name: s.provider.legalName || s.provider.commercialName || BLANK, role: [s.provider.representative, s.provider.representativeTitle].filter(Boolean).join(' — ') || BLANK }, { title: ar ? 'الطرف الثاني (العميل)' : 'Second party (Client)', name: s.legal?.legalName || s.brandName || BLANK, role: s.contacts.find((x) => x.isSignatory)?.fullName || BLANK }] }); break;
      case 'appendix': blocks.push(...appendixBlocks(s, ar)); break;
      default: break;
    }
  }
  const p = s.provider;
  const doc: DocModel = { lang: c.lang, title: c.name, meta: { ref: c.ref, subject: c.name, author: p.legalName || p.commercialName, props: { 'strategyos.kind': 'contract', 'strategyos.ref': c.ref, 'strategyos.type': c.type } }, header: { logo: c.header.logo, text: c.header.text, sub: c.header.sub }, footer: { text: c.footer.text, pageNumbers: c.footer.pageNumbers }, blocks };
  return { doc, missing, unknown: unknownPlaceholders(c, map) };
}
const plainOf = (bs: Block[]) => bs.map((b) => ('runs' in b ? b.runs.map((r) => r.t).join('') : '')).join(' ').trim();
function partiesBlocks(s: ContractSnapshot, ar: boolean): Block[] {
  const p = s.provider; const l = s.legal; const prim = s.contacts.find((x) => x.isPrimary) ?? s.contacts[0];
  /** In Arabic text a leading '+' or digit would be reordered by the bidi algorithm ("+20 100…" → "100… 20+"), so such values get a left-to-right mark. */
  const lines = (pairs: [string, string | undefined][]) => pairs.filter(([, v]) => v && v.trim()).map(([k, v]) => `${k}: ${ar && /^[+\d]/.test(v!.trim()) ? '\u200E' : ''}${v}`);
  const A = lines([[ar ? 'الاسم القانوني' : 'Legal name', p.legalName], [ar ? 'السجل التجاري' : 'Commercial reg.', p.commercialReg], [ar ? 'الرقم الضريبي' : 'Tax no.', p.taxReg], [ar ? 'العنوان' : 'Address', p.address], [ar ? 'الهاتف' : 'Phone', p.phone], [ar ? 'البريد' : 'Email', p.email]]);
  const B = lines([[ar ? 'الاسم القانوني' : 'Legal name', l?.legalName], [ar ? 'العلامة التجارية' : 'Brand', s.brandName], [ar ? 'السجل التجاري' : 'Commercial reg.', l?.commercialReg], [ar ? 'الرقم الضريبي' : 'Tax no.', l?.taxReg], [ar ? 'العنوان' : 'Address', [l?.address, l?.city, l?.country].filter(Boolean).join('، ')], [ar ? 'الهاتف' : 'Phone', prim?.phone], [ar ? 'البريد' : 'Email', prim?.email]]);
  const col = (ls: string[]): Block[] => (ls.length ? ls : [BLANK]).map((x) => ({ k: 'p' as const, runs: T(x) }));
  return [{ k: 'table', header: true, rows: [[cell(ar ? 'الطرف الأول' : 'First party', true), cell(ar ? 'الطرف الثاني' : 'Second party', true)], [col(A), col(B)]] }];
}
function deliverablesTable(s: ContractSnapshot, ar: boolean): Block {
  const rows: Block[][][] = [head(ar ? 'الخدمة' : 'Service', ar ? 'المخرج' : 'Deliverable', ar ? 'الكمية' : 'Quantity', ar ? 'التكرار' : 'Frequency')];
  for (const sv of s.services) { if (!sv.scope.deliverables.length) rows.push(row(nm(sv.name, ar), '—', '—', '—')); for (const d of sv.scope.deliverables) rows.push(row(nm(sv.name, ar), d.name, d.qty == null ? (ar ? 'يحدد لاحقًا' : 'To be agreed') : String(d.qty), freqLabel(d.frequency, ar))); }
  return { k: 'table', header: true, widths: [2.5, 4, 1.5, 2], rows };
}
export function appendixBlocks(s: ContractSnapshot, ar: boolean): Block[] {
  const out: Block[] = [];
  for (const sv of s.services) {
    const sc = sv.scope; out.push({ k: 'h', level: 2, runs: T(nm(sv.name, ar)) }); const r: Block[][][] = []; const add = (k: string, v: string | undefined | null) => { if (v && v.trim()) r.push([cell(k, true), cell(v)]); };
    add(ar ? 'الوصف' : 'Description', sc.description);
    add(ar ? 'المنصات' : 'Platforms', sc.platforms.join(ar ? '، ' : ', '));
    add(ar ? 'الفترة' : 'Period', [sc.startDate, sc.endDate].filter(Boolean).join(' → '));
    add(ar ? 'المخرجات' : 'Deliverables', sc.deliverables.map((d) => `${d.name}${d.qty != null ? ` × ${d.qty}` : ''} (${freqLabel(d.frequency, ar)})`).join('\n'));
    add(ar ? 'يشمل' : 'Included', sc.included.join('\n')); add(ar ? 'لا يشمل' : 'Excluded', sc.excluded.join('\n'));
    add(ar ? 'مسؤوليات العميل' : 'Client responsibilities', sc.clientResponsibilities.join('\n')); add(ar ? 'مسؤوليات مقدم الخدمة' : 'Provider responsibilities', sc.providerResponsibilities.join('\n'));
    add(ar ? 'عدد التعديلات' : 'Included revisions', sc.revisions == null ? '' : String(sc.revisions)); add(ar ? 'دورية التقارير' : 'Reporting', sc.reporting); add(ar ? 'آلية الاعتماد' : 'Approval', sc.approval);
    add(ar ? 'الاعتماديات' : 'Dependencies', sc.dependencies.join('\n')); add(ar ? 'الطلبات الإضافية' : 'Additional requests', sc.additionalRequests); add(ar ? 'شروط خاصة بالخدمة' : 'Service terms', sc.terms);
    if (r.length) out.push({ k: 'table', widths: [2.5, 7.5], rows: r });
  }
  return out;
}

import type { DB } from '@/repositories';
import type { Lang, Rec } from '@/types';
import { deriveMetrics, suggestDecision } from './metrics';
import { optLabel } from '@/lib/options';
import { fmtMoney, fmtNum, tx } from '@/lib/utils';
import { involves, isOverdue } from '@/lib/workflow';
import { LINK_COLLECTIONS, matchesScope } from './offers';

export interface ReportData {
  title: string; period: string; summary: string; objectives: string[]; tva: { label: string; target: string; actual: string; pct: number | null }[];
  metrics: { label: string; value: string }[]; chart: { title: string; data: { name: string; value: number; value2?: number }[]; series2?: string };
  insights: string[]; problems: string[]; learnings: string[]; recs: string[]; next: string[];
}

/** Builds a report from demo data. Pure function → easy to unit test and to swap for server-side generation later. */
/** `scope`: 'all' | '__brand' | offer id — limits linkable records (content, campaigns, tests, learnings…) to a product / service. */
export function buildReport(db: DB, clientId: string, template: string, lang: Lang, scope = 'all'): ReportData {
  const ar = lang === 'ar'; const L = (en: string, a: string) => (ar ? a : en);
  const client = db.clients.find((c) => c.id === clientId)!;
  const by = (c: keyof DB) => db[c].filter((r: Rec) => r.clientId === clientId && ((LINK_COLLECTIONS as readonly string[]).includes(c) ? matchesScope(r, scope, db.offers, { cats: db.offerCategories, groups: db.productGroups }) : true));
  const camps = by('campaigns'), content = by('content'), tests = by('tests'), learnings = by('learnings'), plans = by('plans');
  const sum = (k: string) => camps.reduce((a, c) => a + (Number(c[k]) || 0), 0);
  const spend = sum('a_spend'), leads = sum('a_leads'), rev = sum('a_revenue'), budget = sum('budget');
  const published = content.filter((c) => ['published', 'analysis'].includes(c.stage)).length;
  const overdue = content.filter(isOverdue).length;
  const monthly = plans.find((p) => p.level === 'monthly' && p.status === 'active') ?? plans.find((p) => p.level === 'monthly');
  const done = tests.filter((x) => x.status === 'completed');
  const decisions = done.map((x) => suggestDecision(x));
  const templateLabel = optLabel('reportTemplate', template, lang);

  let chart: ReportData['chart'];
  if (template === 'social') { chart = { title: L('Content by platform', 'المحتوى حسب المنصة'), data: ['facebook', 'instagram', 'tiktok', 'linkedin', 'youtube', 'snapchat'].map((p) => ({ name: optLabel('platform', p, lang), value: content.filter((c) => c.platform === p).length })).filter((d) => d.value) }; }
  else if (template === 'testing') { chart = { title: L('Tests by suggested decision', 'الاختبارات حسب القرار المقترح'), data: ['scale', 'iterate', 'retest', 'pause', 'stop', 'insufficient'].map((d) => ({ name: optLabel('decision', d, lang), value: tests.filter((x) => suggestDecision(x).decision === d).length })).filter((d) => d.value) }; }
  else if (template === 'campaign' || template === 'annual' || template === 'quarterly') { chart = { title: L('Spend vs. revenue by campaign', 'الإنفاق مقابل الإيراد لكل حملة'), series2: L('Revenue', 'الإيراد'), data: camps.map((c) => ({ name: tx(c.name, lang).slice(0, 24), value: c.a_spend ?? 0, value2: c.a_revenue ?? 0 })) }; }
  else if (template === 'team') { chart = { title: L('Open items per member', 'مهام مفتوحة لكل عضو'), data: db.team.filter((m) => (m.clientIds ?? []).includes(clientId) && m.role !== 'client').map((m) => ({ name: m.name.split(' ')[0], value: content.filter((c) => involves(c, m.id) && !['published', 'analysis'].includes(c.stage)).length })) }; }
  else { chart = { title: L('Content by workflow stage', 'المحتوى حسب مرحلة الإنتاج'), data: ['backlog', 'selected', 'copywriting', 'production', 'internalReview', 'clientApproval', 'revision', 'approved', 'scheduled', 'published', 'analysis'].map((s) => ({ name: optLabel('stage', s, lang), value: content.filter((c) => c.stage === s).length })).filter((d) => d.value) }; }

  const best = [...done].sort((a, b) => (deriveMetrics(b, 'v').roas ?? 0) - (deriveMetrics(a, 'v').roas ?? 0))[0];
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
  return {
    title: `${client.name} — ${templateLabel}`, period: ar ? 'ديسمبر 2026 (بيانات تجريبية)' : 'December 2026 (demo data)',
    summary: ar ? `ملخص تجريبي لـ ${client.name}: تم إنفاق ${fmtMoney(spend, lang)} من أصل ${fmtMoney(budget, lang)} ميزانية حملات، وتحقيق ${fmtNum(leads, lang)} ليد، وإيراد ${fmtMoney(rev, lang)}. تم نشر ${published} من ${content.length} عنصر محتوى، و${overdue} عنصر متأخر. كل الأرقام وهمية للعرض.`
      : `Demo summary for ${client.name}: ${fmtMoney(spend, lang)} spent of ${fmtMoney(budget, lang)} campaign budget, ${fmtNum(leads, lang)} leads and ${fmtMoney(rev, lang)} revenue. ${published} of ${content.length} content items published, ${overdue} overdue. All figures are fictional demo data.`,
    objectives: (monthly?.objectives ?? []).map((o: any) => tx(o, lang)),
    tva: [
      { label: L('Ad spend vs. budget', 'الإنفاق مقابل الميزانية'), target: fmtMoney(budget, lang), actual: fmtMoney(spend, lang), pct: pct(spend, budget) },
      { label: L('Leads vs. target', 'الليدز مقابل المستهدف'), target: fmtNum(sum('t_leads'), lang), actual: fmtNum(leads, lang), pct: pct(leads, sum('t_leads')) },
      { label: L('Revenue vs. target', 'الإيراد مقابل المستهدف'), target: fmtMoney(sum('t_revenue'), lang), actual: fmtMoney(rev, lang), pct: pct(rev, sum('t_revenue')) },
      { label: L('Content published vs. planned', 'المحتوى المنشور مقابل المخطط'), target: fmtNum(content.length, lang), actual: fmtNum(published, lang), pct: pct(published, content.length) },
    ],
    metrics: [
      { label: L('Spend', 'الإنفاق'), value: fmtMoney(spend, lang) }, { label: L('Leads', 'الليدز'), value: fmtNum(leads, lang) }, { label: 'CPL', value: leads ? fmtMoney(spend / leads, lang) : 'N/A' },
      { label: L('Revenue', 'الإيراد'), value: fmtMoney(rev, lang) }, { label: 'ROAS', value: spend ? (rev / spend).toFixed(2) : 'N/A' }, { label: L('Tests completed', 'اختبارات مكتملة'), value: fmtNum(done.length, lang) },
    ],
    chart,
    insights: [
      best ? L(`Best business outcome among completed tests: ${tx(best.name, lang)} (variant ROAS ${(deriveMetrics(best, 'v').roas ?? 0).toFixed(2)}).`, `أفضل نتيجة تجارية بين الاختبارات المكتملة: ${tx(best.name, lang)} (ROAS الـ Variant ${(deriveMetrics(best, 'v').roas ?? 0).toFixed(2)}).`) : L('No completed tests yet.', 'مفيش اختبارات مكتملة لسه.'),
      L(`${decisions.filter((d) => d.decision === 'insufficient').length + tests.filter((x) => x.status !== 'completed').length} test(s) still lack sufficient data.`, `${decisions.filter((d) => d.decision === 'insufficient').length + tests.filter((x) => x.status !== 'completed').length} اختبار لسه بياناته غير كافية.`),
    ],
    problems: [overdue ? L(`${overdue} overdue production item(s).`, `${overdue} عنصر إنتاج متأخر.`) : L('No overdue items.', 'مفيش عناصر متأخرة.'), ...tests.filter((x) => x.status !== 'completed').slice(0, 2).map((x) => L(`Test "${tx(x.name, lang)}" is waiting for data.`, `اختبار "${tx(x.name, lang)}" في انتظار البيانات.`))],
    learnings: learnings.slice(0, 3).map((l) => tx(l.learning, lang)),
    recs: [L('Allocate budget by cost per qualified outcome, not CPL/CTR alone.', 'وزّع الميزانية حسب تكلفة النتيجة المؤهلة، مش CPL أو CTR لوحدهم.'), L('Document every test result as a learning within 48 hours.', 'سجّل نتيجة كل اختبار كدرس خلال 48 ساعة.')],
    next: [L('Close overdue production items this week.', 'قفل عناصر الإنتاج المتأخرة الأسبوع ده.'), L('Review running tests at their review dates.', 'راجع الاختبارات الشغالة في مواعيد مراجعتها.'), L('Prepare next month\'s plan from recorded learnings.', 'جهّز خطة الشهر الجاي من الدروس المسجلة.')],
  };
}

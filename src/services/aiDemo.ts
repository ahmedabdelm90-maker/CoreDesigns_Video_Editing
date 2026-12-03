import type { DB } from '@/repositories';
import type { Lang } from '@/types';
import { tx } from '@/lib/utils';
import { suggestDecision } from './metrics';

export const AI_CAPABILITIES = [
  { id: 'brief', en: 'Analyze business brief', ar: 'تحليل بريف البيزنس' }, { id: 'audience', en: 'Generate audience research framework', ar: 'إطار بحث الجمهور' }, { id: 'pillars', en: 'Suggest content pillars', ar: 'اقتراح محاور المحتوى' },
  { id: 'topics', en: 'Suggest topics', ar: 'اقتراح مواضيع' }, { id: 'angles', en: 'Generate marketing angles', ar: 'توليد زوايا تسويقية' }, { id: 'concepts', en: 'Generate creative concepts', ar: 'توليد أفكار إبداعية' },
  { id: 'hooks', en: 'Generate hooks', ar: 'توليد هوكس' }, { id: 'brief2', en: 'Draft creative brief', ar: 'كتابة بريف إبداعي' }, { id: 'perf', en: 'Analyze performance', ar: 'تحليل الأداء' },
  { id: 'hyp', en: 'Suggest testing hypotheses', ar: 'اقتراح فرضيات اختبار' }, { id: 'report', en: 'Generate strategic report', ar: 'إنشاء تقرير استراتيجي' },
] as const;

/**
 * DEMO ONLY — NOT an AI model. Returns templated text assembled from the selected client's own records,
 * so the interface can be reviewed. Replace with a server-side call (VITE_AI_ENDPOINT) in Phase I.
 */
export function demoAnswer(db: DB, clientId: string, cap: string, lang: Lang): string {
  const ar = lang === 'ar'; const by = (c: keyof DB) => db[c].filter((r) => r.clientId === clientId); const client = db.clients.find((c) => c.id === clientId)!;
  const list = (rows: any[], key: string, n = 4) => rows.slice(0, n).map((r) => `• ${tx(r[key], lang)}`).join('\n') || '—';
  const head = ar ? `🧪 رد تجريبي (قالب جاهز، مش مولّد من نموذج) — العميل: ${client.name}\n\n` : `🧪 Demo response (template, not model-generated) — client: ${client.name}\n\n`;
  switch (cap) {
    case 'brief': return head + (ar ? 'ملخص السياق المتاح:\n' : 'Available context summary:\n') + `${tx(db.businessProfiles.find((b) => b.clientId === clientId)?.overview, lang)}\n\n${ar ? 'الأهداف' : 'Objectives'}:\n${list((db.businessProfiles.find((b) => b.clientId === clientId)?.objectives ?? []).map((o: any) => ({ o })), 'o')}`;
    case 'audience': return head + (ar ? 'إطار مقترح لبحث الجمهور:\n1) الوضع الحالي والمطلوب\n2) نقاط الألم والاعتراضات\n3) لغة العميل (Voice of Customer)\n4) المصادر ومستوى الثقة\n\nالشرائح الحالية:\n' : 'Suggested audience research framework:\n1) Current vs. desired situation\n2) Pains & objections\n3) Customer language (VoC)\n4) Sources & confidence\n\nExisting segments:\n') + list(by('audiences'), 'name');
    case 'pillars': return head + (ar ? 'محاور موجودة (راجعها قبل إضافة جديد):\n' : 'Existing pillars (review before adding):\n') + list(by('pillars'), 'name') + (ar ? '\n\nفكرة: أضف محور "إثبات ونتائج" لو مش موجود.' : '\n\nIdea: add a "Proof & results" pillar if missing.');
    case 'topics': return head + (ar ? 'مواضيع موجودة:\n' : 'Existing topics:\n') + list(by('topics'), 'name', 5);
    case 'angles': return head + (ar ? 'زوايا موجودة وتصنيفها:\n' : 'Existing angles:\n') + list(by('angles'), 'name', 6) + (ar ? '\n\nجرّب تصنيفات ناقصة: Urgency / Comparison / Authority.' : '\n\nTry missing categories: Urgency / Comparison / Authority.');
    case 'concepts': return head + (ar ? 'أفكار حالية:\n' : 'Current concepts:\n') + list(by('concepts'), 'title', 5);
    case 'hooks': return head + (ar ? 'هوكس حالية (استلهم منها):\n' : 'Current hooks (use as inspiration):\n') + list(by('concepts'), 'hook', 5) + (ar ? '\n\nقاعدة: رقم محدد + نتيجة مفاجئة.' : '\n\nRule of thumb: a specific number + a surprising outcome.');
    case 'brief2': { const c = by('concepts')[0]; return head + (c ? `${ar ? 'بريف مسودة' : 'Draft brief'} — ${c.creativeId}\n${ar ? 'الهوك' : 'Hook'}: ${tx(c.hook, lang)}\n${ar ? 'الرسالة' : 'Message'}: ${tx(c.mainMessage, lang)}\n${ar ? 'التوجيه البصري' : 'Visual'}: ${tx(c.visual, lang)}\nCTA: ${tx(c.cta, lang)}` : '—'); }
    case 'perf': { const tests = by('tests'); return head + tests.map((x) => { const d = suggestDecision(x); return `• ${x.testId}: ${d.decision} — ${(ar ? d.reasonsAr : d.reasons)[0]}`; }).join('\n'); }
    case 'hyp': return head + (ar ? 'فرضيات مقترحة:\n• لو غيّرنا الهوك لرقم محدد، هيرتفع الـ Hook Rate.\n• لو أضفنا إثبات اجتماعي في أول 3 ثواني، هتتحسن تكلفة الليد المؤهل.\n• لو قسمنا الكرييتيف حسب الدور، هتتحسن جودة الليدز.' : 'Suggested hypotheses:\n• Specific-number hooks raise Hook Rate.\n• Social proof in the first 3s lowers cost per qualified lead.\n• Role-split creatives improve lead quality.');
    default: return head + (ar ? 'من صفحة التقارير تقدر تنشئ تقرير كامل من بيانات العميل.' : 'Use the Reports page to generate a full report from this client\'s data.');
  }
}

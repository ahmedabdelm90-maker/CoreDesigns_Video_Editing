import type { CollectionName, Rec } from '@/types';
import { b } from '@/lib/utils';
import { eleven } from './eleven';
import { core } from './core';
import { smart } from './smart';
import { tree } from './tree';
import { team } from './team';

/** Bump when mock data shape changes so stale localStorage is re-seeded. */
export const SEED_VERSION = 3;

export interface Spec {
  client: Record<string, any>; business: Record<string, any>;
  audiences: any[]; insights: any[]; competitors: any[]; plans: any[]; social: any[]; pillars: any[]; topics: any[]; angles: any[]; concepts: any[];
  content: any[]; campaigns: any[]; tests: any[]; learnings: any[]; events: any[]; assets: any[];
}

const REF_KEYS = ['audienceId', 'insightId', 'pillarId', 'topicId', 'angleId', 'conceptId', 'campaignId', 'controlId', 'variantId', 'testId', 'linkedConceptId'];
const REF_ARR = ['audienceIds', 'conceptIds', 'pillarIds'];
const stamp = '2026-11-01T09:00:00.000Z';

function scope(cid: string, rows: any[]): Rec[] {
  return rows.map((r) => {
    const o: Rec = { ...r, id: `${cid}_${r.k ?? r.id}`, clientId: cid, createdAt: stamp, updatedAt: stamp };
    delete o.k;
    for (const k of REF_KEYS) if (o[k]) o[k] = `${cid}_${o[k]}`;
    for (const k of REF_ARR) if (o[k]) o[k] = o[k].map((x: string) => `${cid}_${x}`);
    return o;
  });
}

export function buildSeed(): Record<CollectionName, Rec[]> {
  const out: Record<string, Rec[]> = {};
  const push = (c: string, rows: Rec[]) => { (out[c] ??= []).push(...rows); };
  push('team', team.map((m) => ({ ...m, createdAt: stamp, updatedAt: stamp }) as Rec));
  const clients: Rec[] = [];
  for (const spec of [eleven, core, smart, tree]) {
    const cid = spec.client.id as string;
    clients.push({ ...spec.client, createdAt: stamp, updatedAt: stamp } as Rec);
    const { swot, ...bp } = spec.business;
    push('businessProfiles', scope(cid, [{ k: 'bp', ...bp, sw_s: swot?.strengths ?? [], sw_w: swot?.weaknesses ?? [], sw_o: swot?.opportunities ?? [], sw_t: swot?.threats ?? [] }]));
    push('audiences', scope(cid, spec.audiences)); push('insights', scope(cid, spec.insights)); push('competitors', scope(cid, spec.competitors));
    push('plans', scope(cid, spec.plans)); push('socialPlans', scope(cid, spec.social));
    push('pillars', scope(cid, spec.pillars)); push('topics', scope(cid, spec.topics)); push('angles', scope(cid, spec.angles)); push('concepts', scope(cid, spec.concepts));
    push('content', scope(cid, spec.content)); push('campaigns', scope(cid, spec.campaigns)); push('tests', scope(cid, spec.tests)); push('learnings', scope(cid, spec.learnings));
    push('events', scope(cid, spec.events)); push('assets', scope(cid, spec.assets));
  }
  out.clients = clients;
  out.notifications = [
    { id: 'n1', title: b('Client approval pending', 'موافقة العميل معلّقة'), body: b('ELEVEN — "400K surprise" video waits for approval', 'ELEVEN — فيديو "مفاجأة الـ 400 ألف" منتظر موافقة العميل'), date: '2026-12-02', link: '/c/c_eleven/production' },
    { id: 'n2', title: b('Overdue task', 'مهمة متأخرة'), body: b('CORE Designs — carousel design is overdue', 'CORE Designs — تصميم الكاروسيل متأخر'), date: '2026-12-01', link: '/c/c_core/production' },
    { id: 'n3', title: b('Test ready for decision', 'اختبار جاهز للقرار'), body: b('ELEVEN hook test reached review date', 'اختبار الهوك لـ ELEVEN وصل لموعد المراجعة'), date: '2026-12-02', link: '/c/c_eleven/testing' },
    { id: 'n4', title: b('Demo data notice', 'تنبيه البيانات التجريبية'), body: b('All numbers in this workspace are fictional demo data.', 'كل الأرقام في المساحة دي بيانات وهمية للعرض.'), date: '2026-12-03', link: '/settings' },
  ].map((n) => ({ ...n, createdAt: stamp, updatedAt: stamp })) as Rec[];
  out.reports = []; out.activity = [];
  return out as Record<CollectionName, Rec[]>;
}

/** Content builder helper shared by client specs. */
export type CT = [k: string, en: string, ar: string, concept: string | null, platform: string, format: string, stage: string, publish: string, due: string, funnel: string, dist: string, priority?: string];
export function contentFrom(rows: CT[], concepts: any[], extra: Record<string, any> = {}, campaignOf: (k: string) => string | undefined = () => undefined) {
  return rows.map(([k, en, ar, cKey, platform, format, stage, publish, due, funnel, dist, priority]) => {
    const c = concepts.find((x) => x.k === cKey);
    const video = ['talkingHead', 'ugc', 'igc', 'motion', 'screen', 'demo', 'testimonial', 'educational', 'caseStudy', 'comparison'].includes(format);
    const done = ['published', 'analysis'].includes(stage);
    return {
      k, contentId: `${extra.code}-CT-${k.replace(/\D/g, '').padStart(3, '0')}`, title: b(en, ar), conceptId: c?.k, angleId: c?.angleId, topicId: c?.topicId, pillarId: extra.pillarOf?.(c?.topicId),
      campaignId: campaignOf(k), platform, format, stage, publishDate: publish, dueDate: due, funnel, distribution: dist, priority: priority ?? 'medium', objective: extra.objective ?? 'leads', awareness: 'problem',
      hook: c?.hook ?? b('', ''), caption: c ? b(`${c.mainMessage.en}\n\n${c.cta.en}`, `${c.mainMessage.ar}\n\n${c.cta.ar}`) : b('Caption draft…', 'مسودة الكابشن…'), script: c?.script, cta: c?.cta,
      brief: c ? b(`Visual: ${c.visual.en}`, `التوجيه البصري: ${c.visual.ar}`) : b('Brief to be written', 'البريف لسه مكتوبش'),
      copywriterId: 'u_youssef', designerId: video ? undefined : 'u_hana', editorId: video ? 'u_karim' : undefined, reviewerId: 'u_laila',
      comments: stage === 'revision' ? [{ id: 'cm1', by: 'u_laila', text: b('Hook is too long — cut to 8 words.', 'الهوك طويل — اختصره لـ 8 كلمات.'), at: '2026-11-30T10:00:00Z' }] : [],
      checklist: [{ id: 'ck1', text: b('Hook approved', 'الهوك معتمد'), done: !['backlog', 'selected'].includes(stage) }, { id: 'ck2', text: b('Brand tone checked', 'مراجعة نبرة البراند'), done: ['clientApproval', 'approved', 'scheduled', 'published', 'analysis'].includes(stage) }, { id: 'ck3', text: b('CTA & link verified', 'التأكد من الـ CTA واللينك'), done: done }],
      approvals: ['approved', 'scheduled', 'published', 'analysis'].includes(stage) ? [{ id: 'ap1', by: 'u_sara', status: 'approved', at: due, note: b('Approved', 'تمت الموافقة') }] : stage === 'revision' ? [{ id: 'ap1', by: 'u_sara', status: 'revision', at: due, note: b('Needs revision', 'مطلوب تعديل') }] : [],
      versions: [{ id: 'v1', at: due, by: 'u_youssef', note: b('First draft', 'المسودة الأولى') }],
      activity: [{ id: 'ac1', at: due, by: 'u_youssef', text: b(`Moved to ${stage}`, `انتقل إلى ${stage}`) }],
      ...(done ? { p_reach: 20000 + (k.length * 3719) % 30000, p_impressions: 31000 + (k.length * 5113) % 40000, p_engagement: 900 + (k.length * 211) % 1500, p_clicks: 400 + (k.length * 97) % 800, p_leads: 12 + (k.length * 7) % 30 } : {}),
    };
  });
}

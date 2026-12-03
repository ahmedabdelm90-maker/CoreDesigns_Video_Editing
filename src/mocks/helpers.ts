import { b } from '@/lib/utils';

export interface Spec {
  client: Record<string, any>; business: Record<string, any>;
  audiences: any[]; insights: any[]; competitors: any[]; plans: any[]; social: any[]; pillars: any[]; topics: any[]; angles: any[]; concepts: any[];
  content: any[]; campaigns: any[]; tests: any[]; learnings: any[]; events: any[]; assets: any[];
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

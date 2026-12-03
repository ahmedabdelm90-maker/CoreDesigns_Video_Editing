import type { CollectionName, Rec } from '@/types';
import { b } from '@/lib/utils';
import { eleven } from './eleven';
import { core } from './core';
import { smart } from './smart';
import { tree } from './tree';
import { team } from './team';
import { treeOffers, applyTreeLinks, treeExtraCampaign } from './offers';

/** Bump when mock data shape changes so stale localStorage is re-seeded. */
export const SEED_VERSION = 4;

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
    push('content', scope(cid, spec.content)); push('campaigns', scope(cid, spec.campaigns)); push('tests', scope(cid, spec.tests).map((r) => ({ ...r, testId: String(r.testId).replace(`${cid}_`, '') }))); push('learnings', scope(cid, spec.learnings));
    push('events', scope(cid, spec.events)); push('assets', scope(cid, spec.assets));
  }
  out.clients = clients;
  Object.assign(out, treeOffers());
  out.campaigns = [...out.campaigns, treeExtraCampaign()];
  applyTreeLinks(out);
  const bp = out.businessProfiles.find((x) => x.clientId === 'c_tree'); if (bp) bp.offerModel = 'both';
  out.notifications = [
    { id: 'n1', title: b('Client approval pending', 'موافقة العميل معلّقة'), body: b('ELEVEN — "400K surprise" video waits for approval', 'ELEVEN — فيديو "مفاجأة الـ 400 ألف" منتظر موافقة العميل'), date: '2026-12-02', link: '/c/c_eleven/production' },
    { id: 'n2', title: b('Overdue task', 'مهمة متأخرة'), body: b('CORE Designs — carousel design is overdue', 'CORE Designs — تصميم الكاروسيل متأخر'), date: '2026-12-01', link: '/c/c_core/production' },
    { id: 'n3', title: b('Test ready for decision', 'اختبار جاهز للقرار'), body: b('ELEVEN hook test reached review date', 'اختبار الهوك لـ ELEVEN وصل لموعد المراجعة'), date: '2026-12-02', link: '/c/c_eleven/testing' },
    { id: 'n4', title: b('Demo data notice', 'تنبيه البيانات التجريبية'), body: b('All numbers in this workspace are fictional demo data.', 'كل الأرقام في المساحة دي بيانات وهمية للعرض.'), date: '2026-12-03', link: '/settings' },
  ].map((n) => ({ ...n, createdAt: stamp, updatedAt: stamp })) as Rec[];
  out.reports = []; out.activity = [];
  return out as Record<CollectionName, Rec[]>;
}

export { contentFrom } from './helpers';
export type { CT, Spec } from './helpers';

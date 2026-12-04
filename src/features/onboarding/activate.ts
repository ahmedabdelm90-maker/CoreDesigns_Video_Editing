import type { DB } from '@/repositories';
import type { Rec } from '@/types';
import { uid } from '@/lib/utils';
import { commitImport } from '../brief-import/merge';
import { calcFinancials, buildSchedule } from '../agreements/finance';
import { recommendModules } from '../agreements/lifecycle';
import { createContract } from '../contracts/status';
import type { QTemplate } from '../questionnaire/types';
import { answersToValues, financialInput, normalizeContacts, type OnboardingRecord } from './model';
import { hasValue } from '../brief-import/prefill';

const lines = (s: unknown) => (typeof s === 'string' ? s : '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.trim().toLowerCase();
const mk = <T extends object>(p: string, d: T): Rec => ({ ...d, id: uid(p), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }) as unknown as Rec;
export interface ActivationResult { db: DB; clientId: string; contractId?: string }

/**
 * Creates the client workspace and everything gathered during onboarding in ONE step (pure function over the DB — the caller applies it).
 * Nothing is written before this; drafts live only in `onboardings`. A signed contract is never required here.
 */
export function activateOnboarding(db0: DB, onb: OnboardingRecord, tpl: QTemplate, by = 'system'): ActivationResult {
  const d = onb.data; const b = d.business; const values = answersToValues(d.brief.answers, tpl); const v = (k: string) => values[k];
  let db = { ...db0 } as DB; const add = (col: keyof DB, rec: Rec) => { (db as unknown as Record<string, Rec[]>)[col as string] = [...(db[col] as Rec[]), rec]; return rec; };
  const name = b.brandName.trim() || String(v('name') ?? '').trim(); const code = name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'NEW';
  const fin = financialInput(d); const calc = calcFinancials(fin); const modules = d.activation.modules.length ? d.activation.modules : recommendModules(d.services.map((s) => s.categoryId));
  const client = add('clients', mk('cl', { name, code, industry: b.industry || (v('industry') as string) || '', status: 'onboarding', managerId: b.managerId || undefined, teamIds: b.teamIds, contractStart: d.financial.startDate || undefined, contractEnd: d.financial.endDate || undefined, monthlyBudget: (v('monthlyBudget') as number | undefined) ?? d.financial.adBudgetMonthly ?? null, objective: (v('objective') as string) || '', progress: 0, color: b.color, brandAssets: b.logo ? [{ name: 'logo', url: b.logo }] : [], logo: b.logo, modules, onboardingId: onb.id, scoreWeights: { relevance: 20, insight: 20, impact: 25, evidence: 15, feasibility: 10, cost: 10 } }));
  const cid = client.id;
  // business profile / audience / channel plans / annual plan: same shape the classic wizard creates
  const channels = (v('channels') as string[] | undefined) ?? [];
  add('businessProfiles', mk('bp', { clientId: cid, overview: b.description || v('overview') || '', model: b.model || v('model') || '', objectives: v('objectives') ?? [], usp: v('usp'), positioning: v('positioning'), tone: v('tone'), kpis: v('kpis') ?? [], links: b.website ? [`Website|${b.website}`] : [], swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] }, offerModel: v('offerModel') || undefined, offerOverview: v('offerOverview'), currency: v('currency') || undefined, minPrice: v('minPrice') ?? null, maxPrice: v('maxPrice') ?? null, avgPrice: v('avgPrice') ?? null, pricingNotes: v('pricingNotes'), challenges: lines(v('challenges')), previousPerformance: v('previousPerformance') }));
  if (hasValue(v('audienceName'))) add('audiences', mk('au', { clientId: cid, name: v('audienceName'), demographics: v('audienceDemo'), painPoints: lines(v('pain')), platforms: channels, confidence: 'low' }));
  channels.forEach((p) => add('socialPlans', mk('sp', { clientId: cid, platform: p, role: { en: 'Define the platform role', ar: 'حدد دور المنصة' }, frequency: 3, mix: { educational: 30, promotional: 25, socialProof: 20, behindScenes: 15, entertainment: 10 } })));
  add('plans', mk('pl', { clientId: cid, level: 'annual', title: `${name} — ${new Date().getFullYear() + 1}`, year: new Date().getFullYear() + 1, status: 'draft', objectives: v('objectives') ?? [], kpis: v('kpis') ?? [], budget: null }));
  // competitors typed in the questionnaire + detected in an imported brief
  const compAns = (d.brief.answers['q.comp.list'] as { name?: string }[] | undefined) ?? []; const typed = compAns.map((r) => r.name ?? '').filter(Boolean);
  const imp = d.brief.imp;
  if (imp) {
    const chosen = new Set((d.brief.offers ?? []).filter((o) => o.include).map((o) => o.id)); const typedSet = new Set(typed.map(norm));
    const firstAud = imp.entities.find((e) => e.entityType === 'audience' && e.action !== 'skip')?.id;
    const entities = imp.entities.map((e) => ({ ...e, action: (e.action === 'skip' ? 'skip' : e.entityType === 'business' ? 'skip' : e.entityType === 'offer' ? (chosen.has(e.id) ? 'create' : 'skip') : e.entityType === 'audience' ? (e.id === firstAud ? 'skip' : 'create') : e.entityType === 'competitor' ? (typedSet.has(norm(e.renamedTo ?? e.name)) ? 'skip' : 'create') : e.action) as typeof e.action }));
    const proposals = imp.proposals.filter((p) => p.entityType !== 'business').map((p) => ({ ...p, decision: 'accepted' as const }));
    const res = commitImport(db, { clientId: cid, mode: 'fill', entities, proposals, importId: imp.id, userName: imp.userName }); db = res.db;
    add('briefImports', mk('bi', { ...imp, clientId: cid, status: 'committed', committedAt: new Date().toISOString(), entities, proposals, changeLog: res.log }));
    const detected = new Set(imp.entities.filter((e) => e.entityType === 'competitor').map((e) => norm(e.renamedTo ?? e.name)));
    typed.filter((n) => !detected.has(norm(n))).forEach((n) => add('competitors', mk('co', { clientId: cid, name: n })));
  } else typed.forEach((n) => add('competitors', mk('co', { clientId: cid, name: n })));
  // onboarding data
  normalizeContacts(d.contacts).filter((c) => c.fullName.trim()).forEach((c) => add('clientContacts', mk('kc', { ...c, clientId: cid })));
  if (d.comm) add('notificationPrefs', mk('np', { clientId: cid, channel: d.comm.channel, language: d.comm.language, events: {}, reminders: { enabled: false, after24h: true, after48h: true, customHours: null, beforePublishHours: 48, maxCount: 3, channels: ['email', 'inApp'], notifyManagerDaysBefore: 2 } }));
  add('businessLegal', mk('bl', { clientId: cid, legalName: b.legalName, country: b.country, city: b.city, address: b.address, website: b.website, social: b.social, commercialReg: b.commercialReg, taxReg: b.taxReg, logo: b.logo, industry: b.industry, businessModel: b.model, description: b.description }));
  d.services.forEach((s, i) => add('clientServices', mk('cs', { id: s.id, clientId: cid, serviceId: s.serviceId, custom: s.custom, name: s.name, categoryId: s.categoryId, scope: s.scope, pricing: s.pricing, order: i + 1 })));
  if (d.services.length && !d.financial.skipped) add('financialAgreements', mk('fa', { clientId: cid, input: fin, result: calc, schedule: buildSchedule(fin, calc, { upfront: 'Upfront', monthN: (n) => `Month ${n}`, oneTime: 'One-time', variable: 'Variable (estimated)', expenses: 'Expenses' }), currency: d.financial.currency, startDate: d.financial.startDate, endDate: d.financial.endDate }));
  add('questionnaireResponses', mk('qr', { clientId: cid, templateId: d.brief.templateId, method: d.brief.method, answers: d.brief.answers, updatedBy: by }));
  let contractId: string | undefined;
  if (d.contract.enabled && d.contract.content) {
    const id = uid('ct'); const r = createContract({ id, clientId: cid, ref: d.contract.content.ref, content: d.contract.content, serviceIds: d.services.map((s) => s.serviceId), value: calc.contractServiceValue, currency: d.financial.currency, by });
    add('contracts', { ...r.contract, createdAt: r.contract.createdAt, updatedAt: r.contract.updatedAt } as unknown as Rec); add('contractVersions', r.version as unknown as Rec); add('contractStatusHistory', r.event as unknown as Rec); contractId = id;
  }
  db = { ...db, onboardings: db.onboardings.map((o) => (o.id === onb.id ? ({ ...o, status: 'activated', clientId: cid, updatedAt: new Date().toISOString() } as Rec) : o)) } as DB;
  return { db, clientId: cid, contractId };
}

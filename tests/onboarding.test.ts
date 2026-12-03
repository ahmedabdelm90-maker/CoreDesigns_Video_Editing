import { describe, it, expect } from 'vitest';
import { emptyDb } from '../src/features/brief-import/prefill';
import { activateOnboarding } from '../src/features/onboarding/activate';
import { emptyOnboardingData, emptyContact, setPrimary, setSignatory, normalizeContacts, stepStates, answersToValues, valuesToAnswers, briefQuestionnaire, reqState, type OnboardingRecord } from '../src/features/onboarding/model';
import { DEFAULT_TEMPLATE } from '../src/features/questionnaire/bank';
import { buildContent } from '../src/features/contracts/generate';
import { snapshot } from './helpers/snapshot';
import { emptyPricing } from '../src/features/agreements/finance';
import { defaultScope, DEFAULT_SERVICES } from '../src/features/agreements/services';
import { unmetReqs, DEFAULT_REQS } from '../src/features/agreements/lifecycle';
import type { DB } from '../src/repositories';
import type { Rec } from '../src/types';

const svc = (id: string, i: number) => { const d = DEFAULT_SERVICES.find((x) => x.id === id)!; return { id: `s${i}`, serviceId: id, custom: false, name: d.name, categoryId: d.categoryId, scope: defaultScope(d, false), pricing: { ...emptyPricing(`s${i}`), baseFee: 5000 } }; };
function onboarding(): OnboardingRecord {
  const d = emptyOnboardingData(); d.contacts = normalizeContacts([{ ...emptyContact('k1'), fullName: 'Sara', phone: '+20 1', email: 's@x.test' }, { ...emptyContact('k2'), fullName: 'Omar', phone: '+20 2' }]);
  d.contacts = setSignatory(d.contacts, 'k2'); d.business = { ...d.business, brandName: 'Acme', legalName: 'Acme LLC', industry: 'Furniture', description: 'We make furniture' };
  d.services = [svc('smm', 1), svc('media_buying', 2), { ...svc('smm', 3), id: 's3', serviceId: 'custom_1', custom: true, name: { en: 'Custom thing', ar: 'خدمة مخصصة' } }];
  d.brief.answers = { 'q.biz.name': 'Acme', 'q.biz.industry': 'Furniture', 'q.biz.overview': 'x', 'q.model.model': 'sells', 'q.obj.list': ['sales'], 'q.obj.main': 'grow', 'q.offer.type': 'products', 'q.offer.overview': 'sofas', 'q.price.min': 1000, 'q.price.max': 9000, 'q.aud.name': 'Families', 'q.prev.channels': ['facebook', 'instagram'], 'q.comp.list': [{ name: 'Rival', link: '', note: '' }], 'q.media.budget': 20000 };
  d.financial = { ...d.financial, startDate: '2026-02-01', endDate: '2026-07-31', adBudgetMonthly: 20000 };
  const s = snapshot(); d.contract = { enabled: true, type: 'msa', lang: 'en', ref: 'MSA-2026-001', content: buildContent(s, { type: 'msa', lang: 'en', ref: 'MSA-2026-001', date: '2026-01-15', startDate: '2026-02-01', endDate: '2026-07-31' }) };
  return { id: 'ob1', name: 'Acme', step: 7, status: 'draft', visited: {}, data: d, createdAt: '', updatedAt: '' };
}
const base = (): DB => { const db = emptyDb(); db.clients = [{ id: 'c_other', name: 'Other', createdAt: '', updatedAt: '' }]; db.businessProfiles = [{ id: 'bp0', clientId: 'c_other', overview: 'keep', createdAt: '', updatedAt: '' }]; return db; };

describe('contacts', () => {
  it('primary and signatory are chosen independently; exactly one primary', () => {
    let cs = normalizeContacts([emptyContact('a'), emptyContact('b'), emptyContact('c')]); expect(cs.filter((c) => c.isPrimary).map((c) => c.id)).toEqual(['a']);
    cs = setSignatory(setPrimary(cs, 'b'), 'c'); expect(cs.find((c) => c.isPrimary)!.id).toBe('b'); expect(cs.find((c) => c.isSignatory)!.id).toBe('c'); expect(cs.find((c) => c.id === 'c')!.roles).toContain('signatory');
    cs = setSignatory(cs, 'a'); expect(cs.filter((c) => c.isSignatory).length).toBe(1); expect(cs.find((c) => c.id === 'c')!.roles).not.toContain('signatory');
  });
});
describe('answers ↔ brief values', () => {
  it('round-trips through the schema targets', () => { const a = onboarding().data.brief.answers; const v = answersToValues(a, DEFAULT_TEMPLATE); expect(v.minPrice).toBe(1000); expect(v.channels).toEqual(['facebook', 'instagram']); expect(valuesToAnswers(v, DEFAULT_TEMPLATE)['q.price.max']).toBe(9000); });
  it('kpis typed as lines become the list the brief expects', () => { expect(answersToValues({ 'q.obj.kpis': 'ROAS\nCPL' }, DEFAULT_TEMPLATE).kpis).toEqual(['ROAS', 'CPL']); });
  it('unanswered mode drops answered questions', () => { const d = onboarding().data; const all = briefQuestionnaire(d, DEFAULT_TEMPLATE, 'all').flatMap((s) => s.questions).length; const un = briefQuestionnaire(d, DEFAULT_TEMPLATE, 'unanswered').flatMap((s) => s.questions).length; expect(un).toBeLessThan(all); });
});
describe('step completion and activation requirements', () => {
  it('reports per-step states; contract optional → skipped', () => {
    const d = onboarding().data; const s = stepStates(d, DEFAULT_TEMPLATE); expect(s.client).toBe('complete'); expect(s.business).toBe('complete'); expect(s.services).toBe('complete'); expect(s.financial).not.toBe('empty'); expect(s.contract).toBe('complete');
    d.contract.enabled = false; expect(stepStates(d, DEFAULT_TEMPLATE).contract).toBe('skipped'); expect(stepStates(emptyOnboardingData(), DEFAULT_TEMPLATE).client).toBe('empty');
  });
  it('default requirements do not include a signed contract; empty onboarding fails them', () => { expect(unmetReqs(DEFAULT_REQS, reqState(onboarding().data, DEFAULT_TEMPLATE))).toEqual([]); expect(unmetReqs(DEFAULT_REQS, reqState(emptyOnboardingData(), DEFAULT_TEMPLATE)).length).toBe(2); });
});
describe('activation', () => {
  it('creates the client + related records in one step, isolated by clientId, existing clients untouched', () => {
    const db0 = base(); const onb = onboarding(); db0.onboardings = [onb as unknown as Rec]; const r = activateOnboarding(db0, onb, DEFAULT_TEMPLATE, 'u1'); const cid = r.clientId; const db = r.db;
    expect(db.clients.length).toBe(2); expect(db.clients.find((c) => c.id === cid)!.name).toBe('Acme'); expect(db.clients.find((c) => c.id === 'c_other')).toEqual(db0.clients[0]);
    expect(db.businessProfiles.filter((x) => x.clientId === 'c_other')).toEqual(db0.businessProfiles); const bp = db.businessProfiles.find((x) => x.clientId === cid)!; expect(bp.minPrice).toBe(1000); expect(bp.avgPrice).toBeNull();
    expect(db.clientContacts.filter((c) => c.clientId === cid).length).toBe(2); expect(db.clientContacts.find((c) => c.fullName === 'Omar')!.isSignatory).toBe(true); expect(db.businessLegal.find((l) => l.clientId === cid)!.legalName).toBe('Acme LLC');
    expect(db.clientServices.filter((c) => c.clientId === cid).length).toBe(3); expect(db.clientServices.some((c) => c.custom)).toBe(true); expect(db.competitors.some((c) => c.clientId === cid && c.name === 'Rival')).toBe(true); expect(db.socialPlans.filter((p) => p.clientId === cid).length).toBe(2);
    expect(db.financialAgreements.find((f) => f.clientId === cid)!.result.contractServiceValue).toBe(90000); expect(db.contracts.find((c) => c.clientId === cid)!.status).toBe('draft'); expect(db.contractVersions.length).toBe(1); expect(db.contractStatusHistory.length).toBe(1);
    expect(db.onboardings[0].status).toBe('activated'); expect(db.onboardings[0].clientId).toBe(cid); for (const col of ['clientContacts', 'clientServices', 'contracts', 'financialAgreements'] as const) expect(db[col].every((x) => x.clientId === cid)).toBe(true);
    expect(db.clients.find((c) => c.id === cid)!.modules).toContain('campaigns');
  });
  it('works without a contract (a signed contract is never required)', () => { const onb = onboarding(); onb.data.contract = { ...onb.data.contract, enabled: false, content: null }; const db0 = base(); db0.onboardings = [onb as unknown as Rec]; const r = activateOnboarding(db0, onb, DEFAULT_TEMPLATE); expect(r.contractId).toBeUndefined(); expect(r.db.contracts.length).toBe(0); expect(r.db.clients.length).toBe(2); });
  it('missing numbers stay null, never 0', () => { const onb = onboarding(); onb.data.brief.answers = {}; onb.data.financial.adBudgetMonthly = null; const db0 = base(); db0.onboardings = [onb as unknown as Rec]; const r = activateOnboarding(db0, onb, DEFAULT_TEMPLATE); const c = r.db.clients.find((x) => x.id === r.clientId)!; expect(c.monthlyBudget).toBeNull(); const bp = r.db.businessProfiles.find((x) => x.clientId === r.clientId)!; expect([bp.minPrice, bp.maxPrice, bp.avgPrice]).toEqual([null, null, null]); });
});

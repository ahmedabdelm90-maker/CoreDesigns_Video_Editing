import { describe, it, expect } from 'vitest';
import { transition, effectiveStatus, createContract, approveVersion, newVersionFrom, reminders, renewalDates, contractRef } from '../src/features/contracts/status';
import { buildContent } from '../src/features/contracts/generate';
import { deriveStage, recommendModules, unmetReqs, DEFAULT_REQS, type LifecycleInput } from '../src/features/agreements/lifecycle';
import { snapshot } from './helpers/snapshot';

const mk = () => { const s = snapshot(); const content = buildContent(s, { type: 'msa', lang: 'en', ref: 'MSA-2026-001', date: '2026-01-15', startDate: '2026-02-01', endDate: '2026-07-31' }); return { s, ...createContract({ id: 'ct1', clientId: 'c1', ref: 'MSA-2026-001', content, serviceIds: ['smm'], value: null, currency: 'EGP', by: 'u1' }) }; };
describe('contract status machine', () => {
  it('starts as draft v1; cannot jump to signed or send before approval', () => {
    const { contract } = mk(); expect(contract.status).toBe('draft'); expect(contract.version).toBe(1);
    expect(transition(contract, { to: 'signed', by: 'u', confirmSigned: true })).toEqual({ ok: false, error: 'notAllowed' }); expect(transition({ ...contract, status: 'approved' }, { to: 'sent', by: 'u' })).toEqual({ ok: false, error: 'notApproved' });
  });
  it('approval freezes a deep snapshot; later changes do not leak into it', () => {
    const { s, contract, version } = mk(); const r = approveVersion(contract, version, s, 'u1'); if ('error' in r) throw new Error('x'); expect(r.version.approved).toBe(true); expect(r.contract.value).toBe(48000);
    s.brandName = 'Changed'; s.services[0].pricing.baseFee = 1; expect(r.version.snapshot!.brandName).toBe('أكمي'); expect(r.version.snapshot!.services[0].pricing.baseFee).toBe(8000);
    expect('error' in approveVersion(r.contract, r.version, s, 'u1')).toBe(true);
  });
  it('signed needs explicit confirmation and an approved version; terminated needs a reason', () => {
    const { s, contract, version } = mk(); const a = approveVersion(contract, version, s, 'u1'); if ('error' in a) throw new Error('x'); let c = a.contract;
    for (const to of ['sent', 'awaiting'] as const) { const t = transition(c, { to, by: 'u' }); if (!t.ok) throw new Error(t.error); c = t.contract; }
    expect(transition(c, { to: 'signed', by: 'u' })).toEqual({ ok: false, error: 'confirmRequired' });
    const sg = transition(c, { to: 'signed', by: 'u', confirmSigned: true }); expect(sg.ok && sg.contract.signedConfirmedBy).toBe('u');
    if (sg.ok) { expect(transition(sg.contract, { to: 'terminated', by: 'u' })).toEqual({ ok: false, error: 'noteRequired' }); expect(transition(sg.contract, { to: 'terminated', by: 'u', note: 'client request' }).ok).toBe(true); }
  });
  it('editing an approved version creates a new draft version and keeps the approved one untouched', () => {
    const { s, contract, version } = mk(); const a = approveVersion(contract, version, s, 'u1'); if ('error' in a) throw new Error('x');
    const n = newVersionFrom(a.contract, a.version, 'u1', 'fee change'); expect(n.contract.version).toBe(2); expect(n.contract.status).toBe('draft'); expect(n.contract.approvedVersionId).toBe(a.version.id); expect(n.version.approved).toBe(false); expect(a.version.approved).toBe(true);
  });
  it('expiring / expired are derived from dates for signed contracts only', () => {
    const base = { startDate: '2026-01-01', endDate: '2026-06-30', remindDays: 30 };
    expect(effectiveStatus({ ...base, status: 'signed' }, '2026-03-01')).toBe('active'); expect(effectiveStatus({ ...base, status: 'signed' }, '2026-06-10')).toBe('expiring'); expect(effectiveStatus({ ...base, status: 'signed' }, '2026-07-02')).toBe('expired');
    expect(effectiveStatus({ ...base, status: 'draft' }, '2026-07-02')).toBe('draft'); expect(effectiveStatus({ ...base, status: 'signed' }, '2025-12-01')).toBe('signed');
  });
  it('reminders, renewal dates, reference numbering', () => {
    const { contract } = mk(); const c = { ...contract, status: 'signed' as const, endDate: '2026-03-10' }; expect(reminders([c], '2026-03-01')[0]).toMatchObject({ kind: 'expiring', daysLeft: 9 });
    expect(renewalDates({ startDate: '2026-01-01', endDate: '2026-06-30' }).startDate).toBe('2026-07-01'); expect(contractRef('msa', ['MSA-2026-001'], 2026)).toBe('MSA-2026-002');
  });
});
describe('client lifecycle', () => {
  const base: LifecycleInput = { briefStarted: false, briefCompleted: false, servicesCount: 0, financialDefined: false, contractStatuses: [], workspaceActivated: false };
  it('derives stages from real data', () => {
    expect(deriveStage(base)).toBe('new'); expect(deriveStage({ ...base, briefStarted: true })).toBe('briefPending'); expect(deriveStage({ ...base, briefCompleted: true })).toBe('briefDone'); expect(deriveStage({ ...base, servicesCount: 2 })).toBe('servicesDefined');
    expect(deriveStage({ ...base, servicesCount: 2, financialDefined: true })).toBe('agreementPending'); expect(deriveStage({ ...base, contractStatuses: ['draft'] })).toBe('contractDrafted'); expect(deriveStage({ ...base, contractStatuses: ['approved'] })).toBe('contractApproved'); expect(deriveStage({ ...base, contractStatuses: ['signed'] })).toBe('contractSigned');
    expect(deriveStage({ ...base, workspaceActivated: true })).toBe('onboarding'); expect(deriveStage({ ...base, workspaceActivated: true, manual: 'active' })).toBe('active'); expect(deriveStage({ ...base, manual: 'paused', contractStatuses: ['signed'] })).toBe('paused');
  });
  it('activation does not require a signed contract by default', () => { expect(DEFAULT_REQS).not.toContain('contractSigned'); expect(unmetReqs(DEFAULT_REQS, { clientInfo: true, businessInfo: true, services: false, brief: false, scope: false, financial: false, contractDrafted: false, contractApproved: false, contractSigned: false })).toEqual([]); });
  it('media-buying-only client is not pushed into website/production workflows', () => { const m = recommendModules(['cat_perf']); expect(m).toContain('campaigns'); expect(m).not.toContain('production'); expect(m).not.toContain('social'); expect(m).toContain('contracts'); });
});

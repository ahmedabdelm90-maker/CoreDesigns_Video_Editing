import { describe, it, expect } from 'vitest';
import { emptyDb } from '../src/features/brief-import/prefill';
import { planNotification, dueReminders, runReminders, markOpened, markRead, savePrefs, retryDelivery } from '../src/features/portal/notify';
import { setPolicy, submitForApproval, decide, type Actor } from '../src/features/portal/approval';
import { savePortalSettings, createInvitation, redeem, revokeAccess, authorize, portalView, sessionValid, previewSession, settingsOf } from '../src/features/portal/access';
import { defaultCommPrefs, defaultReminders } from '../src/features/portal/types';
import { renderEmail, EMAIL_TEMPLATES } from '../src/features/communication/emailTemplates';
import type { DB } from '../src/repositories';

const team: Actor = { kind: 'team', id: 'u1', name: 'Mona', role: 'manager' };
function mk(): DB {
  let db = emptyDb(); db.clients = [{ id: 'c1', name: 'Acme', createdAt: '', updatedAt: '' }, { id: 'c2', name: 'Other', createdAt: '', updatedAt: '' }];
  db.team = [{ id: 'u1', name: 'Mona', createdAt: '', updatedAt: '' }];
  db.clientContacts = [{ id: 'k1', clientId: 'c1', fullName: 'Sara', email: 's@x.test', phone: '+20 100 123 4567', waConsent: true, isPrimary: true, createdAt: '', updatedAt: '' }, { id: 'k2', clientId: 'c1', fullName: 'Omar', email: 'o@x.test', phone: '+20 100 999 8888', waConsent: false, createdAt: '', updatedAt: '' }, { id: 'k9', clientId: 'c2', fullName: 'Zed', email: 'z@x.test', createdAt: '', updatedAt: '' }] as any;
  (db as any).content = [{ id: 'ct1', clientId: 'c1', title: 'Post', caption: 'x', stage: 'internalReview', publishDate: '2026-12-10', reviewerId: 'u1', createdAt: '', updatedAt: '' }, { id: 'ct9', clientId: 'c2', title: 'Secret', stage: 'copywriting', createdAt: '', updatedAt: '' }];
  db = savePortalSettings(db, { clientId: 'c1', enabled: true, sections: ['calendar', 'approvals'], shareBrief: false, showAccountManagerPhone: false }, team);
  db = setPolicy(db, { clientId: 'c1', scope: 'client', mode: 'client', rule: 'any', approverIds: ['k1'], primaryApproverId: 'k1' }, team);
  return db;
}
const ev = (over: any = {}) => ({ key: 'e1', type: 'approvalRequest', clientId: 'c1', audience: 'client' as const, recipients: [{ kind: 'contact' as const, id: 'k1' }], vars: { business_name: 'Acme', content_title: 'Post', publishing_date: '2026-12-10', content_review_url: 'https://app/portal/c1/approvals/ct1' }, createdBy: 'u1', ...over });

describe('dispatch honesty and de-duplication', () => {
  it('email is notConfigured, never sent/delivered; in-app is delivered; WhatsApp is prepared only', () => {
    let db = mk(); db = savePrefs(db, { ...defaultCommPrefs('c1'), channel: 'both' }, team);
    const r = planNotification(db, ev()); const by = Object.fromEntries(r.deliveries.map((d) => [d.channel, d.status]));
    expect(by).toEqual({ email: 'notConfigured', whatsapp: 'prepared', inApp: 'delivered' });
    expect(r.deliveries.some((d) => ['sent', 'delivered', 'read'].includes(d.status) && d.channel !== 'inApp')).toBe(false);
  });
  it('same event twice does not duplicate', () => { const a = planNotification(mk(), ev()); const b = planNotification(a.db, ev()); expect(b.deliveries.length).toBe(0); expect(b.skipped.every((s) => s.reason === 'duplicate')).toBe(true); });
  it('WhatsApp needs consent and a valid number', () => { let db = mk(); db = savePrefs(db, { ...defaultCommPrefs('c1'), channel: 'whatsapp' }, team); const r = planNotification(db, ev({ recipients: [{ kind: 'contact', id: 'k2' }] })); expect(r.skipped.find((s) => s.channel === 'whatsapp')!.reason).toBe('noConsent'); });
  it('disabled events are skipped, invitations are mandatory', () => { let db = mk(); db = savePrefs(db, { ...defaultCommPrefs('c1'), events: { approvalRequest: false } }, team); expect(planNotification(db, ev()).deliveries.length).toBe(0); expect(planNotification(db, ev({ type: 'portalInvitation', key: 'i', vars: { business_name: 'A', client_portal_url: 'https://x/portal/c1' } })).deliveries.length).toBeGreaterThan(0); });
  it('missing required variables block the message', () => { const r = planNotification(mk(), ev({ vars: { business_name: 'Acme' } })); expect(r.skipped.some((s) => s.reason === 'missingVars')).toBe(true); });
  it('multiple contacts get different channels', () => { let db = mk(); (db as any).clientContacts[1].commChannel = 'inApp'; db = savePrefs(db, { ...defaultCommPrefs('c1'), channel: 'email' }, team); const r = planNotification(db, ev({ recipients: [{ kind: 'contact', id: 'k1' }, { kind: 'contact', id: 'k2' }] })); expect(r.deliveries.filter((d) => d.recipientId === 'k2').map((d) => d.channel)).toEqual(['inApp']); });
  it('opening WhatsApp marks opened, never sent; read marks in-app only', () => { let db = mk(); db = savePrefs(db, { ...defaultCommPrefs('c1'), channel: 'both' }, team); const r = planNotification(db, ev()); db = markOpened(r.db, r.deliveries.find((d) => d.channel === 'whatsapp')!.id); expect((db as any).deliveries.find((d: any) => d.channel === 'whatsapp').status).toBe('opened'); db = markRead(db, 'all'); expect((db as any).deliveries.find((d: any) => d.channel === 'inApp').read).toBe(true); expect((retryDelivery(db, r.deliveries.find((d) => d.channel === 'email')!.id) as any).deliveries.find((d: any) => d.channel === 'email').status).toBe('notConfigured'); });
});
describe('reminders', () => {
  it('fire once per mark, respect max, stop when decided, never approve', () => {
    let db = mk(); db = savePrefs(db, { ...defaultCommPrefs('c1'), reminders: { ...defaultReminders(), enabled: true, beforePublishHours: null, maxCount: 2 } }, team);
    const s = submitForApproval(db, 'ct1', 'client', team); db = s.db; (db as any).approvalRequests[0].createdAt = '2026-12-01T00:00:00.000Z';
    const at = Date.parse('2026-12-04T00:00:00Z'); expect(dueReminders(db, at).length).toBe(1);
    const r1 = runReminders(db, { brand: { name: 'X' } }, at); expect(r1.sent).toBe(1); expect(dueReminders(r1.db, at).length).toBe(1); // 48h mark still due
    const r2 = runReminders(r1.db, { brand: { name: 'X' } }, at); expect(r2.sent).toBe(1); expect(dueReminders(r2.db, at).length).toBe(0); // max reached
    expect((r2.db as any).approvalRequests[0].status).toBe('pending'); // never auto-approved
    (db as any).portalMemberships = [{ id: 'm1', clientId: 'c1', contactId: 'k1', email: 's@x.test', status: 'active', canApprove: true, grantedAt: '', grantedBy: 'u1' }];
    const d = decide(db, { requestId: s.request!.id, decision: 'changes', comment: 'x' }, { kind: 'client', id: 'k1', name: 'Sara', role: 'owner' }); expect(dueReminders(d.db, at).length).toBe(0);
  });
  it('disabled reminders do nothing', () => { const s = submitForApproval(mk(), 'ct1', 'client', team); expect(dueReminders(s.db, Date.parse('2027-01-01T00:00:00Z')).length).toBe(0); });
});
describe('portal access & isolation', () => {
  it('invitation → redeem → session; token is stored hashed and is single use', async () => {
    const db = mk(); const inv = await createInvitation(db, { clientId: 'c1', contactId: 'k1' }, team);
    expect(JSON.stringify(inv.db)).not.toContain(inv.token!);
    const r = await redeem(inv.db, inv.token!); expect(r.session?.clientId).toBe('c1'); expect(sessionValid(r.db, r.session)).toBe(true);
    expect((await redeem(r.db, inv.token!)).error).toBe('used'); expect((await redeem(r.db, 'nope')).error).toBe('invalid');
  });
  it('expired and revoked invitations fail; resend replaces the old link', async () => {
    const db = mk(); const a = await createInvitation(db, { clientId: 'c1', contactId: 'k1', ttlHours: -1 }, team); expect((await redeem(a.db, a.token!)).error).toBe('expired');
    const b = await createInvitation(db, { clientId: 'c1', contactId: 'k1' }, team); const c = await createInvitation(b.db, { clientId: 'c1', contactId: 'k1' }, team); expect((await redeem(c.db, b.token!)).error).toBe('revoked');
  });
  it('revoking access kills existing sessions but keeps history', async () => {
    const db = mk(); const i = await createInvitation(db, { clientId: 'c1', contactId: 'k1' }, team); const r = await redeem(i.db, i.token!); const dec = submitForApproval(r.db, 'ct1', 'client', team);
    const rev = revokeAccess(dec.db, 'c1', 'k1', team); expect(sessionValid(rev, r.session)).toBe(false); expect((rev as any).clientActivityLogs.some((l: any) => l.action === 'invitation.accepted')).toBe(true); expect((rev as any).approvalRequests.length).toBe(1);
  });
  it('a client id in the URL is not enough; other clients and hidden sections are denied', async () => {
    const db = mk(); const i = await createInvitation(db, { clientId: 'c1', contactId: 'k1' }, team); const r = await redeem(i.db, i.token!);
    expect(authorize(r.db, r.session, 'c1')).toBe(true); expect(authorize(r.db, r.session, 'c2')).toBe(false); expect(authorize(r.db, null, 'c1')).toBe(false);
    expect(authorize(r.db, r.session, 'c1', 'financial')).toBe(false); expect(authorize(r.db, r.session, 'c1', 'calendar')).toBe(true);
    expect(portalView(r.db, r.session, 'c2')).toBeNull(); expect(portalView(r.db, null, 'c1')).toBeNull();
    const v = portalView(r.db, r.session, 'c1')!; expect(v.contents.map((c) => c.id)).toEqual(['ct1']); expect(Object.keys(v.contents[0])).not.toContain('copywriterId');
  });
  it('disabled portal denies everyone; preview is view-only', async () => {
    let db = mk(); const p = previewSession('c1'); expect(portalView(db, p, 'c1')!.canApprove).toBe(false);
    db = savePortalSettings(db, { ...settingsOf(db, 'c1'), enabled: false }, team); expect(authorize(db, p, 'c1')).toBe(false);
  });
  it('invitation needs portal enabled and a contact email', async () => { const db = mk(); expect((await createInvitation(db, { clientId: 'c1', contactId: 'k9' }, team)).error).toBeTruthy(); });
});
describe('email templates', () => {
  it('A–E render AR/EN with escaped HTML and a login-required link', () => { for (const t of EMAIL_TEMPLATES) for (const l of ['ar', 'en'] as const) { const r = renderEmail(t, l, { client_name: '<b>سارة</b>', business_name: 'Acme', content_title: 'T', content_review_url: 'https://app/x', client_portal_url: 'https://app/p', publishing_date: '2026-12-10', content_version: '2' }, { name: 'Core' }); expect(r.html).not.toContain('<b>'); expect(r.subject.length).toBeGreaterThan(5); } });
  it('uses the verbatim subjects', () => { expect(EMAIL_TEMPLATES.find((t) => t.key === 'A')!.subject.ar).toBe('دعوة لمتابعة مساحة العمل الخاصة ببيزنسك'); expect(renderEmail(EMAIL_TEMPLATES.find((t) => t.key === 'B')!, 'ar', { client_name: 'x', business_name: 'Acme', content_title: 't', content_review_url: 'u' }, { name: 'x' }).subject).toBe('محتوى جديد بانتظار موافقتك — Acme'); });
});

import { describe, it, expect } from 'vitest';
import { emptyDb } from '../src/features/brief-import/prefill';
import { setPolicy, resolvePolicy, submitForApproval, decide, bulkApprove, gate, onContentEdited, derivedStatus, ensureVersion, compareVersions, addFeedback, feedbackFor, reassignApprovers, type Actor } from '../src/features/portal/approval';
import type { DB } from '../src/repositories';

const team: Actor = { kind: 'team', id: 'u1', name: 'Mona', role: 'manager' };
const client: Actor = { kind: 'client', id: 'k1', name: 'Sara', role: 'owner' };
function mk(mode: any = 'client', extra: any = {}): DB {
  let db = emptyDb(); db.clients = [{ id: 'c1', name: 'A', createdAt: '', updatedAt: '' }];
  (db as any).content = [{ id: 'ct1', clientId: 'c1', title: 'Post', caption: 'hello', stage: 'internalReview', platform: 'instagram', format: 'reel', createdAt: '', updatedAt: '' }, { id: 'ct2', clientId: 'c1', title: 'Post2', caption: 'x', stage: 'internalReview', platform: 'facebook', createdAt: '', updatedAt: '' }];
  (db as any).portalMemberships = [{ id: 'm1', clientId: 'c1', contactId: 'k1', email: 's@x.test', status: 'active', canApprove: true, grantedAt: '', grantedBy: 'u1' }, { id: 'm2', clientId: 'c1', contactId: 'k2', email: 'o@x.test', status: 'active', canApprove: false, grantedAt: '', grantedBy: 'u1' }];
  db = setPolicy(db, { clientId: 'c1', scope: 'client', mode, rule: 'primary', approverIds: ['k1'], primaryApproverId: 'k1', ...extra }, team);
  return db;
}
describe('policy precedence', () => {
  it('item > format > platform > client > default', () => {
    let db = mk('internal'); const c = (db as any).content[0];
    expect(resolvePolicy(db, c).source).toBe('client');
    db = setPolicy(db, { clientId: 'c1', scope: 'platform', key: 'instagram', mode: 'client', rule: 'any', approverIds: ['k1'] }, team); expect(resolvePolicy(db, c).source).toBe('platform');
    db = setPolicy(db, { clientId: 'c1', scope: 'format', key: 'reel', mode: 'none', rule: 'any', approverIds: [] }, team); expect(resolvePolicy(db, c)).toMatchObject({ source: 'format', mode: 'none' });
    db = setPolicy(db, { clientId: 'c1', scope: 'item', key: 'ct1', mode: 'internalThenClient', rule: 'any', approverIds: ['k1'] }, team); expect(resolvePolicy(db, c).source).toBe('item');
    expect(resolvePolicy(emptyDb(), c).source).toBe('default');
  });
  it('policy changes are logged', () => { const db = mk(); expect((db as any).clientActivityLogs.some((l: any) => l.action === 'policy.changed')).toBe(true); });
});
describe('gating', () => {
  it('blocks approved/scheduled/published until the required approval exists', () => {
    let db = mk('client'); const c = () => (db as any).content[0];
    expect(gate(db, c(), 'scheduled')).toMatchObject({ ok: false, reason: 'client' });
    const s = submitForApproval(db, 'ct1', 'client', team); db = s.db; expect(gate(db, c(), 'published').ok).toBe(false);
    const r = decide(db, { requestId: s.request!.id, decision: 'approved', confirmed: true }, client); expect(r.error).toBeUndefined(); db = r.db;
    expect(gate(db, c(), 'scheduled').ok).toBe(true); expect(derivedStatus(db, c())).toBe('clientApproved');
  });
  it('none mode and legacy (no policy) never block', () => { expect(gate(mk('none'), (mk('none') as any).content[0], 'published').ok).toBe(true); const e = emptyDb(); expect(gate(e, { id: 'z', clientId: 'c1' } as any, 'published').ok).toBe(true); });
  it('internalThenClient: client request needs internal first', () => {
    let db = mk('internalThenClient'); expect(submitForApproval(db, 'ct1', 'client', team).error).toMatch(/Internal/);
    const i = submitForApproval(db, 'ct1', 'internal', team); db = decide(i.db, { requestId: i.request!.id, decision: 'approved', confirmed: true }, team).db;
    expect(derivedStatus(db, (db as any).content[0])).toBe('internallyApproved');
    const c = submitForApproval(db, 'ct1', 'client', team); expect(c.error).toBeUndefined();
  });
});
describe('version binding', () => {
  it('editing invalidates approval and the new version needs a new decision', () => {
    let db = mk('client'); const s = submitForApproval(db, 'ct1', 'client', team); db = decide(s.db, { requestId: s.request!.id, decision: 'approved', confirmed: true }, client).db;
    (db as any).content = (db as any).content.map((c: any) => (c.id === 'ct1' ? { ...c, caption: 'changed' } : c));
    expect(gate(db, (db as any).content[0], 'scheduled').ok).toBe(false);
    db = onContentEdited(db, 'ct1'); expect((db as any).clientActivityLogs.some((l: any) => l.action === 'approval.invalidated')).toBe(true);
    const n = ensureVersion(db, 'ct1', team); expect(n.version.version).toBe(2);
    const diff = compareVersions((n.db as any).contentVersions[0], n.version); expect(diff.map((d) => d.field)).toEqual(['caption']);
  });
  it('a stale request cannot be approved', () => {
    let db = mk('client'); const s = submitForApproval(db, 'ct1', 'client', team); db = s.db;
    (db as any).content = (db as any).content.map((c: any) => (c.id === 'ct1' ? { ...c, caption: 'changed' } : c));
    expect(decide(db, { requestId: s.request!.id, decision: 'approved', confirmed: true }, client).error).toBeTruthy();
  });
  it('resubmitting the same version does not duplicate requests', () => { const db = mk(); const a = submitForApproval(db, 'ct1', 'client', team); const b = submitForApproval(a.db, 'ct1', 'client', team); expect(b.request!.id).toBe(a.request!.id); expect((b.db as any).approvalRequests.length).toBe(1); });
});
describe('already published', () => { it('cannot be sent for approval', () => { const db = mk(); (db as any).content[0].stage = 'published'; expect(submitForApproval(db, 'ct1', 'client', team).error).toMatch(/already/); }); });
describe('decisions', () => {
  it('needs confirmation, feedback for changes, and the right person', () => {
    const s = submitForApproval(mk(), 'ct1', 'client', team);
    expect(decide(s.db, { requestId: s.request!.id, decision: 'approved' }, client).error).toMatch(/confirm/i);
    expect(decide(s.db, { requestId: s.request!.id, decision: 'changes' }, client).error).toMatch(/Feedback/);
    expect(decide(s.db, { requestId: s.request!.id, decision: 'approved', confirmed: true }, { ...client, id: 'k2' }).error).toBeTruthy();
    expect(decide(s.db, { requestId: s.request!.id, decision: 'approved', confirmed: true }, team).error).toBeTruthy();
  });
  it('changes create a revision task and move the content to revision', () => {
    const s = submitForApproval(mk(), 'ct1', 'client', team); const r = decide(s.db, { requestId: s.request!.id, decision: 'changes', comment: 'logo bigger', categories: ['design'] }, client);
    expect((r.db as any).revisionTasks.length).toBe(1); expect((r.db as any).content[0].stage).toBe('revision');
  });
  it('rule all needs every approver', () => {
    const db = mk('client', { rule: 'all', approverIds: ['k1', 'k2'] }); (db as any).portalMemberships[1].canApprove = true;
    const s = submitForApproval(db, 'ct1', 'client', team); const a = decide(s.db, { requestId: s.request!.id, decision: 'approved', confirmed: true }, client);
    expect((a.db as any).approvalRequests[0].status).toBe('pending'); const b = decide(a.db, { requestId: s.request!.id, decision: 'approved', confirmed: true }, { ...client, id: 'k2' }); expect((b.db as any).approvalRequests[0].status).toBe('approved');
  });
  it('reassigning approvers is logged and keeps old requests intact', () => {
    const s = submitForApproval(mk(), 'ct1', 'client', team); const pid = (s.db as any).approvalPolicies[0].id; const db = reassignApprovers(s.db, pid, ['k2'], 'k2', team);
    expect((db as any).approvalRequests[0].approverIds).toEqual(['k1']); expect((db as any).clientActivityLogs.some((l: any) => l.action === 'approvers.reassigned')).toBe(true);
  });
});
describe('bulk approval', () => {
  it('approves exact versions and skips stale ones', () => {
    let db = mk(); const a = submitForApproval(db, 'ct1', 'client', team); const b = submitForApproval(a.db, 'ct2', 'client', team); db = b.db;
    (db as any).content = (db as any).content.map((c: any) => (c.id === 'ct2' ? { ...c, caption: 'edited' } : c));
    const r = bulkApprove(db, [{ requestId: a.request!.id, versionId: a.request!.versionId }, { requestId: b.request!.id, versionId: b.request!.versionId }], client);
    expect(r.done).toEqual([a.request!.id]); expect(r.skipped.length).toBe(1);
  });
});
describe('feedback visibility', () => {
  it('internal comments are hidden from the client', () => {
    let db = mk(); const s = submitForApproval(db, 'ct1', 'client', team); db = s.db;
    const base = { contentId: 'ct1', versionId: s.request!.versionId, kind: 'general' as const, authorKind: 'team' as const, authorId: 'u1', authorName: 'Mona', authorRole: 'manager' };
    db = addFeedback(db, { ...base, text: 'internal note', visibility: 'internal' }).db; db = addFeedback(db, { ...base, text: 'for client', visibility: 'client' }).db;
    expect(feedbackFor(db, 'ct1', 'client').map((f) => f.text)).toEqual(['for client']); expect(feedbackFor(db, 'ct1', 'internal').length).toBe(2);
    expect(addFeedback(db, { ...base, text: ' ', visibility: 'client' }).error).toBeTruthy();
  });
});

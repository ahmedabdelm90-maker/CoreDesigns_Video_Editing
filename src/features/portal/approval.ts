/** Approval engine: pure functions over the DB. Nothing here talks to a server; the rules are mirrored by RLS/Edge Functions for production. */
import type { DB } from '@/repositories';
import type { Rec } from '@/types';
import { uid, now, tx } from '@/lib/utils';
import type { ApprovalMode, ApprovalPolicy, ApprovalRequest, ApprovalDecision, ApprovalStatus, ContentFeedback, ContentSnapshotFields, ContentVersion, ActivityLogEntry, RequestStage, ApproverRule, Channel } from './types';

export interface Actor { kind: 'team' | 'client' | 'system'; id: string; name: string; role: string }
const SYSTEM: Actor = { kind: 'system', id: 'system', name: 'System', role: 'system' };
export const GATED_STAGES = ['approved', 'scheduled', 'published', 'analysis'];

// ---------- versions ----------
export function snapshotFields(c: Rec): ContentSnapshotFields {
  return { title: c.title ?? '', caption: c.caption ?? '', hook: c.hook ?? '', script: c.script ?? '', cta: c.cta ?? '', hashtags: c.hashtags ?? '', attachments: [...(c.attachments ?? [])].map((a: any) => (typeof a === 'string' ? a : a?.url ?? a?.name ?? '')), visualRefs: [...(c.visualRefs ?? [])].map(String), platform: c.platform ?? '', format: c.format ?? '', publishDate: c.publishDate ?? '', objective: c.objective ?? '', funnel: c.funnel ?? '' };
}
/** cyrb53: small synchronous hash. Used for change detection only, never for secrets. */
export function hashFields(f: ContentSnapshotFields): string {
  const s = JSON.stringify(f); let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
export const versionsOf = (db: DB, contentId: string) => (db.contentVersions as unknown as ContentVersion[]).filter((v) => v.contentId === contentId).sort((a, b) => a.version - b.version);
export const latestVersion = (db: DB, contentId: string) => versionsOf(db, contentId).at(-1);
export const contentOf = (db: DB, id: string) => db.content.find((c) => c.id === id);
const L = (db: DB, k: string) => (db as any)[k] as any[];
const put = (db: DB, k: string, rows: any[]): DB => ({ ...db, [k]: rows } as DB);

export function log(db: DB, clientId: string, actor: Actor, action: string, extra: Partial<ActivityLogEntry> = {}): DB {
  const e: ActivityLogEntry = { id: uid('act'), clientId, at: now(), actorId: actor.id, actorName: actor.name, actorRole: actor.role, action, ...extra };
  return put(db, 'clientActivityLogs', [...L(db, 'clientActivityLogs'), e]);
}

/** Creates a new version only when approval-relevant fields changed since the latest one. */
export function ensureVersion(db: DB, contentId: string, by: Actor, note = ''): { db: DB; version: ContentVersion } {
  const c = contentOf(db, contentId); if (!c) throw new Error('content not found');
  const fields = snapshotFields(c), hash = hashFields(fields), last = latestVersion(db, contentId);
  if (last && last.hash === hash) return { db, version: last };
  const v: ContentVersion = { id: uid('cv'), clientId: c.clientId!, contentId, version: (last?.version ?? 0) + 1, fields, hash, submittedBy: by.id, submittedAt: now(), note };
  return { db: put(db, 'contentVersions', [...L(db, 'contentVersions'), v]), version: v };
}
export interface FieldDiff { field: keyof ContentSnapshotFields; before: unknown; after: unknown }
export function compareVersions(a: ContentVersion, b: ContentVersion): FieldDiff[] {
  return (Object.keys(b.fields) as (keyof ContentSnapshotFields)[]).filter((k) => JSON.stringify(a.fields[k]) !== JSON.stringify(b.fields[k])).map((k) => ({ field: k, before: a.fields[k], after: b.fields[k] }));
}

// ---------- policy ----------
export type PolicySource = 'item' | 'format' | 'platform' | 'client' | 'default';
export function resolvePolicy(db: DB, c: Rec): { policy: ApprovalPolicy | null; source: PolicySource; mode: ApprovalMode } {
  const ps = (L(db, 'approvalPolicies') as ApprovalPolicy[]).filter((p) => p.clientId === c.clientId);
  const order: [PolicySource, (p: ApprovalPolicy) => boolean][] = [['item', (p) => p.scope === 'item' && p.key === c.id], ['format', (p) => p.scope === 'format' && p.key === c.format], ['platform', (p) => p.scope === 'platform' && p.key === c.platform], ['client', (p) => p.scope === 'client']];
  for (const [source, f] of order) { const p = ps.find(f); if (p) return { policy: p, source, mode: p.mode }; }
  return { policy: null, source: 'default', mode: 'internal' };
}
export const requiredStages = (m: ApprovalMode): RequestStage[] => (m === 'none' ? [] : m === 'internal' ? ['internal'] : m === 'client' ? ['client'] : ['internal', 'client']);

export function setPolicy(db: DB, p: Omit<ApprovalPolicy, 'id'> & { id?: string }, by: Actor): DB {
  const rows = L(db, 'approvalPolicies') as ApprovalPolicy[];
  const prev = rows.find((x) => x.clientId === p.clientId && x.scope === p.scope && (x.key ?? '') === (p.key ?? ''));
  const next: ApprovalPolicy = { ...p, id: prev?.id ?? p.id ?? uid('pol'), createdAt: prev?.createdAt ?? now(), updatedAt: now() };
  const out = put(db, 'approvalPolicies', prev ? rows.map((x) => (x.id === prev.id ? next : x)) : [...rows, next]);
  return log(out, p.clientId, by, 'policy.changed', { relatedKind: 'policy', relatedId: next.id, from: prev ? `${prev.mode}/${prev.rule}` : 'default', to: `${next.mode}/${next.rule}`, note: `${next.scope}${next.key ? ':' + next.key : ''}` });
}
export function removePolicy(db: DB, id: string, by: Actor): DB {
  const p = (L(db, 'approvalPolicies') as ApprovalPolicy[]).find((x) => x.id === id); if (!p) return db;
  return log(put(db, 'approvalPolicies', L(db, 'approvalPolicies').filter((x) => x.id !== id)), p.clientId, by, 'policy.removed', { relatedKind: 'policy', relatedId: id, from: `${p.mode}/${p.rule}` });
}
/** Reassign approvers: keeps history because requests keep their own approver list; the change is logged. */
export function reassignApprovers(db: DB, policyId: string, approverIds: string[], primaryApproverId: string | undefined, by: Actor): DB {
  const p = (L(db, 'approvalPolicies') as ApprovalPolicy[]).find((x) => x.id === policyId); if (!p) return db;
  const out = put(db, 'approvalPolicies', L(db, 'approvalPolicies').map((x) => (x.id === policyId ? { ...x, approverIds, primaryApproverId: primaryApproverId ?? approverIds[0], updatedAt: now() } : x)));
  return log(out, p.clientId, by, 'approvers.reassigned', { relatedKind: 'policy', relatedId: policyId, from: p.approverIds.join(','), to: approverIds.join(',') });
}

// ---------- requests ----------
export const requestsOf = (db: DB, contentId: string) => (L(db, 'approvalRequests') as ApprovalRequest[]).filter((r) => r.contentId === contentId);
export const decisionsOf = (db: DB, requestId: string) => (L(db, 'approvalDecisions') as ApprovalDecision[]).filter((d) => d.requestId === requestId);
function ruleMet(rule: ApproverRule, approvers: string[], primary: string | undefined, approvedBy: string[]): boolean {
  if (!approvers.length) return false;
  if (rule === 'all') return approvers.every((a) => approvedBy.includes(a));
  if (rule === 'primary') return approvedBy.includes(primary ?? approvers[0]);
  return approvedBy.length > 0;
}
export interface SubmitOpts { approverIds?: string[]; channels?: Channel[]; dueAt?: string }
export function submitForApproval(db: DB, contentId: string, stage: RequestStage, by: Actor, opts: SubmitOpts = {}): { db: DB; request?: ApprovalRequest; error?: string } {
  const c = contentOf(db, contentId); if (!c) return { db, error: 'content not found' };
  if (['scheduled', 'published', 'analysis'].includes(c.stage)) return { db, error: 'This content is already scheduled or published.' };
  const { policy, mode } = resolvePolicy(db, c); const need = requiredStages(mode);
  if (!need.includes(stage)) return { db, error: 'This approval stage is not required by the policy.' };
  const { db: d1, version } = ensureVersion(db, contentId, by);
  if (stage === 'client' && need.includes('internal') && !isStageApproved(d1, contentId, 'internal', version)) return { db: d1, error: 'Internal approval is required first.' };
  const approverIds = opts.approverIds ?? (stage === 'client' ? policy?.approverIds ?? [] : []);
  if (stage === 'client' && !approverIds.length) return { db: d1, error: 'No client approver is assigned.' };
  // older requests for this stage are superseded; a pending request on the same version is reused (de-dup)
  const rows = L(d1, 'approvalRequests') as ApprovalRequest[];
  const same = rows.find((r) => r.contentId === contentId && r.stage === stage && r.status === 'pending' && r.versionId === version.id);
  if (same) return { db: d1, request: same };
  const closed = rows.map((r) => (r.contentId === contentId && r.stage === stage && r.status === 'pending' ? { ...r, status: 'superseded' as const, closedAt: now() } : r));
  const req: ApprovalRequest = { id: uid('apr'), clientId: c.clientId!, contentId, versionId: version.id, version: version.version, stage, status: 'pending', rule: stage === 'client' ? policy?.rule ?? 'primary' : 'any', approverIds, primaryApproverId: stage === 'client' ? policy?.primaryApproverId ?? approverIds[0] : undefined, channels: opts.channels ?? ['inApp'], createdAt: now(), createdBy: by.id, dueAt: opts.dueAt, remindersSent: 0 };
  let out = put(d1, 'approvalRequests', [...closed, req]);
  out = log(out, c.clientId!, by, stage === 'client' ? 'approval.submitted.client' : 'approval.submitted.internal', { relatedKind: 'content', relatedId: contentId, version: version.version });
  return { db: out, request: req };
}
export function cancelRequests(db: DB, contentId: string, by: Actor, why = 'cancelled'): DB {
  const rows = L(db, 'approvalRequests') as ApprovalRequest[]; if (!rows.some((r) => r.contentId === contentId && r.status === 'pending')) return db;
  const c = contentOf(db, contentId);
  const out = put(db, 'approvalRequests', rows.map((r) => (r.contentId === contentId && r.status === 'pending' ? { ...r, status: 'cancelled' as const, closedAt: now() } : r)));
  return c ? log(out, c.clientId!, by, 'approval.cancelled', { relatedKind: 'content', relatedId: contentId, note: why }) : out;
}

export interface DecideInput { requestId: string; decision: 'approved' | 'changes'; comment?: string; categories?: string[]; confirmed?: boolean; bulk?: boolean }
export function decide(db: DB, input: DecideInput, by: Actor): { db: DB; error?: string; decision?: ApprovalDecision } {
  const req = (L(db, 'approvalRequests') as ApprovalRequest[]).find((r) => r.id === input.requestId);
  if (!req) return { db, error: 'Request not found.' };
  if (req.status !== 'pending') return { db, error: 'This request is no longer open.' };
  const latest = latestVersion(db, req.contentId);
  if (!latest || latest.id !== req.versionId) return { db, error: 'This version was replaced by a newer one. Review the latest version.' };
  const c = contentOf(db, req.contentId); if (!c) return { db, error: 'Content not found.' };
  if (ensureVersion(db, req.contentId, SYSTEM).version.id !== req.versionId) return { db, error: 'Content changed after it was submitted.' };
  if (by.kind === 'client') {
    if (req.stage !== 'client') return { db, error: 'Not authorised.' };
    if (!req.approverIds.includes(by.id)) return { db, error: 'You are not an approver for this item.' };
    const m = (L(db, 'portalMemberships') as any[]).find((x) => x.clientId === req.clientId && x.contactId === by.id && x.status === 'active');
    if (!m || !m.canApprove) return { db, error: 'You do not have approval permission.' };
  } else if (by.kind === 'team') { if (req.stage !== 'internal') return { db, error: 'Only the client can decide at this stage.' }; } else return { db, error: 'The system cannot approve.' };
  if (input.decision === 'approved' && !input.confirmed && !input.bulk) return { db, error: 'Approval needs an explicit confirmation.' };
  if (input.decision === 'changes' && !(input.comment ?? '').trim() && !(input.categories ?? []).length) return { db, error: 'Feedback is required when requesting changes.' };
  const d: ApprovalDecision = { id: uid('dec'), clientId: req.clientId, requestId: req.id, contentId: req.contentId, versionId: req.versionId, version: req.version, stage: req.stage, decision: input.decision, by: by.id, byName: by.name, byRole: by.role, comment: input.comment ?? '', categories: input.categories ?? [], at: now(), bulk: input.bulk };
  let out = put(db, 'approvalDecisions', [...L(db, 'approvalDecisions'), d]);
  const approvedBy = [...decisionsOf(out, req.id), ].filter((x) => x.decision === 'approved').map((x) => x.by);
  let status: ApprovalRequest['status'] = 'pending';
  if (input.decision === 'changes') status = 'changes'; else if (ruleMet(req.rule, req.approverIds.length ? req.approverIds : [by.id], req.primaryApproverId, approvedBy)) status = 'approved';
  out = put(out, 'approvalRequests', L(out, 'approvalRequests').map((r) => (r.id === req.id ? { ...r, status, closedAt: status === 'pending' ? undefined : now() } : r)));
  out = log(out, req.clientId, by, input.decision === 'approved' ? 'approval.approved' : 'approval.changes', { relatedKind: 'content', relatedId: req.contentId, version: req.version, note: input.comment });
  if (input.decision === 'changes') {
    const fb = (L(out, 'contentFeedback') as ContentFeedback[]).filter((f) => f.contentId === req.contentId && f.versionId === req.versionId && !f.resolved).map((f) => f.id);
    out = put(out, 'revisionTasks', [...L(out, 'revisionTasks'), { id: uid('rev'), clientId: req.clientId, contentId: req.contentId, versionId: req.versionId, feedbackIds: fb, decisionId: d.id, assigneeId: c.copywriterId ?? c.designerId ?? c.editorId, status: 'open', title: `Revise: ${tx(c.title, 'en')}`, createdAt: now(), updatedAt: now() }]);
    out = put(out, 'content', L(out, 'content').map((x) => (x.id === c.id ? { ...x, stage: 'revision', updatedAt: now() } : x)));
  } else if (status === 'approved' && req.stage === 'client') {
    out = put(out, 'content', L(out, 'content').map((x) => (x.id === c.id && !GATED_STAGES.includes(x.stage) ? { ...x, stage: 'approved', updatedAt: now() } : x)));
  }
  return { db: out, decision: d };
}

/** Bulk approval: each id is approved at exactly the version that was selected. Stale or ineligible items are reported, never approved. */
export function bulkApprove(db: DB, items: { requestId: string; versionId: string }[], by: Actor, comment = ''): { db: DB; done: string[]; skipped: { requestId: string; reason: string }[] } {
  let cur = db; const done: string[] = []; const skipped: { requestId: string; reason: string }[] = [];
  for (const it of items) {
    const r = (L(cur, 'approvalRequests') as ApprovalRequest[]).find((x) => x.id === it.requestId);
    if (!r || r.versionId !== it.versionId) { skipped.push({ requestId: it.requestId, reason: 'version changed' }); continue; }
    const res = decide(cur, { requestId: it.requestId, decision: 'approved', comment, bulk: true, confirmed: true }, by);
    if (res.error) skipped.push({ requestId: it.requestId, reason: res.error }); else { cur = res.db; done.push(it.requestId); }
  }
  return { db: cur, done, skipped };
}

// ---------- state & gate ----------
export function isStageApproved(db: DB, contentId: string, stage: RequestStage, version?: ContentVersion): boolean {
  const v = version ?? latestVersion(db, contentId); if (!v) return false;
  return requestsOf(db, contentId).some((r) => r.stage === stage && r.versionId === v.id && r.status === 'approved');
}
/** True when the content's current fields still match the version that was approved. */
export function approvalIsCurrent(db: DB, c: Rec, stage: RequestStage): boolean {
  const v = latestVersion(db, c.id); if (!v) return false;
  return v.hash === hashFields(snapshotFields(c)) && isStageApproved(db, c.id, stage, v);
}
export function gate(db: DB, c: Rec, toStage: string): { ok: boolean; reason?: 'internal' | 'client' | 'stale' } {
  if (!GATED_STAGES.includes(toStage)) return { ok: true };
  const { source, mode } = resolvePolicy(db, c);
  if (source === 'default') return { ok: true }; // legacy flow: no policy configured, nothing enforced
  for (const s of requiredStages(mode)) if (!approvalIsCurrent(db, c, s)) return { ok: false, reason: latestVersion(db, c.id) && isStageApproved(db, c.id, s) ? 'stale' : s };
  return { ok: true };
}
/** Called after a content edit: approvals of an older version no longer count; open requests are superseded. */
export function onContentEdited(db: DB, contentId: string, by: Actor = SYSTEM): DB {
  const c = contentOf(db, contentId), v = latestVersion(db, contentId); if (!c || !v) return db;
  if (v.hash === hashFields(snapshotFields(c))) return db;
  const rows = L(db, 'approvalRequests') as ApprovalRequest[];
  const had = rows.some((r) => r.contentId === contentId && (r.status === 'pending' || r.status === 'approved') && r.versionId === v.id);
  if (!had) return db;
  let out = put(db, 'approvalRequests', rows.map((r) => (r.contentId === contentId && r.status === 'pending' ? { ...r, status: 'superseded' as const, closedAt: now() } : r)));
  out = log(out, c.clientId!, by, 'approval.invalidated', { relatedKind: 'content', relatedId: contentId, version: v.version, note: 'Content edited after submission' });
  return out;
}

export function derivedStatus(db: DB, c: Rec): ApprovalStatus {
  const { source, mode } = resolvePolicy(db, c); const stage: string = c.stage ?? 'backlog';
  if (stage === 'published' || stage === 'analysis') return 'published'; if (stage === 'scheduled') return 'scheduled';
  if (c.cancelled || c.status === 'cancelled') return 'cancelled';
  const reqs = requestsOf(db, c.id), v = latestVersion(db, c.id), need = requiredStages(mode);
  const pend = (s: RequestStage) => reqs.find((r) => r.stage === s && r.status === 'pending');
  const lastChanges = [...reqs].reverse().find((r) => r.status === 'changes');
  const clientOk = !need.includes('client') || approvalIsCurrent(db, c, 'client'), internalOk = !need.includes('internal') || approvalIsCurrent(db, c, 'internal');
  if (pend('client')) return reqs.some((r) => r.stage === 'client' && r.version < (v?.version ?? 0) || (r.stage === 'client' && r.status === 'changes')) ? 'resubmitted' : 'awaitingClient';
  if (pend('internal')) return 'internalReview';
  if (stage === 'revision') return lastChanges?.stage === 'internal' ? 'internalChangesRequested' : lastChanges ? (c.revisionStarted ? 'revisionInProgress' : 'clientChangesRequested') : 'revisionInProgress';
  if (source !== 'default' && need.length && clientOk && internalOk) return need.includes('client') ? (c.readyForScheduling ? 'readyForScheduling' : 'clientApproved') : (c.readyForScheduling ? 'readyForScheduling' : 'internallyApproved');
  if (source === 'default' && stage === 'approved') return 'readyForScheduling';
  if (internalOk && need.includes('internal') && need.includes('client') && isStageApproved(db, c.id, 'internal')) return 'internallyApproved';
  if (stage === 'clientApproval') return source !== 'default' && need.includes('client') ? 'internallyApproved' : 'awaitingClient'; // with a policy, 'awaiting client' only exists when a request was actually sent
  if (stage === 'internalReview') return 'internalReview';
  if (['production', 'copywriting'].includes(stage)) return 'inProduction';
  return 'draft';
}
/** "Scheduled" here is a planning record inside the app. It does not mean a platform accepted a post. */
export const isRealPublish = (c: Rec) => !!c.publishedUrl || !!c.platformPostId;

// ---------- feedback ----------
export function addFeedback(db: DB, f: Omit<ContentFeedback, 'id' | 'at' | 'resolved' | 'attachments' | 'clientId' | 'version'> & { attachments?: ContentFeedback['attachments'] }): { db: DB; feedback?: ContentFeedback; error?: string } {
  if (!f.text.trim()) return { db, error: 'Feedback text is required.' };
  const v = versionsOf(db, f.contentId).find((x) => x.id === f.versionId); const c = contentOf(db, f.contentId);
  if (!v || !c) return { db, error: 'Version not found.' };
  const fb: ContentFeedback = { ...f, id: uid('fb'), clientId: c.clientId!, version: v.version, attachments: f.attachments ?? [], resolved: false, at: now() };
  const actor: Actor = { kind: f.authorKind === 'client' ? 'client' : 'team', id: f.authorId, name: f.authorName, role: f.authorRole };
  return { db: log(put(db, 'contentFeedback', [...L(db, 'contentFeedback'), fb]), c.clientId!, actor, 'feedback.added', { relatedKind: 'content', relatedId: f.contentId, version: v.version }), feedback: fb };
}
export const setResolved = (db: DB, id: string, resolved: boolean): DB => put(db, 'contentFeedback', L(db, 'contentFeedback').map((f) => (f.id === id ? { ...f, resolved, updatedAt: now() } : f)));
/** Internal comments never reach the portal. */
export const feedbackFor = (db: DB, contentId: string, audience: 'client' | 'internal') => (L(db, 'contentFeedback') as ContentFeedback[]).filter((f) => f.contentId === contentId && (audience === 'internal' || f.visibility === 'client'));

/** Portal access: invitations, memberships, sessions and the authorised data view.
 *  DEMO LEVEL ONLY: in this build everything runs in the browser, so this is NOT production security.
 *  Production = Supabase Auth (magic link) + RLS (see supabase/migrations). The `PortalAuth` interface is the seam. */
import type { DB } from '@/repositories';
import type { Rec } from '@/types';
import { uid, now } from '@/lib/utils';
import { canSee, pickClientContent, visibleNav, defaultPortalSettings, type PortalSettings, type SectionKey, type PortalNav } from './sections';
import type { ClientInvitation, PortalMembership, PortalSession } from './types';
import { log, type Actor } from './approval';

const L = (db: DB, k: string) => (db as any)[k] as any[];
const put = (db: DB, k: string, rows: any[]): DB => ({ ...db, [k]: rows } as DB);
export const INVITE_TTL_HOURS = 72;

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export function newToken(): string { const a = new Uint8Array(24); crypto.getRandomValues(a); return [...a].map((b) => b.toString(16).padStart(2, '0')).join(''); }
const addHours = (h: number, from = Date.now()) => new Date(from + h * 3600_000).toISOString();

export const settingsOf = (db: DB, clientId: string): PortalSettings => (L(db, 'portalSettings') as PortalSettings[]).find((s) => s.clientId === clientId) ?? defaultPortalSettings(clientId);
export function savePortalSettings(db: DB, s: PortalSettings, by: Actor): DB {
  const rows = L(db, 'portalSettings') as PortalSettings[]; const prev = rows.find((x) => x.clientId === s.clientId);
  const next = { ...s, id: prev?.id ?? s.id ?? uid('ps'), updatedAt: now() };
  const out = put(db, 'portalSettings', prev ? rows.map((x) => (x.clientId === s.clientId ? next : x)) : [...rows, next]);
  const changed = prev ? s.sections.filter((k) => !prev.sections.includes(k)).concat(prev.sections.filter((k) => !s.sections.includes(k))) : s.sections;
  return log(out, s.clientId, by, 'portal.settings.changed', { note: `enabled=${s.enabled}; sections changed: ${changed.join(',') || '-'}` });
}

export interface InviteResult { db: DB; token?: string; invitation?: ClientInvitation; error?: string }
/** The raw token is returned once for the link/email. Only its hash is stored. */
export async function createInvitation(db: DB, o: { clientId: string; contactId: string; kind?: 'invite' | 'login'; ttlHours?: number; via?: ClientInvitation['sentVia'] }, by: Actor): Promise<InviteResult> {
  const contact = db.clientContacts.find((c) => c.id === o.contactId && c.clientId === o.clientId);
  if (!contact) return { db, error: 'Contact not found for this client.' };
  if (!contact.email) return { db, error: 'This contact has no email address.' };
  if (!settingsOf(db, o.clientId).enabled) return { db, error: 'The client portal is not enabled.' };
  const kind = o.kind ?? 'invite';
  if (kind === 'login' && !activeMembership(db, o.clientId, o.contactId)) return { db, error: 'No active access for this contact.' };
  const token = newToken();
  const inv: ClientInvitation = { id: uid('inv'), clientId: o.clientId, contactId: o.contactId, email: contact.email, kind, tokenHash: await sha256(token), status: 'pending', expiresAt: addHours(o.ttlHours ?? INVITE_TTL_HOURS), createdAt: now(), createdBy: by.id, sentVia: o.via ?? ['copy'], resendCount: 0 };
  // a new pending invite replaces older pending ones for the same contact (old links stop working)
  const rows = (L(db, 'clientInvitations') as ClientInvitation[]).map((i) => (i.clientId === o.clientId && i.contactId === o.contactId && i.kind === kind && i.status === 'pending' ? { ...i, status: 'revoked' as const } : i));
  const out = log(put(db, 'clientInvitations', [...rows, inv]), o.clientId, by, kind === 'invite' ? 'invitation.created' : 'login.link.created', { relatedKind: 'contact', relatedId: o.contactId });
  return { db: out, token, invitation: inv };
}
export async function resendInvitation(db: DB, invitationId: string, by: Actor): Promise<InviteResult> {
  const old = (L(db, 'clientInvitations') as ClientInvitation[]).find((i) => i.id === invitationId); if (!old) return { db, error: 'Invitation not found.' };
  const r = await createInvitation(db, { clientId: old.clientId, contactId: old.contactId, kind: old.kind, via: old.sentVia }, by);
  if (!r.invitation) return r;
  return { ...r, db: put(r.db, 'clientInvitations', L(r.db, 'clientInvitations').map((i) => (i.id === r.invitation!.id ? { ...i, resendCount: old.resendCount + 1 } : i))) };
}
export const activeMembership = (db: DB, clientId: string, contactId: string) => (L(db, 'portalMemberships') as PortalMembership[]).find((m) => m.clientId === clientId && m.contactId === contactId && m.status === 'active');
export const membershipsOf = (db: DB, clientId: string) => (L(db, 'portalMemberships') as PortalMembership[]).filter((m) => m.clientId === clientId);
export const invitationsOf = (db: DB, clientId: string) => (L(db, 'clientInvitations') as ClientInvitation[]).filter((i) => i.clientId === clientId);
export const invitationState = (i: ClientInvitation, at = Date.now()): ClientInvitation['status'] => (i.status === 'pending' && new Date(i.expiresAt).getTime() < at ? 'expired' : i.status);

export interface RedeemResult { db: DB; session?: PortalSession; error?: 'invalid' | 'expired' | 'revoked' | 'used' | 'disabled' | 'noAccess' }
export async function redeem(db: DB, token: string, ttlHours = 8): Promise<RedeemResult> {
  const h = await sha256(token); const inv = (L(db, 'clientInvitations') as ClientInvitation[]).find((i) => i.tokenHash === h);
  if (!inv) return { db, error: 'invalid' };
  if (inv.status === 'revoked') return { db, error: 'revoked' }; if (inv.status === 'accepted' && inv.kind === 'invite') return { db, error: 'used' };
  if (invitationState(inv) === 'expired') return { db: put(db, 'clientInvitations', L(db, 'clientInvitations').map((i) => (i.id === inv.id ? { ...i, status: 'expired' } : i))), error: 'expired' };
  if (!settingsOf(db, inv.clientId).enabled) return { db, error: 'disabled' };
  let m = (L(db, 'portalMemberships') as PortalMembership[]).find((x) => x.clientId === inv.clientId && x.contactId === inv.contactId);
  if (m?.status === 'revoked') return { db, error: 'noAccess' };
  let out = db;
  if (!m) {
    if (inv.kind === 'login') return { db, error: 'noAccess' };
    const c = db.clientContacts.find((x) => x.id === inv.contactId);
    m = { id: uid('mem'), clientId: inv.clientId, contactId: inv.contactId, email: inv.email, status: 'active', canApprove: !!c?.isApprover || !!c?.isSignatory || !!c?.isPrimary, grantedAt: now(), grantedBy: inv.createdBy };
    out = put(out, 'portalMemberships', [...L(out, 'portalMemberships'), m]);
  }
  out = put(out, 'portalMemberships', L(out, 'portalMemberships').map((x) => (x.id === m!.id ? { ...x, lastLoginAt: now() } : x)));
  out = put(out, 'clientInvitations', L(out, 'clientInvitations').map((i) => (i.id === inv.id ? { ...i, status: 'accepted', acceptedAt: now() } : i))); // single use
  out = log(out, inv.clientId, { kind: 'client', id: inv.contactId, name: inv.email, role: 'client' }, inv.kind === 'invite' ? 'invitation.accepted' : 'login', { relatedKind: 'contact', relatedId: inv.contactId });
  return { db: out, session: { mode: 'client', clientId: inv.clientId, contactId: inv.contactId, membershipId: m.id, expiresAt: addHours(ttlHours), demo: true } };
}
export function previewSession(clientId: string, ttlHours = 2): PortalSession { return { mode: 'preview', clientId, expiresAt: addHours(ttlHours), demo: true }; }

export function revokeAccess(db: DB, clientId: string, contactId: string, by: Actor): DB {
  let out = put(db, 'portalMemberships', L(db, 'portalMemberships').map((m) => (m.clientId === clientId && m.contactId === contactId && m.status === 'active' ? { ...m, status: 'revoked', revokedAt: now(), revokedBy: by.id } : m)));
  out = put(out, 'clientInvitations', L(out, 'clientInvitations').map((i) => (i.clientId === clientId && i.contactId === contactId && i.status === 'pending' ? { ...i, status: 'revoked' } : i)));
  out = put(out, 'approvalPolicies', L(out, 'approvalPolicies')); // approver lists are kept for history; authorisation re-checks membership on every decision
  return log(out, clientId, by, 'access.revoked', { relatedKind: 'contact', relatedId: contactId });
}
export function setCanApprove(db: DB, membershipId: string, canApprove: boolean, by: Actor): DB {
  const m = (L(db, 'portalMemberships') as PortalMembership[]).find((x) => x.id === membershipId); if (!m) return db;
  return log(put(db, 'portalMemberships', L(db, 'portalMemberships').map((x) => (x.id === membershipId ? { ...x, canApprove } : x))), m.clientId, by, 'access.permission.changed', { relatedKind: 'contact', relatedId: m.contactId, to: canApprove ? 'approve' : 'view' });
}

/** Valid only if: not expired, and (for clients) the membership is still active and belongs to the session's client. */
export function sessionValid(db: DB, s: PortalSession | null | undefined, at = Date.now()): boolean {
  if (!s || new Date(s.expiresAt).getTime() < at) return false;
  if (s.mode === 'preview') return true;
  const m = (L(db, 'portalMemberships') as PortalMembership[]).find((x) => x.id === s.membershipId);
  return !!m && m.status === 'active' && m.clientId === s.clientId && m.contactId === s.contactId;
}
/** A client id from the URL is never enough: it must equal the session's client AND the session must be valid. */
export const authorize = (db: DB, s: PortalSession | null | undefined, clientId: string, section?: SectionKey): boolean =>
  sessionValid(db, s) && s!.clientId === clientId && settingsOf(db, clientId).enabled && (!section || canSee(settingsOf(db, clientId), section));

/** The only data a portal page may read. Everything is scoped by clientId and filtered by section visibility. */
export interface PortalView { clientId: string; nav: PortalNav[]; settings: PortalSettings; contents: Partial<Rec>[]; canApprove: boolean }
export function portalView(db: DB, s: PortalSession | null | undefined, clientId: string): PortalView | null {
  if (!authorize(db, s, clientId)) return null;
  const st = settingsOf(db, clientId); const canCal = canSee(st, 'calendar') || canSee(st, 'approvals');
  const contents = canCal ? db.content.filter((c) => c.clientId === clientId && c.stage !== 'backlog').map((c) => pickClientContent(c, st.shareBrief)) : [];
  const m = s!.mode === 'client' ? (L(db, 'portalMemberships') as PortalMembership[]).find((x) => x.id === s!.membershipId) : undefined;
  return { clientId, nav: visibleNav(st), settings: st, contents, canApprove: s!.mode === 'preview' ? false : !!m?.canApprove };
}

/** Seam for production. The demo implementation above is replaced by Supabase Auth + RLS. */
export interface PortalAuth { sendMagicLink(email: string, clientId: string): Promise<{ ok: boolean; error?: string }>; getSession(): Promise<PortalSession | null>; signOut(): Promise<void> }
export const supabasePortalAuth: PortalAuth = {
  async sendMagicLink() { return { ok: false, error: 'Supabase Auth is not configured in this build.' }; },
  async getSession() { return null; },
  async signOut() { /* nothing to do */ },
};

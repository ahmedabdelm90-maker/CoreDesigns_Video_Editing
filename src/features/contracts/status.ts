import type { Contract, ContractContent, ContractSnapshot, ContractStatus, ContractStatusEvent, ContractVersion } from './types';
import { addDays } from '../agreements/finance';

/** Allowed manual transitions. `signed` additionally needs explicit confirmation. Expiring / Expired are derived from dates, never stored by hand. */
export const TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  draft: ['review', 'approved', 'terminated'], review: ['draft', 'approved', 'terminated'], approved: ['sent', 'draft', 'terminated'], sent: ['awaiting', 'draft', 'terminated'], awaiting: ['signed', 'sent', 'terminated'],
  signed: ['active', 'renewed', 'terminated'], active: ['renewed', 'terminated'], expiring: ['renewed', 'terminated'], expired: ['renewed', 'terminated'], renewed: ['terminated'], terminated: [],
};
const isoToday = () => new Date().toISOString().slice(0, 10);
const nid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Status as shown to people: a signed/active contract becomes Active / Expiring Soon / Expired from its dates. */
export function effectiveStatus(c: Pick<Contract, 'status' | 'startDate' | 'endDate' | 'remindDays'>, today = isoToday()): ContractStatus {
  if (c.status !== 'signed' && c.status !== 'active') return c.status;
  if (c.endDate && c.endDate < today) return 'expired';
  if (c.endDate && addDays(today, c.remindDays) >= c.endDate) return 'expiring';
  if (c.status === 'active' || (c.startDate && c.startDate <= today)) return 'active';
  return 'signed';
}
export interface TransitionInput { to: ContractStatus; by: string; note?: string; confirmSigned?: boolean; versionId?: string; at?: string }
export type TransitionResult = { ok: true; contract: Contract; event: ContractStatusEvent } | { ok: false; error: 'notAllowed' | 'confirmRequired' | 'noteRequired' | 'notApproved' };
export function transition(c: Contract, t: TransitionInput): TransitionResult {
  const from = c.status; if (!TRANSITIONS[from].includes(t.to)) return { ok: false, error: 'notAllowed' };
  if (t.to === 'signed' && !t.confirmSigned) return { ok: false, error: 'confirmRequired' };
  if (t.to === 'terminated' && !t.note?.trim()) return { ok: false, error: 'noteRequired' };
  if (['sent', 'awaiting', 'signed', 'active'].includes(t.to) && !c.approvedVersionId) return { ok: false, error: 'notApproved' };
  const at = t.at ?? new Date().toISOString();
  const contract: Contract = { ...c, status: t.to, updatedAt: at, ...(t.to === 'signed' ? { signedAt: at, signedConfirmedBy: t.by } : {}), ...(t.to === 'terminated' ? { terminatedAt: at, terminationNote: t.note } : {}) };
  return { ok: true, contract, event: { id: nid('cse'), clientId: c.clientId, contractId: c.id, at, by: t.by, from, to: t.to, note: t.note ?? '', versionId: t.versionId ?? c.currentVersionId } };
}

export interface CreateInput { id: string; clientId: string; ref: string; content: ContractContent; serviceIds: string[]; value: number | null; currency: string; by: string; remindDays?: number; at?: string }
/** A new contract starts as Draft with version 1. */
export function createContract(i: CreateInput): { contract: Contract; version: ContractVersion; event: ContractStatusEvent } {
  const at = i.at ?? new Date().toISOString(); const vid = nid('cv');
  const version: ContractVersion = { id: vid, clientId: i.clientId, contractId: i.id, version: 1, content: i.content, approved: false, note: '', createdAt: at, createdBy: i.by };
  const contract: Contract = { id: i.id, clientId: i.clientId, ref: i.ref, name: i.content.name, type: i.content.type, lang: i.content.lang, serviceIds: i.serviceIds, status: 'draft', version: 1, currentVersionId: vid, startDate: i.content.startDate, endDate: i.content.endDate, value: i.value, currency: i.currency, remindDays: i.remindDays ?? 30, createdAt: at, updatedAt: at };
  return { contract, version, event: { id: nid('cse'), clientId: i.clientId, contractId: i.id, at, by: i.by, from: null, to: 'draft', note: '', versionId: vid } };
}
/** Approving freezes the exact content and the data it was built from. An approved version is immutable: edits create a new version. */
export function approveVersion(c: Contract, v: ContractVersion, snapshot: ContractSnapshot, by: string, at = new Date().toISOString()): { contract: Contract; version: ContractVersion; event: ContractStatusEvent } | { error: 'notAllowed' | 'alreadyApproved' } {
  if (v.approved) return { error: 'alreadyApproved' }; if (!TRANSITIONS[c.status].includes('approved') && c.status !== 'approved') return { error: 'notAllowed' };
  const frozen: ContractVersion = JSON.parse(JSON.stringify({ ...v, approved: true, snapshot })) as ContractVersion;
  const contract: Contract = { ...c, status: 'approved', approvedVersionId: v.id, currentVersionId: v.id, updatedAt: at, name: v.content.name, startDate: v.content.startDate, endDate: v.content.endDate, value: snapshot.financial.contractServiceValue };
  return { contract, version: frozen, event: { id: nid('cse'), clientId: c.clientId, contractId: c.id, at, by, from: c.status, to: 'approved', note: '', versionId: v.id } };
}
/** Editing an approved version never mutates it: a new draft version is created and the contract goes back to Draft. */
export function newVersionFrom(c: Contract, v: ContractVersion, by: string, note = '', at = new Date().toISOString()): { contract: Contract; version: ContractVersion; event: ContractStatusEvent } {
  const vid = nid('cv'); const next = c.version + 1;
  const version: ContractVersion = { id: vid, clientId: c.clientId, contractId: c.id, version: next, content: JSON.parse(JSON.stringify(v.content)) as ContractContent, approved: false, note, createdAt: at, createdBy: by };
  const wasLive = ['signed', 'active'].includes(c.status);
  const contract: Contract = { ...c, version: next, currentVersionId: vid, status: wasLive ? c.status : 'draft', updatedAt: at };
  return { contract, version, event: { id: nid('cse'), clientId: c.clientId, contractId: c.id, at, by, from: c.status, to: contract.status, note: note || `v${next}`, versionId: vid } };
}
/** Renewal creates a fresh contract (draft) linked to the old one, copying content with shifted dates; the old one becomes Renewed only when the user confirms. */
export function renewalDates(c: Pick<Contract, 'startDate' | 'endDate'>): { startDate: string; endDate: string } {
  const start = addDays(c.endDate, 1); const a = new Date(`${c.startDate}T00:00:00Z`), b = new Date(`${c.endDate}T00:00:00Z`); const span = Math.max(1, Math.round((+b - +a) / 86400000));
  return { startDate: start, endDate: addDays(start, span) };
}
export interface Reminder { contractId: string; kind: 'expiring' | 'expired'; daysLeft: number }
export function reminders(cs: Contract[], today = isoToday()): Reminder[] {
  const out: Reminder[] = [];
  for (const c of cs) { const e = effectiveStatus(c, today); if ((e === 'expiring' || e === 'expired') && c.endDate) out.push({ contractId: c.id, kind: e, daysLeft: Math.round((+new Date(c.endDate) - +new Date(today)) / 86400000) }); }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}
export const contractRef = (type: string, existing: string[], year = new Date().getFullYear()): string => { const p = { msa: 'MSA', smm: 'SMM', mediaBuying: 'MB', website: 'WEB', creative: 'CRE', consulting: 'CON', custom: 'CSA' }[type] ?? 'CTR'; let n = 1; while (existing.includes(`${p}-${year}-${String(n).padStart(3, '0')}`)) n++; return `${p}-${year}-${String(n).padStart(3, '0')}`; };

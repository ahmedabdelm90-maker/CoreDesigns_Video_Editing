import type { Rec } from '@/types';
import { today } from './utils';

export const DONE_STAGES = ['approved', 'scheduled', 'published', 'analysis'];
export const isOverdue = (r: Rec) => !!r.dueDate && r.dueDate < today() && !DONE_STAGES.includes(r.stage);
export const MEMBER_KEYS = ['copywriterId', 'designerId', 'editorId', 'reviewerId'] as const;
export const involves = (r: Rec, uid: string) => MEMBER_KEYS.some((k) => r[k] === uid);
export const assigneeOf = (r: Rec): string | undefined => {
  const byStage: Record<string, string> = { backlog: 'copywriterId', selected: 'copywriterId', copywriting: 'copywriterId', production: r.designerId ? 'designerId' : 'editorId', internalReview: 'reviewerId', clientApproval: 'reviewerId', revision: r.designerId ? 'designerId' : 'editorId' };
  return r[byStage[r.stage] ?? 'copywriterId'] ?? r.copywriterId;
};

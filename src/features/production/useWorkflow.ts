import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { b, now, uid } from '@/lib/utils';
import type { Rec } from '@/types';
import { gate } from '@/features/portal/approval';
import { toast } from 'sonner';

/** Stage transitions + activity/approval trail. In production these become server-side audited mutations. */
export function useWorkflow() {
  const update = useData((s) => s.update); const uidCur = useUI((s) => s.currentUserId);
  const log = (r: Rec, text: any) => ({ activity: [...(r.activity ?? []), { id: uid('ac'), at: now(), by: uidCur, text }] });
  const blocked = (r: Rec, stage: string) => {
    const g = gate(useData.getState().db, r, stage); if (g.ok) return false;
    const ar = useUI.getState().lang === 'ar';
    toast.error(g.reason === 'stale' ? (ar ? 'المحتوى اتعدّل بعد الموافقة — محتاج موافقة جديدة على النسخة الحالية' : 'Content changed after approval — the current version needs a new approval') : g.reason === 'internal' ? (ar ? 'محتاج موافقة داخلية الأول' : 'Internal approval is required first') : (ar ? 'محتاج موافقة العميل الأول' : 'Client approval is required first'));
    return true;
  };
  return {
    move: (r: Rec, stage: string): boolean => { if (blocked(r, stage)) return false; update('content', r.id, { stage, ...log(r, b(`Moved to ${stage}`, `انتقل إلى ${stage}`)) }); return true; },
    approve: (r: Rec, note?: string) => !blocked(r, 'approved') && update('content', r.id, { stage: 'approved', approvals: [...(r.approvals ?? []), { id: uid('ap'), by: uidCur, status: 'approved', at: now(), note: note ? b(note, note) : b('Approved', 'تمت الموافقة') }], ...log(r, b('Approved', 'تمت الموافقة')) }),
    revise: (r: Rec, note: string) => update('content', r.id, { stage: 'revision', approvals: [...(r.approvals ?? []), { id: uid('ap'), by: uidCur, status: 'revision', at: now(), note: b(note, note) }], comments: [...(r.comments ?? []), { id: uid('cm'), by: uidCur, at: now(), text: b(note, note) }], ...log(r, b('Revision requested', 'طلب تعديل')) }),
    comment: (r: Rec, text: string) => update('content', r.id, { comments: [...(r.comments ?? []), { id: uid('cm'), by: uidCur, at: now(), text: b(text, text) }], ...log(r, b('Commented', 'أضاف تعليق')) }),
    toggleCheck: (r: Rec, id: string) => update('content', r.id, { checklist: (r.checklist ?? []).map((c: any) => (c.id === id ? { ...c, done: !c.done } : c)) }),
    addCheck: (r: Rec, text: string) => update('content', r.id, { checklist: [...(r.checklist ?? []), { id: uid('ck'), text: b(text, text), done: false }] }),
    patch: (r: Rec, p: Partial<Rec>) => update('content', r.id, p),
  };
}

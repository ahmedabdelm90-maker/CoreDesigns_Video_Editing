import { useState } from 'react';
import { Check, MessageSquare, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Textarea, Field } from '@/components/ui/input';
import { Progress } from '@/components/ui/misc';
import { useT, useCan } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { OPTIONS, optTone } from '@/lib/options';
import { fmtDate, tx } from '@/lib/utils';
import { isOverdue } from '@/lib/workflow';
import { useWorkflow } from './useWorkflow';
import { ApprovalPanel, hasPolicy } from '@/features/portal/ui/ApprovalPanel';
import type { Rec } from '@/types';

export function TaskDrawer({ id, onClose, onEditFull }: { id: string; onClose: () => void; onEditFull?: (r: Rec) => void }) {
  const { t, L, lang, opt } = useT(); const { can } = useCan();
  const r = useData((s) => s.db.content.find((x) => x.id === id)); const team = useData((s) => s.db.team); const clients = useData((s) => s.db.clients);
  const wf = useWorkflow(); const db = useData((s) => s.db);
  const [text, setText] = useState(''); const [check, setCheck] = useState(''); const [rev, setRev] = useState('');
  if (!r) return null;
  const who = (uid?: string) => team.find((m) => m.id === uid)?.name ?? uid ?? '—';
  const done = (r.checklist ?? []).filter((c: any) => c.done).length; const total = (r.checklist ?? []).length;
  const member = (key: string, label: string) => (
    <Field label={label}><Select value={r[key] ?? ''} disabled={!can('production', 'edit')} onChange={(e) => wf.patch(r, { [key]: e.target.value })}><option value="">—</option>{team.filter((m) => m.role !== 'client').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>);
  return (
    <Modal side open onOpenChange={(o) => !o && onClose()} title={tx(r.title, lang)} description={`${r.contentId} · ${clients.find((c) => c.id === r.clientId)?.name}`}
      footer={<>{onEditFull && <Button variant="outline" onClick={() => onEditFull(r)}>{t('c.edit')}</Button>}<Button onClick={onClose}>{t('c.close')}</Button></>}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2"><Badge tone={optTone('stage', r.stage)}>{opt('stage', r.stage)}</Badge><Badge tone={optTone('priority', r.priority)}>{opt('priority', r.priority)}</Badge><Badge tone="info">{opt('platform', r.platform)}</Badge>{isOverdue(r) && <Badge tone="danger">{t('c.overdue')}</Badge>}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('pr.moveTo')}><Select value={r.stage} disabled={!can('production', 'edit')} onChange={(e) => { if (wf.move(r, e.target.value)) toast.success(t('c.saved')); }}>{OPTIONS.stage.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select></Field>
          <Field label={t('c.priority')}><Select value={r.priority ?? 'medium'} disabled={!can('production', 'edit')} onChange={(e) => wf.patch(r, { priority: e.target.value })}>{OPTIONS.priority.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select></Field>
          <Field label={t('c.due')}><Input type="date" value={r.dueDate ?? ''} disabled={!can('production', 'edit')} onChange={(e) => wf.patch(r, { dueDate: e.target.value })} /></Field>
          <Field label={L({ en: 'Publishing date', ar: 'موعد النشر' })}><Input type="date" value={r.publishDate ?? ''} disabled={!can('production', 'edit')} onChange={(e) => wf.patch(r, { publishDate: e.target.value })} /></Field>
          {member('copywriterId', L({ en: 'Copywriter', ar: 'الكاتب' }))}{member('designerId', L({ en: 'Designer', ar: 'المصمم' }))}{member('editorId', L({ en: 'Video editor', ar: 'المونتير' }))}{member('reviewerId', L({ en: 'Reviewer', ar: 'المراجع' }))}
        </div>
        <ApprovalPanel r={r} />
        {can('production', 'approve') && !hasPolicy(db, r) && ['internalReview', 'clientApproval', 'revision'].includes(r.stage) && (
          <div className="space-y-2 rounded-card border border-line p-3"><div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => { wf.approve(r); toast.success(t('pr.approve')); }}><Check size={14} />{t('pr.approve')}</Button></div>
            <div className="flex gap-2"><Input value={rev} onChange={(e) => setRev(e.target.value)} placeholder={L({ en: 'What should change?', ar: 'إيه المطلوب تعديله؟' })} aria-label={t('pr.requestRevision')} /><Button size="sm" variant="outline" disabled={!rev.trim()} onClick={() => { wf.revise(r, rev.trim()); setRev(''); toast.success(t('pr.requestRevision')); }}><RotateCcw size={14} />{t('pr.requestRevision')}</Button></div></div>)}
        <section><h3 className="mb-2 flex items-center justify-between text-xs font-semibold uppercase text-muted"><span>{t('c.checklist')}</span><span className="num">{done}/{total}</span></h3><Progress value={total ? (done / total) * 100 : 0} className="mb-2" />
          <ul className="space-y-1">{(r.checklist ?? []).map((c: any) => <li key={c.id}><label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={c.done} onChange={() => wf.toggleCheck(r, c.id)} /><span className={c.done ? 'text-muted line-through' : ''}>{tx(c.text, lang)}</span></label></li>)}</ul>
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (check.trim()) { wf.addCheck(r, check.trim()); setCheck(''); } }}><Input value={check} onChange={(e) => setCheck(e.target.value)} placeholder={t('pr.checklistAdd')} aria-label={t('pr.checklistAdd')} /><Button type="submit" size="sm" variant="outline">{t('c.add')}</Button></form></section>
        <section><h3 className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase text-muted"><MessageSquare size={12} />{t('c.comments')} ({(r.comments ?? []).length})</h3>
          <ul className="space-y-2">{(r.comments ?? []).map((c: any) => <li key={c.id} className="rounded-btn bg-surface2 p-2 text-sm"><div className="text-xs text-muted">{who(c.by)} · {fmtDate(c.at, lang)}</div>{tx(c.text, lang)}</li>)}</ul>
          <div className="mt-2 flex gap-2"><Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('pr.addComment')} aria-label={t('c.comments')} /><Button size="sm" disabled={!text.trim()} onClick={() => { wf.comment(r, text.trim()); setText(''); }}>{t('c.add')}</Button></div></section>
        <section><h3 className="mb-2 text-xs font-semibold uppercase text-muted">{t('pr.approvalHistory')}</h3>
          <ul className="space-y-1 text-sm">{(r.approvals ?? []).map((a: any) => <li key={a.id} className="flex items-center gap-2"><Badge tone={a.status === 'approved' ? 'success' : 'danger'}>{a.status}</Badge>{who(a.by)} · {fmtDate(a.at, lang)} — {tx(a.note, lang)}</li>)}{!(r.approvals ?? []).length && <li className="text-muted">—</li>}</ul></section>
        <section><h3 className="mb-2 text-xs font-semibold uppercase text-muted">{t('pr.activity')}</h3>
          <ul className="space-y-1 text-xs text-muted">{[...(r.activity ?? [])].reverse().map((a: any) => <li key={a.id}>{fmtDate(a.at, lang, { day: 'numeric', month: 'short' })} · {who(a.by)} — {tx(a.text, lang)}</li>)}</ul></section>
      </div>
    </Modal>
  );
}

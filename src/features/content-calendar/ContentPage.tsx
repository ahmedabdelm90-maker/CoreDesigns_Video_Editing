import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, History, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { Modal } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EntityForm } from '@/components/forms/EntityForm';
import { useT, useClientId, useClient, useCollection } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { autoCode } from '@/lib/codes';
import { fmtDate, tx, uid, now } from '@/lib/utils';
import type { Rec } from '@/types';

/** Platform-style live preview used inside the content editor. */
export function ContentPreview({ v }: { v: Record<string, any> }) {
  const { t, opt, lang } = useT(); const client = useClient();
  return (
    <div className="space-y-3 rounded-card border border-line bg-surface2/60 p-3">
      <div className="flex items-center justify-between text-xs text-muted"><span>{t('c.preview')}</span><Badge tone="info">{opt('platform', v.platform) || '—'}</Badge></div>
      <div className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
        <div className="flex items-center gap-2 p-3"><span className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: client?.color }}>{client?.name?.slice(0, 2)}</span><div><p className="text-sm font-semibold">{client?.name}</p><p className="text-[11px] text-muted">{opt('distribution', v.distribution) || opt('distribution', 'organic')} · {fmtDate(v.publishDate, lang)}</p></div></div>
        <div className="whitespace-pre-line px-3 pb-3 text-sm">{v.caption || <span className="text-muted">…</span>}</div>
        <div className="flex aspect-[4/5] items-end bg-gradient-to-br from-primary to-secondary p-4 text-white"><div><p className="text-[11px] uppercase opacity-80">{opt('format', v.format)}</p><p className="text-lg font-bold leading-snug">{v.hook || tx(v.title, lang)}</p></div></div>
        {v.cta && <div className="border-t border-line p-3"><span className="inline-block rounded-btn bg-accent px-3 py-1.5 text-xs font-semibold text-white">{v.cta}</span></div>}
      </div>
      <p className="text-[11px] text-muted">{lang === 'ar' ? 'معاينة تقريبية — مش بتطابق شكل المنصة بالظبط.' : 'Approximate preview — not pixel-exact to the platform.'}</p>
    </div>
  );
}

export default function ContentPage() {
  const { t, lang, L } = useT(); const cid = useClientId()!; const [sp, setSp] = useSearchParams();
  const rows = useCollection('content', cid); const client = useClient(); const all = useData((s) => s.db.content);
  const update = useData((s) => s.update); const team = useData((s) => s.db.team);
  const [hist, setHist] = useState<Rec | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [creating, setCreating] = useState(!!sp.get('new'));
  const who = (id?: string) => team.find((m) => m.id === id)?.name ?? '—';
  const liveHist = hist ? rows.find((r) => r.id === hist.id) ?? hist : null;

  // Version history: every save of an existing item snapshots the previous copy fields.
  const transform = (vals: Record<string, any>, record?: Rec) => {
    if (!record) return vals;
    const changed = ['hook', 'caption', 'script', 'cta'].some((k) => (record[k] ?? '') !== (vals[k] ?? '') && typeof record[k] !== 'object');
    if (!changed) return vals;
    return { ...vals, versions: [...(record.versions ?? []), { id: uid('v'), at: now(), by: 'u_ahmed', note: L({ en: 'Edited in editor', ar: 'تعديل من المحرر' }), snapshot: { hook: tx(record.hook, lang), caption: tx(record.caption, lang), script: tx(record.script, lang), cta: tx(record.cta, lang) } }] };
  };
  return (
    <div className="space-y-3">
      <PageHeader icon={<FileText size={20} />} title={t('nav.content')} sub={L({ en: 'Centralized content database with editor, preview and version history', ar: 'قاعدة محتوى مركزية مع محرر ومعاينة وسجل إصدارات' })} />
      <CollectionView col="content" module="content" scope={`content:${cid}`} clientId={cid} defaults={{ stage: 'backlog', priority: 'medium', distribution: 'organic' }} duplicateOverrides={{ stage: 'backlog', versions: [], comments: [], approvals: [], activity: [] }}
        onOpen={(r) => setEditId(r.id)} editExtra={{ aside: (v) => <ContentPreview v={v} />, transform }}
        extraActions={(r) => [{ label: t('c.versions'), icon: <History size={14} />, onClick: () => setHist(r) }]} />
      {creating && <EntityForm col="content" open clientId={cid} defaults={{ stage: 'backlog', priority: 'medium', distribution: 'organic', ...autoCode('content', all, client) }} aside={(v) => <ContentPreview v={v} />} onOpenChange={(o) => { if (!o) { setCreating(false); setSp({}); } }} onSaved={() => toast.success(t('c.created'))} />}
      {editId && rows.find((r) => r.id === editId) && <EntityForm col="content" open record={rows.find((r) => r.id === editId)} clientId={cid} aside={(v) => <ContentPreview v={v} />} transform={transform} onOpenChange={(o) => !o && setEditId(null)} onSaved={() => toast.success(t('c.saved'))} />}
      {liveHist && (
        <Modal open onOpenChange={(o) => !o && setHist(null)} title={`${t('c.versions')} — ${liveHist.contentId}`} wide>
          <ul className="space-y-3">{[...(liveHist.versions ?? [])].reverse().map((v: any) => (
            <li key={v.id} className="rounded-btn border border-line p-3 text-sm"><div className="mb-1 flex items-center justify-between text-xs text-muted"><span>{fmtDate(v.at, lang, { day: 'numeric', month: 'short', year: 'numeric' })} · {who(v.by)}</span>
              {v.snapshot && <Button size="sm" variant="outline" onClick={() => { update('content', liveHist.id, { hook: v.snapshot.hook, caption: v.snapshot.caption, script: v.snapshot.script, cta: v.snapshot.cta }); toast.success(t('c.saved')); }}><Undo2 size={13} />{L({ en: 'Restore', ar: 'استرجاع' })}</Button>}</div>
              <p className="font-medium">{tx(v.note, lang)}</p>{v.snapshot && <p className="mt-1 whitespace-pre-line text-muted">{v.snapshot.hook}{v.snapshot.caption ? `\n${v.snapshot.caption}` : ''}</p>}</li>))}</ul>
        </Modal>)}
    </div>
  );
}

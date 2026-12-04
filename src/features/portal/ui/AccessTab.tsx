import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Eye, Link2, Mail, RefreshCw, ShieldOff, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/misc';
import { Modal } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/input';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { fmtDate } from '@/lib/utils';
import { WhatsAppButton } from '@/features/communication/WhatsAppButton';
import { renderTemplate } from '@/features/communication/whatsapp';
import { createInvitation, invitationsOf, invitationState, membershipsOf, previewSession, resendInvitation, revokeAccess, savePortalSettings, setCanApprove, settingsOf } from '../access';
import { planNotification, templateFor } from '../notify';
import { setSession, inviteUrl } from '../session';
import { useActor, useApply, useBrand, origin } from '../hooks';
import type { Rec } from '@/types';

export function AccessTab({ clientId }: { clientId: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const nav = useNavigate(); const by = useActor(); const apply = useApply(); const brand = useBrand();
  const db = useData((s) => s.db); const create = useData((s) => s.create); const st = settingsOf(db, clientId); const client = db.clients.find((c) => c.id === clientId);
  const contacts = db.clientContacts.filter((c) => c.clientId === clientId); const mems = membershipsOf(db, clientId); const invs = invitationsOf(db, clientId);
  const [link, setLink] = useState<{ url: string; name: string; contact: Rec } | null>(null); const [add, setAdd] = useState(false); const [nc, setNc] = useState({ fullName: '', email: '', phone: '' });
  const stateOf = (id: string) => { const m = mems.find((x) => x.contactId === id); if (m?.status === 'active') return 'active'; if (m?.status === 'revoked') return 'revoked'; const i = invs.filter((x) => x.contactId === id).at(-1); return i ? invitationState(i) : 'none'; };
  const LBL: Record<string, [string, string, 'neutral' | 'success' | 'warning' | 'danger' | 'info']> = { none: ['No access', 'مفيش وصول', 'neutral'], pending: ['Invited', 'اتدعى', 'info'], active: ['Active', 'نشط', 'success'], revoked: ['Revoked', 'اتلغى', 'danger'], expired: ['Invite expired', 'الدعوة انتهت', 'warning'], accepted: ['Accepted', 'اتقبلت', 'success'] };
  const toggle = (v: boolean) => { apply((d) => savePortalSettings(d, { ...st, enabled: v, sections: st.sections }, by)); toast.success(v ? (ar ? 'مساحة العميل اتفعّلت' : 'Client workspace enabled') : (ar ? 'مساحة العميل اتقفلت — كل الجلسات بطلت تشتغل' : 'Workspace disabled — all sessions stop working')); };
  const invite = async (c: Rec, via: 'copy' | 'email', resendId?: string) => {
    const r = resendId ? await resendInvitation(db, resendId, by) : await createInvitation(db, { clientId, contactId: c.id, via: [via] }, by);
    if (r.error || !r.token) { toast.error(r.error ?? 'error'); return; }
    const url = inviteUrl(origin(), clientId, r.token); let out = r.db;
    if (via === 'email') {
      const p = planNotification(out, { key: `inv:${r.invitation!.id}`, type: 'portalInvitation', clientId, audience: 'client', recipients: [{ kind: 'contact', id: c.id }], vars: { business_name: String(client?.name ?? ''), client_portal_url: url }, channelOverride: ['email'], relatedKind: 'portal', createdBy: by.id }, { brand }); out = p.db;
      toast.message(ar ? 'الدعوة اتجهزت في طابور الإيميل — مزوّد الإيميل مش متوصّل، فمفيش حاجة اتبعتت فعليًا. انسخ الرابط وابعته بنفسك.' : 'Invitation queued — no email provider is connected, so nothing was actually sent. Copy the link and send it yourself.', { duration: 7000 });
    }
    useData.getState().applyDb(out); setLink({ url, name: String(c.fullName), contact: c });
  };
  const waInvite = (c: Rec, url: string) => { const t = templateFor(db, 'portalInvitation', (c.commLanguage as 'ar' | 'en') ?? lang); return t ? renderTemplate(t.body, { client_name: String(c.fullName), business_name: String(client?.name ?? ''), client_portal_url: url }).text : url; };
  const doAdd = () => { if (!nc.fullName.trim() || !nc.email.trim()) return; create('clientContacts', { clientId, fullName: nc.fullName.trim(), email: nc.email.trim(), phone: nc.phone.trim(), roles: ['approver'], isApprover: true } as never); setNc({ fullName: '', email: '', phone: '' }); setAdd(false); };
  const logs = useMemo(() => (db.clientActivityLogs as unknown as { clientId: string }[]).filter((l) => l.clientId === clientId).length, [db.clientActivityLogs, clientId]);
  return (
    <div className="space-y-4" data-testid="portal-access">
      <Card><CardBody className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm font-semibold">{ar ? 'تفعيل مساحة صاحب البيزنس' : 'Enable the business-owner workspace'}</p><p className="text-xs text-muted">{ar ? 'مفيش حاجة بتظهر للعميل إلا الأقسام اللي إنت تحددها، والباقي خاص تلقائيًا.' : 'Nothing is visible to the client except the sections you choose; everything else stays private.'}</p></div>
        <div className="flex items-center gap-2"><Switch checked={st.enabled} onChange={toggle} label={ar ? 'تفعيل' : 'Enabled'} />
          <Button variant="outline" disabled={!st.enabled} onClick={() => { setSession(previewSession(clientId)); nav(`/portal/${clientId}`); }} data-testid="preview-client"><Eye size={14} />{ar ? 'معاينة مساحة العميل' : 'Preview as client'}</Button></div>
      </CardBody></Card>
      <Card><CardHeader title={ar ? 'جهات الاتصال والوصول' : 'Contacts & access'} sub={ar ? 'نفس جهات الاتصال بتاعة العميل — الوصول بدعوة بس.' : 'The same client contacts — access is by invitation only.'} action={<Button size="sm" variant="outline" onClick={() => setAdd(true)}><UserPlus size={14} />{ar ? 'إضافة جهة اتصال' : 'Add contact'}</Button>} />
        <CardBody className="space-y-2">{contacts.length === 0 && <p className="text-sm text-muted">{ar ? 'مفيش جهات اتصال لسه. أضف صاحب البيزنس الأول.' : 'No contacts yet. Add the business owner first.'}</p>}
          {contacts.map((c) => { const s = stateOf(c.id); const m = mems.find((x) => x.contactId === c.id); const last = invs.filter((x) => x.contactId === c.id).at(-1); const [le, la, tone] = LBL[s] ?? LBL.none; return (
            <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-btn border border-line p-3" data-testid="portal-contact">
              <div className="min-w-[180px] flex-1"><p className="text-sm font-medium">{c.fullName}</p><p className="num text-xs text-muted" dir="ltr">{c.email || '—'}</p></div>
              <Badge tone={tone}>{ar ? la : le}</Badge>
              {last && s !== 'active' && <span className="text-xs text-muted">{ar ? 'ينتهي' : 'expires'} {fmtDate(last.expiresAt, lang)}</span>}
              {m?.status === 'active' && <label className="flex items-center gap-1.5 text-xs"><Switch checked={m.canApprove} onChange={(v) => apply((d) => setCanApprove(d, m.id, v, by))} />{ar ? 'يقدر يوافق' : 'Can approve'}</label>}
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" disabled={!st.enabled || !c.email || s === 'revoked'} onClick={() => invite(c, 'copy')}><Link2 size={13} />{ar ? 'نسخ رابط الدعوة' : 'Copy invite link'}</Button>
                <Button size="sm" variant="outline" disabled={!st.enabled || !c.email || s === 'revoked'} onClick={() => invite(c, 'email')}><Mail size={13} />{ar ? 'إرسال دعوة عبر البريد الإلكتروني' : 'Send email invite'}</Button>
                {last?.status === 'pending' && <Button size="sm" variant="ghost" onClick={() => invite(c, 'copy', last.id)}><RefreshCw size={13} />{ar ? 'إعادة إرسال' : 'Resend'}</Button>}
                {(m?.status === 'active' || last?.status === 'pending') && <Button size="sm" variant="ghost" className="text-danger" onClick={() => { apply((d) => revokeAccess(d, clientId, c.id, by)); toast.success(ar ? 'الوصول اتلغى' : 'Access revoked'); }}><ShieldOff size={13} />{ar ? 'إلغاء الوصول' : 'Revoke access'}</Button>}
              </div>
            </div>); })}
          <p className="text-xs text-muted">{ar ? `سجل النشاط: ${logs} حدث.` : `Activity log: ${logs} events.`}</p>
        </CardBody></Card>
      <Modal open={!!link} onOpenChange={(o) => !o && setLink(null)} title={ar ? 'رابط الدعوة' : 'Invitation link'} description={ar ? 'الرابط ده بيظهر مرة واحدة بس، وبيتخزن مشفّر. مدته 72 ساعة ويتستخدم مرة واحدة.' : 'Shown once only and stored hashed. Valid 72 hours, single use.'}
        footer={link ? <><Button variant="outline" onClick={() => { void navigator.clipboard?.writeText(link.url); toast.success(ar ? 'اتنسخ' : 'Copied'); }}><Copy size={14} />{ar ? 'نسخ الرابط' : 'Copy link'}</Button><WhatsAppButton phone={String(link.contact.whatsapp || link.contact.phone || '')} message={waInvite(link.contact, link.url)} clientId={clientId} recipientName={link.name} relatedKind="portal" type="portalInvitation" label={ar ? 'إرسال عبر واتساب' : 'Send via WhatsApp'} size="md" /></> : null}>
        {link && <div className="space-y-2"><p className="text-sm">{link.name}</p><Input readOnly dir="ltr" value={link.url} onFocus={(e) => e.currentTarget.select()} data-testid="invite-url" /><p className="rounded-btn bg-warning/10 p-2 text-xs">{ar ? 'ده عرض تجريبي: الجلسة محفوظة في المتصفح ومش أمان إنتاجي. الإنتاج هيستخدم Supabase Auth.' : 'Demo only: the session is stored in the browser and is not production security. Production uses Supabase Auth.'}</p></div>}
      </Modal>
      <Modal open={add} onOpenChange={setAdd} title={ar ? 'إضافة جهة اتصال' : 'Add contact'} footer={<Button onClick={doAdd} disabled={!nc.fullName.trim() || !nc.email.trim()}>{ar ? 'حفظ' : 'Save'}</Button>}>
        <div className="space-y-3"><Field label={ar ? 'الاسم' : 'Name'} required><Input value={nc.fullName} onChange={(e) => setNc({ ...nc, fullName: e.target.value })} /></Field><Field label={ar ? 'البريد الإلكتروني' : 'Email'} required><Input dir="ltr" value={nc.email} onChange={(e) => setNc({ ...nc, email: e.target.value })} /></Field><Field label={ar ? 'الموبايل / واتساب (مع كود الدولة)' : 'Phone / WhatsApp (with country code)'}><Input dir="ltr" value={nc.phone} onChange={(e) => setNc({ ...nc, phone: e.target.value })} placeholder="+20…" /></Field></div>
      </Modal>
    </div>
  );
}

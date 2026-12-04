import { useMemo, useState } from 'react';
import { Archive, Copy, Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Segmented } from '@/components/ui/tabs';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { uid } from '@/lib/utils';
import { WA_EVENTS, WA_VARIABLES, renderTemplate, eventRequired, validateTemplate, type WaEventKey, type WaTemplate } from '@/features/communication/whatsapp';
import { EMAIL_TEMPLATES, renderEmail } from '@/features/communication/emailTemplates';
import { allTemplates } from '@/features/portal/notify';
import { useBrand } from '@/features/portal/hooks';

const SAMPLE: Record<string, string> = { client_name: 'سارة', business_name: 'Acme', account_manager: 'منى', content_title: 'ريل الافتتاح', content_version: '2', publishing_date: '2026-12-17', approval_deadline: '2026-12-15', client_portal_url: 'https://app.example/portal/…', content_review_url: 'https://app.example/portal/…/approvals/…', report_url: 'https://app.example/portal/…/reports', contract_url: 'https://app.example/portal/…/documents', payment_due_date: '2026-12-20', contract_expiration_date: '2027-03-01', requested_changes: 'تعديل الكابشن', approved_by: 'سارة', approval_date: '2026-12-04' };

export function CommunicationTemplates() {
  const { lang } = useT(); const ar = lang === 'ar'; const [view, setView] = useState('wa');
  return (<div className="space-y-4" data-testid="comm-templates"><Segmented value={view} onChange={setView} items={[{ value: 'wa', label: ar ? 'قوالب واتساب' : 'WhatsApp templates' }, { value: 'email', label: ar ? 'قوالب الإيميل (A–E)' : 'Email templates (A–E)' }]} />{view === 'wa' ? <WaManager /> : <EmailPreviews />}</div>);
}

function EmailPreviews() {
  const { lang } = useT(); const ar = lang === 'ar'; const brand = useBrand(); const [l, setL] = useState<'ar' | 'en'>(lang); const [k, setK] = useState('A');
  const def = EMAIL_TEMPLATES.find((t) => t.key === k)!; const r = useMemo(() => renderEmail(def, l, { ...SAMPLE, content_review_url: SAMPLE.content_review_url }, brand), [def, l, brand]);
  return (<Card data-testid="email-previews"><CardHeader title={ar ? 'معاينة قوالب الإيميل' : 'Email template previews'} sub={ar ? 'المعاينة بقيم تجريبية. الإيميل مش بيتبعت فعليًا من النسخة دي. الروابط بتطلب تسجيل دخول ومفيش أسرار جواها.' : 'Preview with sample values. Nothing is sent from this build. Links require sign-in and contain no secrets.'} action={<div className="flex gap-2"><Select className="w-56" value={k} onChange={(e) => setK(e.target.value)} aria-label="template">{EMAIL_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{ar ? t.name.ar : t.name.en}</option>)}</Select><Segmented value={l} onChange={(v) => setL(v as 'ar' | 'en')} items={[{ value: 'ar', label: 'AR' }, { value: 'en', label: 'EN' }]} /></div>} />
    <CardBody className="space-y-2"><p className="text-sm"><b>{ar ? 'الموضوع' : 'Subject'}:</b> {r.subject}</p><iframe title="email preview" srcDoc={r.html} sandbox="" className="h-[420px] w-full rounded-btn border border-line bg-white" /></CardBody></Card>);
}

function WaManager() {
  const { lang } = useT(); const ar = lang === 'ar'; const db = useData((s) => s.db); const upd = useData((s) => s.update); const create = useData((s) => s.create);
  const list = allTemplates(db) as (WaTemplate & { id: string })[]; const [edit, setEdit] = useState<WaTemplate | null>(null); const [prev, setPrev] = useState<WaTemplate | null>(null); const [archived, setArchived] = useState(false);
  const save = (t: WaTemplate) => { const errs = validateTemplate(t); if (!t.name.trim() || !t.body.trim()) { toast.error(ar ? 'الاسم والنص مطلوبين' : 'Name and body are required'); return; } if (errs.length) { toast.error((ar ? 'مشكلة: ' : 'Problem: ') + errs.join(', ')); return; }
    const exists = (db.waTemplates as unknown as { id: string }[]).some((x) => x.id === t.id); if (exists) upd('waTemplates', t.id, t as never); else create('waTemplates', { ...t, builtin: false } as never); setEdit(null); toast.success(ar ? 'اتحفظ' : 'Saved'); };
  const dup = (t: WaTemplate) => setEdit({ ...t, id: uid('wat'), name: `${t.name} (${ar ? 'نسخة' : 'copy'})`, builtin: false });
  const arch = (t: WaTemplate) => { const exists = (db.waTemplates as unknown as { id: string }[]).some((x) => x.id === t.id); if (exists) upd('waTemplates', t.id, { archived: !t.archived } as never); else create('waTemplates', { ...t, archived: true } as never); };
  const rows = list.filter((t) => !!t.archived === archived);
  return (<Card data-testid="wa-manager"><CardHeader title={ar ? 'قوالب رسائل واتساب' : 'WhatsApp message templates'} sub={ar ? 'بتتستخدم مع Click-to-Chat. للإرسال الأوتوماتيك لازم القالب يتعتمد من Meta.' : 'Used with Click-to-Chat. Automated sending needs Meta-approved templates.'} action={<div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setArchived(!archived)}>{archived ? (ar ? 'النشطة' : 'Active') : (ar ? 'المؤرشفة' : 'Archived')}</Button><Button size="sm" onClick={() => setEdit({ id: uid('wat'), name: '', lang: 'ar', event: 'approvalRequest', body: '' })}><Plus size={14} />{ar ? 'قالب جديد' : 'New template'}</Button></div>} />
    <CardBody className="space-y-1.5">{rows.map((t) => (<div key={t.id} className="flex flex-wrap items-center gap-2 rounded-btn border border-line p-2 text-sm" data-testid="wa-tpl"><b className="min-w-0 flex-1 truncate">{t.name}</b><Badge>{t.lang.toUpperCase()}</Badge><Badge tone="info">{(() => { const e = WA_EVENTS.find((x) => x.key === t.event); return e ? (ar ? e.ar : e.en) : t.event; })()}</Badge>{t.builtin && <Badge tone="brand">{ar ? 'افتراضي' : 'Default'}</Badge>}
      <Button size="sm" variant="ghost" onClick={() => setPrev(t)}>{ar ? 'معاينة' : 'Preview'}</Button><Button size="sm" variant="ghost" aria-label="edit" onClick={() => setEdit(t)}><Pencil size={13} /></Button><Button size="sm" variant="ghost" aria-label="duplicate" onClick={() => dup(t)}><Copy size={13} /></Button><Button size="sm" variant="ghost" aria-label="archive" onClick={() => arch(t)}><Archive size={13} /></Button></div>))}{rows.length === 0 && <p className="text-sm text-muted">—</p>}</CardBody>
    <Modal open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title={ar ? 'قالب واتساب' : 'WhatsApp template'} wide footer={<Button onClick={() => edit && save(edit)} data-testid="wa-save">{ar ? 'حفظ' : 'Save'}</Button>}>
      {edit && <div className="space-y-3"><div className="grid gap-3 sm:grid-cols-3"><Field label={ar ? 'الاسم' : 'Name'} className="sm:col-span-1"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field><Field label={ar ? 'اللغة' : 'Language'}><Select value={edit.lang} onChange={(e) => setEdit({ ...edit, lang: e.target.value as 'ar' | 'en' })}><option value="ar">العربية</option><option value="en">English</option></Select></Field><Field label={ar ? 'الحدث' : 'Event'}><Select value={edit.event} onChange={(e) => setEdit({ ...edit, event: e.target.value as WaEventKey })}>{WA_EVENTS.map((x) => <option key={x.key} value={x.key}>{ar ? x.ar : x.en}</option>)}</Select></Field></div>
        <Field label={ar ? 'نص الرسالة' : 'Message body'} hint={`${ar ? 'متغيرات متاحة' : 'Variables'}: ${WA_VARIABLES.map((v) => `{{${v}}}`).join(' ')}`}><Textarea rows={7} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} data-testid="wa-body" /></Field>
        <p className="text-xs text-muted">{ar ? 'مطلوب للحدث:' : 'Required for event:'} {eventRequired(edit.event).join(', ')}</p>{validateTemplate(edit).length > 0 && <p className="text-xs text-danger">{validateTemplate(edit).join(', ')}</p>}</div>}</Modal>
    <Modal open={!!prev} onOpenChange={(o) => !o && setPrev(null)} title={ar ? 'معاينة (قيم تجريبية)' : 'Preview (sample values)'}>{prev && <pre className="whitespace-pre-wrap rounded-btn bg-[#DCF8C6]/40 p-3 text-sm" dir={prev.lang === 'ar' ? 'rtl' : 'ltr'}>{renderTemplate(prev.body, SAMPLE).text}</pre>}</Modal></Card>);
}

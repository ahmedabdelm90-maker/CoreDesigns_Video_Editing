import { Plus, Trash2, Star, PenLine } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Textarea, Field } from '@/components/ui/input';
import { cn, uid } from '@/lib/utils';
import { CONTACT_ROLES, type ContactRole } from '../agreements/types';
import { emptyContact, normalizeContacts, setPrimary, setSignatory, type ContactDraft } from './model';
import type { StepProps } from './stepProps';

export const COUNTRY_CODES = ['+20', '+966', '+971', '+965', '+974', '+973', '+968', '+962', '+961', '+212', '+216', '+213', '+249', '+964', '+44', '+1'];
const split = (p: string): [string, string] => { const m = p.match(/^(\+\d{1,3})\s*(.*)$/); return m && COUNTRY_CODES.includes(m[1]) ? [m[1], m[2]] : ['+20', p.replace(/^\+\d*\s*/, '')]; };
const join = (code: string, n: string) => (n.trim() ? `${code} ${n.trim()}` : '');
function Phone({ id, value, onChange, label }: { id: string; value: string; onChange: (v: string) => void; label: string }) {
  const [code, num] = split(value);
  return <div className="flex gap-1.5"><Select aria-label={`${label} — country code`} value={code} onChange={(e) => onChange(join(e.target.value, num))} className="w-24 shrink-0" dir="ltr">{COUNTRY_CODES.map((c) => <option key={c}>{c}</option>)}</Select><Input id={id} dir="ltr" inputMode="tel" value={num} onChange={(e) => onChange(join(code, e.target.value.replace(/[^\d\s-]/g, '')))} placeholder="100 000 0000" /></div>;
}
export const CHANNELS: { value: string; en: string; ar: string }[] = [{ value: 'whatsapp', en: 'WhatsApp', ar: 'واتساب' }, { value: 'phone', en: 'Phone call', ar: 'مكالمة' }, { value: 'email', en: 'Email', ar: 'بريد إلكتروني' }, { value: 'meeting', en: 'In-person / meeting', ar: 'اجتماع' }];

export default function StepClient({ data, setData, lang }: StepProps) {
  const ar = lang === 'ar'; const cs = data.contacts;
  const upd = (id: string, p: Partial<ContactDraft>) => setData((d) => ({ ...d, contacts: d.contacts.map((c) => (c.id === id ? { ...c, ...p } : c)) }));
  const add = () => setData((d) => ({ ...d, contacts: normalizeContacts([...d.contacts, emptyContact(uid('k'), d.contacts.length === 0)]) }));
  const del = (id: string) => setData((d) => ({ ...d, contacts: normalizeContacts(d.contacts.filter((c) => c.id !== id)) }));
  const toggleRole = (c: ContactDraft, r: ContactRole) => upd(c.id, { roles: c.roles.includes(r) ? c.roles.filter((x) => x !== r) : [...c.roles, r] });
  return (
    <div className="space-y-4" data-testid="step-client">
      {cs.length === 0 && <Card><CardBody className="flex flex-col items-center gap-3 py-8 text-center"><PenLine size={22} className="text-brand" /><p className="text-sm text-muted">{ar ? 'ضيف أول جهة اتصال في الشركة. تقدر تضيف أكتر من شخص وتحدد دور كل واحد.' : 'Add the first contact person. You can add several people and give each a role.'}</p><Button onClick={add} data-testid="add-contact"><Plus size={14} />{ar ? 'إضافة جهة اتصال' : 'Add contact'}</Button></CardBody></Card>}
      {cs.map((c, i) => (
        <Card key={c.id} data-testid={`contact-${i}`}>
          <CardHeader title={<span className="flex items-center gap-2">{c.fullName || (ar ? `جهة اتصال ${i + 1}` : `Contact ${i + 1}`)}{c.isPrimary && <Badge tone="brand">{ar ? 'الأساسي' : 'Primary'}</Badge>}{c.isSignatory && <Badge tone="info">{ar ? 'المفوّض بالتوقيع' : 'Signatory'}</Badge>}</span>} action={<Button variant="ghost" size="icon" aria-label={ar ? 'حذف' : 'Remove'} onClick={() => del(c.id)}><Trash2 size={15} /></Button>} />
          <CardBody className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={ar ? 'الاسم الكامل' : 'Full name'} required htmlFor={`k-n-${c.id}`}><Input id={`k-n-${c.id}`} dir="auto" value={c.fullName} onChange={(e) => upd(c.id, { fullName: e.target.value })} /></Field>
              <Field label={ar ? 'المسمى الوظيفي' : 'Job title'} htmlFor={`k-j-${c.id}`}><Input id={`k-j-${c.id}`} dir="auto" value={c.jobTitle} onChange={(e) => upd(c.id, { jobTitle: e.target.value })} /></Field>
              <Field label={ar ? 'رقم الموبايل (مع كود الدولة)' : 'Phone (with country code)'} htmlFor={`k-p-${c.id}`}><Phone id={`k-p-${c.id}`} label={ar ? 'الموبايل' : 'Phone'} value={c.phone} onChange={(v) => upd(c.id, { phone: v })} /></Field>
              <Field label={ar ? 'واتساب' : 'WhatsApp'} htmlFor={`k-w-${c.id}`} hint={<button type="button" className="text-brand underline" onClick={() => upd(c.id, { whatsapp: c.phone })}>{ar ? 'نفس رقم الموبايل' : 'Same as phone'}</button>}><Phone id={`k-w-${c.id}`} label="WhatsApp" value={c.whatsapp} onChange={(v) => upd(c.id, { whatsapp: v })} /></Field>
              <Field label={ar ? 'البريد الإلكتروني' : 'Email'} htmlFor={`k-e-${c.id}`} error={c.email && !/^\S+@\S+\.\S+$/.test(c.email) ? (ar ? 'بريد غير صحيح' : 'Invalid email') : undefined}><Input id={`k-e-${c.id}`} type="email" dir="ltr" value={c.email} onChange={(e) => upd(c.id, { email: e.target.value })} /></Field>
              <Field label={ar ? 'العلاقة بالبيزنس' : 'Relationship to the business'} htmlFor={`k-r-${c.id}`}><Input id={`k-r-${c.id}`} dir="auto" value={c.relationship} onChange={(e) => upd(c.id, { relationship: e.target.value })} placeholder={ar ? 'مثال: مالك، شريك، مدير' : 'e.g. owner, partner, manager'} /></Field>
              <Field label={ar ? 'وسيلة التواصل المفضلة' : 'Preferred channel'} htmlFor={`k-c-${c.id}`}><Select id={`k-c-${c.id}`} value={c.channel} onChange={(e) => upd(c.id, { channel: e.target.value as ContactDraft['channel'] })}><option value="">—</option>{CHANNELS.map((x) => <option key={x.value} value={x.value}>{ar ? x.ar : x.en}</option>)}</Select></Field>
            </div>
            <Field label={ar ? 'أدوار جهة الاتصال' : 'Roles'}><div className="flex flex-wrap gap-1.5">{CONTACT_ROLES.filter((r) => r.value !== 'signatory').map((r) => { const on = c.roles.includes(r.value); return <button key={r.value} type="button" aria-pressed={on} onClick={() => toggleRole(c, r.value)} className={cn('rounded-btn border px-2.5 py-1 text-[13px]', on ? 'border-brand bg-primary-soft/50 text-brand' : 'border-line text-muted hover:text-ink')}>{ar ? r.ar : r.en}</button>; })}</div></Field>
            <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-btn bg-surface2 p-2.5 text-sm">
              <label className="flex cursor-pointer items-center gap-2"><input type="radio" name="primary" checked={c.isPrimary} onChange={() => setData((d) => ({ ...d, contacts: setPrimary(d.contacts, c.id) }))} data-testid={`primary-${i}`} /><Star size={13} className="text-warning" />{ar ? 'جهة الاتصال الأساسية' : 'Primary contact'}</label>
              <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={c.isSignatory} onChange={(e) => setData((d) => ({ ...d, contacts: setSignatory(d.contacts, e.target.checked ? c.id : null) }))} data-testid={`signatory-${i}`} />{ar ? 'المفوّض بالتوقيع على العقد' : 'Authorized contract signatory'}</label>
              <span className="text-xs text-muted">{ar ? 'الأساسي والمفوّض بالتوقيع بيتحددوا بشكل مستقل.' : 'Primary contact and signatory are chosen independently.'}</span>
            </div>
            <div className="grid gap-3 rounded-btn border border-line p-2.5 sm:grid-cols-3" data-testid={`comm-${i}`}>
              <label className="flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" checked={!!(c as any).waConsent} onChange={(e) => upd(c.id, { waConsent: e.target.checked, waConsentAt: e.target.checked ? new Date().toISOString() : undefined } as Partial<ContactDraft>)} />{ar ? 'وافق على استلام رسائل واتساب' : 'Consented to WhatsApp messages'}</label>
              <label className="flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" checked={!!(c as any).isApprover} onChange={(e) => upd(c.id, { isApprover: e.target.checked } as Partial<ContactDraft>)} />{ar ? 'معتمد للمحتوى' : 'Authorised content approver'}</label>
              <Select aria-label={ar ? 'لغة التواصل' : 'Language'} value={(c as any).commLanguage ?? ''} onChange={(e) => upd(c.id, { commLanguage: e.target.value || undefined } as Partial<ContactDraft>)}><option value="">{ar ? 'لغة التواصل: زي العميل' : 'Language: client default'}</option><option value="ar">العربية</option><option value="en">English</option></Select>
            </div>
            <Field label={ar ? 'ملاحظات' : 'Notes'}><Textarea rows={2} dir="auto" value={c.notes} onChange={(e) => upd(c.id, { notes: e.target.value })} /></Field>
          </CardBody>
        </Card>))}
      {cs.length > 0 && <Card data-testid="comm-settings"><CardHeader title={ar ? 'إعدادات التواصل والإشعارات' : 'Communication & notification settings'} sub={ar ? 'القناة المفضلة للعميل (تقدر تغيّرها بعدين من مساحة العميل).' : 'The client’s preferred channel (changeable later in the Client Portal).'} /><CardBody className="grid gap-3 sm:grid-cols-2"><Field label={ar ? 'القناة المفضلة' : 'Preferred channel'}><Select value={data.comm?.channel ?? 'email'} onChange={(e) => setData((d) => ({ ...d, comm: { language: d.comm?.language ?? 'ar', channel: e.target.value as 'email' } }))} data-testid="comm-channel"><option value="email">{ar ? 'البريد الإلكتروني' : 'Email'}</option><option value="whatsapp">{ar ? 'واتساب' : 'WhatsApp'}</option><option value="both">{ar ? 'البريد الإلكتروني والواتساب' : 'Email and WhatsApp'}</option><option value="inApp">{ar ? 'إشعارات داخل السيستم فقط' : 'In-app notifications only'}</option></Select></Field><Field label={ar ? 'لغة التواصل' : 'Language'}><Select value={data.comm?.language ?? 'ar'} onChange={(e) => setData((d) => ({ ...d, comm: { channel: d.comm?.channel ?? 'email', language: e.target.value as 'ar' } }))}><option value="ar">العربية</option><option value="en">English</option></Select></Field></CardBody></Card>}
      {cs.length > 0 && <Button variant="outline" onClick={add} data-testid="add-contact"><Plus size={14} />{ar ? 'إضافة جهة اتصال أخرى' : 'Add another contact'}</Button>}
    </div>
  );
}

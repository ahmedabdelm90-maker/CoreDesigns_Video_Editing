import { useRef } from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea, Field } from '@/components/ui/input';
import { useData } from '@/stores/dataStore';
import { OPTIONS } from '@/lib/options';
import type { StepProps } from './stepProps';
import type { BusinessDraft } from './model';

/** Downscales a logo to a small PNG data URL so it is cheap to keep in localStorage and embed in documents. */
export function fileToLogo(f: File, max = 320): Promise<string> {
  return new Promise((res, rej) => { const img = new Image(); const url = URL.createObjectURL(f); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/png')); }; img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); }; img.src = url; });
}
export default function StepBusiness({ data, setData, lang }: StepProps) {
  const ar = lang === 'ar'; const b = data.business; const team = useData((s) => s.db.team); const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<BusinessDraft>) => setData((d) => ({ ...d, business: { ...d.business, ...p } }));
  const T = (k: keyof BusinessDraft, label: string, o: { dir?: 'ltr' | 'rtl' | 'auto'; ph?: string; req?: boolean } = {}) => <Field label={label} required={o.req} htmlFor={`b-${k}`}><Input id={`b-${k}`} dir={o.dir ?? 'auto'} placeholder={o.ph} value={(b[k] as string) ?? ''} onChange={(e) => set({ [k]: e.target.value } as Partial<BusinessDraft>)} /></Field>;
  return (
    <div className="space-y-4" data-testid="step-business">
      <Card><CardHeader title={ar ? 'الهوية (الاسم الظاهر للجمهور)' : 'Brand identity (public-facing)'} sub={ar ? 'الاسم التجاري منفصل عن بيانات الشركة القانونية.' : 'The brand is kept separate from the legal company details.'} /><CardBody className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">{T('brandName', ar ? 'اسم البراند' : 'Brand name', { req: true })}
          <Field label={ar ? 'المجال / الصناعة' : 'Industry'} required htmlFor="b-industry"><Input id="b-industry" dir="auto" value={b.industry} onChange={(e) => set({ industry: e.target.value })} /></Field>
          <Field label={ar ? 'نموذج العمل' : 'Business model'} htmlFor="b-model"><Input id="b-model" dir="auto" value={b.model} onChange={(e) => set({ model: e.target.value })} placeholder={ar ? 'مثال: متجر إلكتروني، B2B، خدمات' : 'e.g. e-commerce, B2B, services'} /></Field>
          {T('website', ar ? 'الموقع الإلكتروني' : 'Website', { dir: 'ltr', ph: 'https://' })}</div>
        <Field label={ar ? 'وصف البيزنس' : 'Business description'} htmlFor="b-desc"><Textarea id="b-desc" dir="auto" value={b.description} onChange={(e) => set({ description: e.target.value })} /></Field>
        <div className="flex items-center gap-3"><div className="grid h-16 w-24 place-items-center overflow-hidden rounded-btn border border-dashed border-line bg-surface2">{b.logo ? <img src={b.logo} alt="" className="max-h-full max-w-full object-contain" /> : <ImagePlus size={20} className="text-muted" />}</div>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" data-testid="logo-file" onChange={async (e) => { const f = e.target.files?.[0]; if (f) try { set({ logo: await fileToLogo(f) }); } catch { /* not an image */ } }} />
          <Button variant="outline" size="sm" onClick={() => file.current?.click()}>{ar ? 'رفع لوجو الشركة' : 'Upload company logo'}</Button>{b.logo && <Button variant="ghost" size="sm" onClick={() => set({ logo: undefined })}>{ar ? 'إزالة' : 'Remove'}</Button>}</div>
      </CardBody></Card>
      <Card><CardHeader title={ar ? 'البيانات القانونية للشركة' : 'Legal company details'} sub={ar ? 'بتُستخدم في العقد. الأرقام الرسمية اختيارية ومش بتتولّد تلقائيًا.' : 'Used in the contract. Registration numbers are optional and never generated.'} /><CardBody className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">{T('legalName', ar ? 'الاسم القانوني للشركة' : 'Legal company name')}{T('commercialReg', ar ? 'رقم السجل التجاري (اختياري)' : 'Commercial registration no. (optional)', { dir: 'ltr' })}{T('taxReg', ar ? 'الرقم الضريبي (اختياري)' : 'Tax registration no. (optional)', { dir: 'ltr' })}
          <Field label={ar ? 'الدولة' : 'Country'} htmlFor="b-country"><Input id="b-country" dir="auto" value={b.country} onChange={(e) => set({ country: e.target.value })} /></Field>{T('city', ar ? 'المدينة' : 'City')}{T('address', ar ? 'عنوان النشاط' : 'Business address')}</div>
      </CardBody></Card>
      <Card><CardHeader title={ar ? 'حسابات السوشيال ميديا' : 'Social media accounts'} /><CardBody className="space-y-2">
        {b.social.map((s, i) => <div key={i} className="flex gap-1.5"><Select aria-label={ar ? 'المنصة' : 'Platform'} className="w-40 shrink-0" value={s.platform} onChange={(e) => set({ social: b.social.map((x, j) => (j === i ? { ...x, platform: e.target.value } : x)) })}>{OPTIONS.platform.map((o) => <option key={String(o.value)} value={String(o.value)}>{ar ? (o.label as { ar: string }).ar : (o.label as { en: string }).en}</option>)}</Select><Input dir="ltr" placeholder="https://…" aria-label={ar ? 'رابط الحساب' : 'Account link'} value={s.url} onChange={(e) => set({ social: b.social.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} /><Button variant="ghost" size="icon" aria-label={ar ? 'حذف' : 'Remove'} onClick={() => set({ social: b.social.filter((_, j) => j !== i) })}><Trash2 size={14} /></Button></div>)}
        <Button variant="outline" size="sm" onClick={() => set({ social: [...b.social, { platform: 'facebook', url: '' }] })}><Plus size={13} />{ar ? 'إضافة حساب' : 'Add account'}</Button></CardBody></Card>
      <Card><CardHeader title={ar ? 'إعدادات إضافية' : 'Advanced'} sub={ar ? 'اختيارية — تقدر تضبطها بعدين.' : 'Optional — can be set later.'} /><CardBody className="grid gap-3 sm:grid-cols-2">
        <Field label={ar ? 'مدير الحساب' : 'Account manager'} htmlFor="b-mgr"><Select id="b-mgr" value={b.managerId} onChange={(e) => set({ managerId: e.target.value })}><option value="">—</option>{team.map((m) => <option key={m.id} value={m.id}>{typeof m.name === 'string' ? m.name : (m.name as { ar: string; en: string })[lang]}</option>)}</Select></Field>
        <Field label={ar ? 'لون العميل' : 'Client colour'} htmlFor="b-color"><Input id="b-color" type="color" className="h-9 w-20 p-1" value={b.color} onChange={(e) => set({ color: e.target.value })} /></Field>
      </CardBody></Card>
    </div>
  );
}

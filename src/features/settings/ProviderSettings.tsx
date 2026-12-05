import { useRef, useState } from 'react';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Field } from '@/components/ui/input';
import { useT } from '@/hooks';
import { useProvider, saveProvider } from '../agreements/store';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { fileToLogo } from '../onboarding/StepBusiness';
import type { ProviderProfile } from '../agreements/types';

/** Your agency's identity: reused automatically in questionnaires, scope documents, contracts and reports. Registration / tax numbers are optional and never invented. */
export default function ProviderSettings() {
  const { lang } = useT(); const ar = lang === 'ar'; const cur = useProvider(); const [d, setD] = useState<ProviderProfile>(cur); const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<ProviderProfile>) => setD((x) => ({ ...x, ...p }));
  const T = (k: keyof ProviderProfile, label: string, dir: 'ltr' | 'auto' = 'auto') => <Field label={label} htmlFor={`pv-${k}`}><Input id={`pv-${k}`} dir={dir} value={(d[k] as string) ?? ''} onChange={(e) => set({ [k]: e.target.value } as Partial<ProviderProfile>)} /></Field>;
  return (
    <div className="space-y-3" data-testid="provider-settings">
      <Card><CardHeader title={ar ? 'الملف التعريفي لمقدم الخدمة' : 'Service provider profile'} sub={ar ? 'بياناتك بتتستخدم تلقائيًا في العقود والاستبيانات ونطاق العمل والتقارير.' : 'Used automatically in contracts, questionnaires, scope documents and reports.'} />
        <CardBody className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">{T('legalName', ar ? 'الاسم القانوني' : 'Legal name')}{T('commercialName', ar ? 'الاسم التجاري' : 'Commercial name')}{T('representative', ar ? 'الممثل المفوّض' : 'Authorized representative')}{T('representativeTitle', ar ? 'صفة الممثل' : 'Representative title')}{T('phone', ar ? 'الهاتف' : 'Phone', 'ltr')}{T('email', ar ? 'البريد الإلكتروني' : 'Email', 'ltr')}{T('address', ar ? 'العنوان' : 'Address')}{T('commercialReg', ar ? 'السجل التجاري (اختياري)' : 'Commercial registration no. (optional)', 'ltr')}{T('taxReg', ar ? 'الرقم الضريبي (اختياري)' : 'Tax registration no. (optional)', 'ltr')}</div>
          <Field label={ar ? 'بيانات الدفع (حساب بنكي / محفظة…)' : 'Payment information'} htmlFor="pv-pay"><Textarea id="pv-pay" dir="auto" value={d.paymentInfo} onChange={(e) => set({ paymentInfo: e.target.value })} /></Field>
          <Field label={ar ? 'الشروط الافتراضية للعقود' : 'Default contract terms'} htmlFor="pv-terms" hint={ar ? 'بتظهر في بند "شروط إضافية".' : 'Appears in the "Additional conditions" clause.'}><Textarea id="pv-terms" dir="auto" value={d.defaultTerms} onChange={(e) => set({ defaultTerms: e.target.value })} /></Field>
          <Field label={ar ? 'تذييل العقود (Footer)' : 'Default contract footer'} htmlFor="pv-footer"><Input id="pv-footer" dir="auto" value={d.footer} onChange={(e) => set({ footer: e.target.value })} /></Field>
          <Field label={ar ? 'تنبيه التجديد / الانتهاء قبل (يوم)' : 'Renewal / expiry reminder (days before end)'} htmlFor="pv-rem"><Input id="pv-rem" type="number" min={1} className="num max-w-[140px]" value={d.remindDays ?? 30} onChange={(e) => set({ remindDays: Math.max(1, Number(e.target.value) || 30) })} /></Field>
          <div className="flex flex-wrap items-center gap-3 rounded-btn border border-line bg-surface2 p-2.5 text-xs text-muted" data-testid="platform-logo-locked"><BrandLogo size="sm" /><span>{ar ? 'شعار SMART TOOLS ثابت وجزء من هوية المنصة — مش قابل للإخفاء أو الاستبدال. لوجو شركتك أدناه بيتضاف جنبه ومش بيحل مكانه.' : 'The SMART TOOLS logo is a fixed part of the platform identity and cannot be hidden or replaced. Your company logo below is added alongside it, never instead of it.'}</span></div>
          <div className="flex items-center gap-3"><div className="grid h-14 w-24 place-items-center overflow-hidden rounded-btn border border-dashed border-line bg-surface2">{d.logo ? <img src={d.logo} alt="" className="max-h-full max-w-full object-contain" /> : <span className="text-[11px] text-muted">{ar ? 'بدون لوجو' : 'No logo'}</span>}</div>
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" data-testid="provider-logo" onChange={async (e) => { const f = e.target.files?.[0]; if (f) try { set({ logo: await fileToLogo(f) }); } catch { /* not an image */ } }} /><Button size="sm" variant="outline" onClick={() => file.current?.click()}>{ar ? 'رفع اللوجو' : 'Upload logo'}</Button>{d.logo && <Button size="sm" variant="ghost" onClick={() => set({ logo: undefined })}>{ar ? 'إزالة' : 'Remove'}</Button>}</div>
          <Button onClick={() => { saveProvider({ ...d, updatedAt: new Date().toISOString() }); toast.success(ar ? 'اتحفظ الملف التعريفي' : 'Provider profile saved'); }} data-testid="save-provider"><Save size={14} />{ar ? 'حفظ' : 'Save'}</Button>
        </CardBody></Card>
    </div>
  );
}

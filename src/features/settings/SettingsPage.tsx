import { useState } from 'react';
import { Settings as Cog } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CommunicationTemplates } from './CommunicationTemplates';
import { Segmented, Tabs } from '@/components/ui/tabs';
import { useSearchParams } from 'react-router-dom';
import ServiceCatalogSettings from './ServiceCatalogSettings';
import ProviderSettings from './ProviderSettings';
import TemplatesSettings from './TemplatesSettings';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useT } from '@/hooks';
import { useUI } from '@/stores/uiStore';
import { useData } from '@/stores/dataStore';
import { download } from '@/lib/utils';

export default function SettingsPage() {
  const { t, L } = useT(); const { lang, setLang, theme, setTheme } = useUI(); const db = useData((s) => s.db); const reset = useData((s) => s.reset);
  const [confirm, setConfirm] = useState(false); const [sp, setSp] = useSearchParams(); const tab = sp.get('tab') ?? 'general'; const ar = lang === 'ar';
  const total = Object.values(db).reduce((a, v) => a + (v as any[]).length, 0);
  return (
    <div className={tab === 'services' || tab === 'messages' ? 'max-w-5xl space-y-4' : 'max-w-3xl space-y-4'}>
      <PageHeader icon={<Cog size={20} />} title={t('st.title')} />
      <Tabs value={tab} onChange={(v) => setSp(v === 'general' ? {} : { tab: v })} items={[{ value: 'general', label: ar ? 'عام' : 'General' }, { value: 'provider', label: ar ? 'مقدم الخدمة' : 'Service provider' }, { value: 'services', label: ar ? 'كتالوج الخدمات' : 'Service catalog' }, { value: 'templates', label: ar ? 'القوالب' : 'Templates' }, { value: 'messages', label: ar ? 'قوالب الرسائل' : 'Message templates' }]} />
      {tab === 'provider' && <ProviderSettings />}{tab === 'services' && <ServiceCatalogSettings />}{tab === 'templates' && <TemplatesSettings />}{tab === 'messages' && <CommunicationTemplates />}
      {tab === 'general' && <>
      <Card><CardHeader title={t('st.density')} /><CardBody className="flex flex-wrap items-center gap-6">
        <div><p className="mb-1.5 text-xs text-muted">{t('c.language')}</p><Segmented value={lang} onChange={(v) => setLang(v as 'ar' | 'en')} items={[{ value: 'ar', label: 'العربية (RTL)' }, { value: 'en', label: 'English (LTR)' }]} /></div>
        <div><p className="mb-1.5 text-xs text-muted">{t('c.theme')}</p><Segmented value={theme} onChange={(v) => setTheme(v as 'light' | 'dark')} items={[{ value: 'light', label: t('c.light') }, { value: 'dark', label: t('c.dark') }]} /></div></CardBody></Card>
      <Card><CardHeader title={t('st.storage')} sub={t('st.storageBody')} /><CardBody className="space-y-3">
        <p className="text-sm text-muted">{total} {t('c.records')} · {db.clients.length} {L({ en: 'clients', ar: 'عملاء' })}</p>
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { download('strategy-os-demo-data.json', JSON.stringify(db, null, 2)); toast.success(t('c.export')); }}>{t('st.export')}</Button><Button variant="danger" onClick={() => setConfirm(true)}>{t('st.reset')}</Button></div></CardBody></Card>
      <Card><CardHeader title={t('st.about')} /><CardBody className="space-y-1 text-sm text-muted"><p><b className="text-ink">STRATEGY OS</b> v0.9 (review build) — {t('app.tagline')}</p><p>{L({ en: 'Front-end demo. No backend, no authentication, no real AI. All data is fictional.', ar: 'نسخة واجهة تجريبية. مفيش backend ولا تسجيل دخول ولا ذكاء اصطناعي حقيقي. كل البيانات وهمية.' })}</p></CardBody></Card>
      </>}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={t('st.reset')} body={t('st.resetBody')} confirmLabel={t('st.reset')} onConfirm={() => { reset(); toast.success(t('c.saved')); }} />
    </div>
  );
}

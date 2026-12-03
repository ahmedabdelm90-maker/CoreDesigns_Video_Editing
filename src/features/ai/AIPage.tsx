import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Sparkles, Send } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { AI_CAPABILITIES, demoAnswer } from '@/services/aiDemo';

interface Msg { role: 'user' | 'assistant'; text: string }
export default function AIPage() {
  const { t, lang, L } = useT(); const params = useParams(); const db = useData((s) => s.db);
  const clients = db.clients.filter((c) => c.status !== 'archived');
  const [clientId, setClientId] = useState(params.clientId ?? clients[0]?.id); const [msgs, setMsgs] = useState<Msg[]>([]); const [q, setQ] = useState('');
  const ask = (cap: string, label: string) => setMsgs((m) => [...m, { role: 'user', text: label }, { role: 'assistant', text: demoAnswer(db, clientId, cap, lang) }]);
  const by = (c: any) => db[c as 'audiences'].filter((r) => r.clientId === clientId).length;
  const configured = !!import.meta.env.VITE_AI_ENDPOINT;
  return (
    <div className="space-y-4">
      <PageHeader icon={<Sparkles size={20} />} title={t('ai.title')} actions={<><Badge tone="warning">{t('c.demo')}</Badge><Badge tone="info">{t('c.integrationReady')}</Badge></>} />
      <div role="note" className="rounded-card border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">{t('ai.demo')} {!configured && <b>{t('ai.config')}</b>}</div>
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="space-y-4">
          <Card><CardHeader title={t('ai.context')} /><CardBody className="space-y-2 text-sm">
            <Select aria-label={t('c.client')} value={clientId} onChange={(e) => { setClientId(e.target.value); setMsgs([]); }}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            <ul className="space-y-1 text-xs text-muted"><li>{L({ en: 'Audience segments', ar: 'شرائح الجمهور' })}: <b className="text-ink num">{by('audiences')}</b></li><li>{L({ en: 'Pillars', ar: 'المحاور' })}: <b className="text-ink num">{by('pillars')}</b></li><li>{L({ en: 'Angles', ar: 'الزوايا' })}: <b className="text-ink num">{by('angles')}</b></li><li>{L({ en: 'Concepts', ar: 'الأفكار' })}: <b className="text-ink num">{by('concepts')}</b></li><li>{L({ en: 'Tests', ar: 'الاختبارات' })}: <b className="text-ink num">{by('tests')}</b></li></ul>
            <p className="text-[11px] text-muted">{L({ en: 'The assistant only reads the selected client — data from other clients is never included.', ar: 'المساعد بيقرأ العميل المختار فقط — بيانات العملاء التانيين مش بتدخل.' })}</p></CardBody></Card>
          <Card><CardHeader title={t('ai.capabilities')} /><CardBody className="flex flex-col gap-1.5">{AI_CAPABILITIES.map((c) => <Button key={c.id} variant="outline" size="sm" className="justify-start" onClick={() => ask(c.id, lang === 'ar' ? c.ar : c.en)}>{lang === 'ar' ? c.ar : c.en}</Button>)}</CardBody></Card>
        </div>
        <Card className="flex min-h-[420px] flex-col"><CardBody className="flex-1 space-y-3 overflow-y-auto" aria-live="polite">
          {msgs.length === 0 && <p className="py-16 text-center text-sm text-muted">{L({ en: 'Pick a capability on the side to see a demo response.', ar: 'اختر قدرة من الجنب عشان تشوف رد تجريبي.' })}</p>}
          {msgs.map((m, i) => <div key={i} className={m.role === 'user' ? 'ms-auto max-w-[80%] rounded-card bg-primary px-3 py-2 text-sm text-white' : 'max-w-[90%] whitespace-pre-line rounded-card border border-line bg-surface2 px-3 py-2 text-sm'}>{m.text}</div>)}</CardBody>
          <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { setMsgs((m) => [...m, { role: 'user', text: q }, { role: 'assistant', text: L({ en: 'Free-text questions need a connected AI backend, which is not configured in this demo. Use the capability buttons.', ar: 'الأسئلة الحرة محتاجة AI backend متصل وده مش مفعّل في النسخة التجريبية. استخدم أزرار القدرات.' }) }]); setQ(''); } }}>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ai.placeholder')} aria-label={t('ai.placeholder')} /><Button type="submit"><Send size={15} className="rtl:-scale-x-100" />{t('ai.send')}</Button></form></Card>
      </div>
    </div>
  );
}

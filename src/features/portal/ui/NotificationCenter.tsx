import { useMemo, useState } from 'react';
import { Bell } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { Select } from '@/components/ui/input';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { markRead } from '../notify';
import { DELIVERY_LABEL, type Delivery, type DeliveryStatus } from '../types';
import { DeliveryRow } from './CommTab';
import { useApply } from '../hooks';

export default function NotificationCenter() {
  const { lang } = useT(); const ar = lang === 'ar'; const db = useData((s) => s.db); const apply = useApply(); const [tab, setTab] = useState('all'); const [cl, setCl] = useState(''); const [st, setSt] = useState('');
  const all = db.deliveries as unknown as Delivery[]; const count = (c: string) => all.filter((d) => c === 'all' || d.channel === c).length;
  const rows = useMemo(() => all.filter((d) => (tab === 'all' || d.channel === tab) && (!cl || d.clientId === cl) && (!st || d.status === st)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [all, tab, cl, st]);
  const unread = all.filter((d) => d.channel === 'inApp' && !d.read && d.audience === 'internal').length;
  return (
    <div className="space-y-4" data-testid="notif-center">
      <PageHeader icon={<Bell size={20} />} title={ar ? 'مركز الإشعارات' : 'Notification center'} sub={ar ? 'إيميل وواتساب وداخل السيستم. الحالات حقيقية: مفيش "تم الإرسال" من غير إيصال من مزوّد.' : 'Email, WhatsApp and in-app. Statuses are honest: nothing is "sent" without a provider receipt.'} actions={<Button variant="outline" size="sm" disabled={!unread} onClick={() => apply((d) => markRead(d, 'all', undefined, 'internal'))}>{ar ? `تعليم الكل كمقروء (${unread})` : `Mark all read (${unread})`}</Button>} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'all', label: ar ? 'الكل' : 'All', count: count('all') }, { value: 'email', label: ar ? 'إيميل' : 'Email', count: count('email') }, { value: 'whatsapp', label: ar ? 'واتساب' : 'WhatsApp', count: count('whatsapp') }, { value: 'inApp', label: ar ? 'داخل السيستم' : 'In-app', count: count('inApp') }]} />
      <div className="flex flex-wrap gap-2"><Select className="w-48" value={cl} onChange={(e) => setCl(e.target.value)} aria-label="client"><option value="">{ar ? 'كل العملاء' : 'All clients'}</option>{db.clients.map((c) => <option key={c.id} value={c.id}>{String(c.name)}</option>)}</Select>
        <Select className="w-48" value={st} onChange={(e) => setSt(e.target.value)} aria-label="status"><option value="">{ar ? 'كل الحالات' : 'All statuses'}</option>{(Object.keys(DELIVERY_LABEL) as DeliveryStatus[]).map((s) => <option key={s} value={s}>{ar ? DELIVERY_LABEL[s].ar : DELIVERY_LABEL[s].en}</option>)}</Select></div>
      <Card><CardBody>{rows.length === 0 ? <p className="text-sm text-muted">{ar ? 'مفيش إشعارات لسه. هتظهر هنا لما تبعت طلب موافقة أو دعوة.' : 'Nothing yet. Items appear here when you send an approval request or invitation.'}</p> : rows.slice(0, 300).map((d) => <DeliveryRow key={d.id} d={d} showClient={String(db.clients.find((c) => c.id === d.clientId)?.name ?? '')} />)}</CardBody></Card>
    </div>
  );
}

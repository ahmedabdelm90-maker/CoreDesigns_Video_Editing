import { useState } from 'react';
import { Globe } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Tabs } from '@/components/ui/tabs';
import { useClientId, useT } from '@/hooks';
import { AccessTab } from './AccessTab';
import { SectionsTab, ApprovalTab, ActivityTab } from './AdminTabs';
import { CommTab, HistoryTab } from './CommTab';

export default function PortalAdminPage() {
  const { lang } = useT(); const ar = lang === 'ar'; const cid = useClientId()!; const [tab, setTab] = useState('access');
  return (
    <div className="space-y-4" data-testid="portal-admin">
      <PageHeader icon={<Globe size={20} />} title={ar ? 'مشاركة مساحة العميل' : 'Client Portal'} sub={ar ? 'دعوات، أقسام ظاهرة، سياسة الموافقة، قنوات التواصل، وسجل النشاط — كله لهذا العميل.' : 'Invitations, visible sections, approval policy, communication channels and activity — for this client.'} />
      <p className="rounded-btn border border-warning/50 bg-warning/5 p-2.5 text-xs" data-testid="demo-note">{ar ? 'نسخة تجريبية: الدخول والإيميل وواتساب الأوتوماتيك محتاجين Supabase وEdge Functions (لسه متوصّلوش). مفيش إيميل بيتبعت فعليًا، وواتساب يدوي (Click-to-Chat) بس.' : 'Demo build: sign-in, email and automated WhatsApp need Supabase and Edge Functions (not connected yet). No email is actually sent; WhatsApp is manual (Click-to-Chat) only.'}</p>
      <Tabs value={tab} onChange={setTab} items={[{ value: 'access', label: ar ? 'الوصول والدعوات' : 'Access & invitations' }, { value: 'sections', label: ar ? 'الأقسام المتاحة' : 'Visible sections' }, { value: 'approval', label: ar ? 'سياسة الموافقة' : 'Approval policy' }, { value: 'comm', label: ar ? 'التواصل والإشعارات' : 'Communication' }, { value: 'history', label: ar ? 'سجل التواصل' : 'Message history' }, { value: 'activity', label: ar ? 'سجل النشاط' : 'Activity' }]} />
      {tab === 'access' && <AccessTab clientId={cid} />}{tab === 'sections' && <SectionsTab clientId={cid} />}{tab === 'approval' && <ApprovalTab clientId={cid} />}
      {tab === 'comm' && <CommTab clientId={cid} />}{tab === 'history' && <HistoryTab clientId={cid} />}{tab === 'activity' && <ActivityTab clientId={cid} />}
    </div>
  );
}

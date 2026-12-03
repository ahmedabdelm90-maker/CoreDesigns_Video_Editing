import { Swords } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { useT, useClientId } from '@/hooks';

export default function CompetitorsPage() {
  const { t } = useT(); const cid = useClientId()!;
  return <div><PageHeader icon={<Swords size={20} />} title={t('nav.competitors')} /><CollectionView col="competitors" module="business" scope={`comp:${cid}`} clientId={cid} /></div>;
}

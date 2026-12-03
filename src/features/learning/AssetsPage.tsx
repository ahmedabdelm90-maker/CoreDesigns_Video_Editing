import { FolderOpen, FileText, Image, Video, Link2, Type, Palette } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { Badge } from '@/components/ui/badge';
import { useT, useClientId } from '@/hooks';
import { tx } from '@/lib/utils';

const ICON: Record<string, any> = { logo: Palette, image: Image, video: Video, doc: FileText, link: Link2, font: Type };
export default function AssetsPage() {
  const { t, lang, opt, L } = useT(); const cid = useClientId()!;
  return (
    <div className="space-y-3">
      <PageHeader icon={<FolderOpen size={20} />} title={t('nav.assets')} sub={L({ en: 'Asset library stores references (links) — file upload requires the future storage backend.', ar: 'مكتبة الأصول بتحفظ مراجع (روابط) — رفع الملفات محتاج الـ storage backend المستقبلي.' })} />
      <CollectionView col="assets" module="content" scope={`assets:${cid}`} clientId={cid} defaults={{ type: 'link' }}
        renderCard={(a, actions) => { const I = ICON[a.type] ?? Link2; return (
          <div className="flex h-full items-start gap-3 rounded-card border border-line bg-surface p-4"><div className="rounded-btn bg-primary-soft/70 p-2.5 text-primary dark:text-brand"><I size={20} /></div>
            <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h3 className="truncate font-medium">{a.name}</h3>{actions}</div><Badge>{opt('assetType', a.type)}</Badge>
              {a.url && <a href={a.url} target="_blank" rel="noreferrer" dir="ltr" className="mt-2 block truncate text-xs text-info underline">{a.url}</a>}<p className="mt-1 text-xs text-muted">{tx(a.notes, lang)}</p>
              <div className="mt-2 flex flex-wrap gap-1">{(a.tags ?? []).map((x: string) => <Badge key={x}>{x}</Badge>)}</div></div></div>); }} />
    </div>
  );
}

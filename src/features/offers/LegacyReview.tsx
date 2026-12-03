import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/misc';
import { useT, useCan } from '@/hooks';
import { useData } from '@/stores/dataStore';
import type { Rec } from '@/types';

/**
 * Legacy text review. Old free-text business-brief lines are shown read-only; the user decides what each line becomes.
 * Creating a record copies ONLY the visible text into the name field — no price, cost or audience is ever guessed.
 * The original business-profile text is never edited or removed.
 */
export function LegacyReview({ cid, profile, items, nextOrder }: { cid: string; profile?: Rec; items: { key: string; text: string; raw: unknown; source: string }[]; nextOrder: number }) {
  const { t } = useT(); const { can } = useCan(); const create = useData((s) => s.create); const update = useData((s) => s.update);
  const edit = can('business', 'edit');
  const dismiss = (key: string) => profile && update('businessProfiles', profile.id, { legacyReviewed: [...(profile.legacyReviewed ?? []), key] });
  if (items.length === 0) return <EmptyState title={t('of.lg.empty')} />;
  const srcLabel = (s: string) => (s === 'products' ? t('of.title') : s === 'revenueStreams' ? t('of.tab.streams') : t('of.price'));
  return (
    <Card>
      <CardHeader title={t('of.lg.title')} sub={t('of.lg.help')} />
      <CardBody className="divide-y divide-line p-0">
        {items.map((it) => (
          <div key={it.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Badge>{srcLabel(it.source)}</Badge>
            <p className="min-w-[200px] flex-1 whitespace-pre-line text-sm">{it.text}</p>
            {edit && (
              <div className="flex flex-wrap gap-2">
                {it.source === 'products' && <Button size="sm" onClick={() => { create('offers', { clientId: cid, name: it.raw ?? it.text, kind: 'product', status: 'active', order: nextOrder, legacyKey: it.key }); dismiss(it.key); toast.success(t('of.lg.created')); }}>{t('of.lg.createOffer')}</Button>}
                {it.source === 'revenueStreams' && <Button size="sm" onClick={() => { create('revenueStreams', { clientId: cid, name: it.raw ?? it.text, model: 'other', legacyKey: it.key }); dismiss(it.key); toast.success(t('of.lg.created')); }}>{t('of.lg.createStream')}</Button>}
                <Button size="sm" variant="outline" onClick={() => dismiss(it.key)}>{t('of.lg.dismiss')}</Button>
              </div>
            )}
            {it.source === 'pricing' && <span className="w-full text-xs text-muted">{t('of.lg.pricing')}</span>}
          </div>
        ))}
      </CardBody>
    </Card>
  );
}

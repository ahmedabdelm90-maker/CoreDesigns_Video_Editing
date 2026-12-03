import { useLocation } from 'react-router-dom';
import { Package, X } from 'lucide-react';
import { Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useT, useClientId } from '@/hooks';
import { useUI } from '@/stores/uiStore';
import { useData } from '@/stores/dataStore';

/** Modules whose records can be tied to products / services (see OFFER_LINKABLE). */
const SCOPED = /\/c\/[^/]+\/(overview|audience|competitors|plans|creative|content|calendar|production|campaigns|testing|analytics|learning|reports)/;

/** Product & service filter shared by every relevant client module. Persists per client. */
export function OfferScopeBar() {
  const { t, L } = useT(); const cid = useClientId(); const loc = useLocation();
  const offers = useData((s) => s.db.offers); const cats = useData((s) => s.db.offerCategories);
  const scope = useUI((s) => (cid ? s.offerScope[cid] : undefined)) ?? 'all'; const setScope = useUI((s) => s.setOfferScope);
  if (!cid || !SCOPED.test(loc.pathname)) return null;
  const mine = offers.filter((o) => o.clientId === cid && o.archived !== 'yes').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (mine.length === 0) return null;
  const myCats = cats.filter((c) => c.clientId === cid);
  const active = scope !== 'all';
  return (
    <div className={`no-print mb-4 flex flex-wrap items-center gap-2 rounded-card border px-3 py-2 text-sm ${active ? 'border-brand bg-primary-soft/40' : 'border-line bg-surface'}`} role="group" aria-label={t('of.scope')}>
      <Package size={16} className="text-brand" /><span className="font-medium">{t('of.scope')}</span>
      <Select aria-label={t('of.scope')} className="w-auto min-w-[220px] max-w-full" value={scope} onChange={(e) => setScope(cid, e.target.value)}>
        <option value="all">{t('of.scopeAll')}</option><option value="__brand">{t('of.scopeBrand')}</option>
        {myCats.map((c) => (
          <optgroup key={c.id} label={L(c.name)}>{mine.filter((o) => o.categoryId === c.id).map((o) => <option key={o.id} value={o.id}>{L(o.name)}</option>)}</optgroup>
        ))}
        {mine.filter((o) => !myCats.some((c) => c.id === o.categoryId)).map((o) => <option key={o.id} value={o.id}>{L(o.name)}</option>)}
      </Select>
      {active && <Button variant="ghost" size="sm" onClick={() => setScope(cid, 'all')}><X size={14} />{t('c.clear')}</Button>}
      {active && <span className="text-xs text-muted">{t('of.scopeNote')}</span>}
    </div>
  );
}

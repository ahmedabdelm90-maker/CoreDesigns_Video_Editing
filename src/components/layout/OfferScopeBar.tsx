import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Package, X } from 'lucide-react';
import { Input, Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useT, useClientId } from '@/hooks';
import { useUI } from '@/stores/uiStore';
import { useData } from '@/stores/dataStore';

/** Modules whose records can be tied to products / services (see OFFER_LINKABLE). */
const SCOPED = /\/c\/[^/]+\/(overview|audience|competitors|plans|creative|content|calendar|production|campaigns|testing|analytics|learning|reports)/;

/** Product & service filter shared by every relevant client module. Persists per client. */
export function OfferScopeBar() {
  const { t, L, lang } = useT(); const cid = useClientId(); const loc = useLocation();
  const offers = useData((s) => s.db.offers); const cats = useData((s) => s.db.offerCategories);
  const groups = useData((s) => s.db.productGroups); const [q, setQ] = useState('');
  const scope = useUI((s) => (cid ? s.offerScope[cid] : undefined)) ?? 'all'; const setScope = useUI((s) => s.setOfferScope);
  if (!cid || !SCOPED.test(loc.pathname)) return null;
  const mine = offers.filter((o) => o.clientId === cid && o.archived !== 'yes').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (mine.length === 0) return null;
  const myCats = cats.filter((c) => c.clientId === cid);
  const myGroups = groups.filter((g) => g.clientId === cid); const big = mine.length > 100;
  const sel = big && !/^(all|__brand|cat:|grp:)/.test(scope) ? mine.find((o) => o.id === scope) : undefined;
  const needle = q.trim().toLowerCase(); const shown = big ? [...(sel ? [sel] : []), ...mine.filter((o) => needle && o.id !== scope && (L(o.name).toLowerCase().includes(needle) || String(o.sku ?? '').toLowerCase().includes(needle))).slice(0, 50)] : [];
  const active = scope !== 'all';
  return (
    <div className={`no-print mb-4 flex flex-wrap items-center gap-2 rounded-card border px-3 py-2 text-sm ${active ? 'border-brand bg-primary-soft/40' : 'border-line bg-surface'}`} role="group" aria-label={t('of.scope')}>
      <Package size={16} className="text-brand" /><span className="font-medium">{t('of.scope')}</span>
      {big && <Input aria-label={t('c.search')} className="w-48" placeholder={lang === 'ar' ? 'ابحث عن منتج…' : 'Search product…'} value={q} onChange={(e) => setQ(e.target.value)} data-testid="scope-search" />}
      <Select aria-label={t('of.scope')} className="w-auto min-w-[220px] max-w-full" value={scope} onChange={(e) => setScope(cid, e.target.value)}>
        <option value="all">{t('of.scopeAll')}</option><option value="__brand">{t('of.scopeBrand')}</option>
        {myCats.length > 0 && <optgroup label={lang === 'ar' ? 'تصنيفات (كل منتجاتها)' : 'Categories (all their products)'}>{myCats.map((c) => <option key={c.id} value={`cat:${c.id}`}>{L(c.name)}</option>)}</optgroup>}
        {myGroups.length > 0 && <optgroup label={lang === 'ar' ? 'مجموعات تسويقية' : 'Marketing groups'}>{myGroups.map((g) => <option key={g.id} value={`grp:${g.id}`}>{L(g.name)}</option>)}</optgroup>}
        {!big && myCats.map((c) => (
          <optgroup key={c.id} label={L(c.name)}>{mine.filter((o) => o.categoryId === c.id).map((o) => <option key={o.id} value={o.id}>{L(o.name)}</option>)}</optgroup>
        ))}
        {!big && mine.filter((o) => !myCats.some((c) => c.id === o.categoryId)).map((o) => <option key={o.id} value={o.id}>{L(o.name)}</option>)}
        {big && <optgroup label={lang === 'ar' ? (q ? 'نتائج البحث' : 'اكتب للبحث عن منتج') : (q ? 'Search results' : 'Type to find a product')}>{shown.map((o) => <option key={o.id} value={o.id}>{L(o.name)}</option>)}</optgroup>}
      </Select>
      {active && <Button variant="ghost" size="sm" onClick={() => setScope(cid, 'all')}><X size={14} />{t('c.clear')}</Button>}
      {active && <span className="text-xs text-muted">{t('of.scopeNote')}</span>}
    </div>
  );
}

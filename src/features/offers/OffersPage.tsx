import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Upload, Package, Plus, Search, ChevronDown, ChevronUp, ArrowUp, ArrowDown, MoreHorizontal, Copy, Archive, ArchiveRestore, Trash2, LayoutGrid, Rows3, ExternalLink, ChevronsDownUp } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { EntityForm } from '@/components/forms/EntityForm';
import { Card, CardBody } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { Tabs, Segmented } from '@/components/ui/tabs';
import { Menu } from '@/components/ui/dropdown';
import { EmptyState, Switch } from '@/components/ui/misc';
import { Val } from '@/components/shared/Val';
import { getEntity } from '@/lib/entities';
import { OPTIONS, optTone } from '@/lib/options';
import { useT, useClientId, useCollection, useCan } from '@/hooks';
import { useFilters, useView } from '@/hooks/useFilters';
import { useData } from '@/stores/dataStore';
import { financials, completion, legacyItems, linkedRecords } from '@/services';
import { fmtMoney, fmtPct, fmtNum, tx } from '@/lib/utils';
import type { Rec } from '@/types';
import { CompletionBar, useFinanceAccess, useOfferActions } from './parts';
import { LegacyReview } from './LegacyReview';
import { downloadTemplateXlsx } from '@/features/catalog/template';

const NEW_FIELDS = ['name', 'kind', 'categoryId', 'description', 'status', 'pricingModel'];

function OfferCard({ o, open, toggle, onMove, canMove, actions, cid }: { o: Rec; open: boolean; toggle: () => void; onMove: (d: -1 | 1) => void; canMove: boolean; actions: React.ReactNode; cid: string }) {
  const { t, lang, opt, L } = useT(); const fin = financials(o); const acc = useFinanceAccess(o); const cats = useCollection('offerCategories', cid);
  const db = useData((s) => s.db); const l = linkedRecords(db, cid, o.id); const price = fin.price;
  const cat = cats.find((c) => c.id === o.categoryId);
  return (
    <Card className={o.archived === 'yes' ? 'opacity-70' : ''}>
      <CardBody className="space-y-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link to={`/c/${cid}/offers/${o.id}`} className="truncate text-[15px] font-semibold hover:text-brand">{L(o.name)}</Link>
              {o.demo && <Badge tone="warning">{t('of.demo')}</Badge>}{o.archived === 'yes' && <Badge>{t('of.archived')}</Badge>}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <Badge tone={optTone('offerKind', o.kind)}>{opt('offerKind', o.kind)}</Badge>{o.status && <Badge tone={optTone('offerStatus', o.status)}>{opt('offerStatus', o.status)}</Badge>}
              {cat && <span className="text-muted">{L(cat.name)}</span>}
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <Button variant="ghost" size="icon" aria-label={t('of.moveUp')} title={t('of.moveUp')} disabled={!canMove} onClick={() => onMove(-1)}><ArrowUp size={15} /></Button>
            <Button variant="ghost" size="icon" aria-label={t('of.moveDown')} title={t('of.moveDown')} disabled={!canMove} onClick={() => onMove(1)}><ArrowDown size={15} /></Button>
            {actions}
            <Button variant="ghost" size="icon" aria-expanded={open} aria-label={open ? t('of.collapse') : t('of.expand')} onClick={toggle}>{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</Button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div><p className="text-xs text-muted">{t('of.price')}</p><p className={`num font-semibold ${price == null ? 'text-muted' : ''}`}>{o.pricingModel === 'range' && o.minPrice != null && o.maxPrice != null ? `${fmtNum(o.minPrice, lang)}–${fmtNum(o.maxPrice, lang)}` : fmtMoney(price, lang)}</p></div>
          <div><p className="text-xs text-muted">{t('of.margin')}</p><p className={`num font-semibold ${acc.hidden || fin.grossMargin == null ? 'text-muted' : ''}`}>{acc.hidden ? '🔒' : fin.grossMargin == null ? 'N/A' : fmtPct(fin.grossMargin * 100, lang, 0)}</p></div>
          <CompletionBar offer={o} compact />
        </div>
        {open && (
          <div className="space-y-3 border-t border-line pt-3 text-sm">
            {o.description && <p className="text-muted">{L(o.description)}</p>}
            <div className="flex flex-wrap gap-1.5">{(o.roles ?? []).map((r: string) => <Badge key={r} tone="brand">{opt('offerRole', r)}</Badge>)}{o.pricingModel && <Badge>{opt('pricingModel', o.pricingModel)}</Badge>}</div>
            <p className="text-xs text-muted">{[['audiences', 'nav.audience'], ['content', 'nav.content'], ['campaigns', 'nav.campaigns'], ['tests', 'nav.testing']].map(([c, k]) => `${t(k)}: ${l[c as 'audiences'].length}`).join(' · ')}</p>
            <div className="flex flex-wrap gap-2"><Link to={`/c/${cid}/offers/${o.id}`}><Button size="sm"><ExternalLink size={14} />{t('of.open')}</Button></Link></div>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

export default function OffersPage() {
  const { t, L, lang } = useT(); const cid = useClientId()!; const nav = useNavigate(); const { can } = useCan();
  const cfg = getEntity('offers');
  const offers = useData((s) => s.db.offers).filter((o) => o.clientId === cid);
  const profile = useData((s) => s.db.businessProfiles).find((b) => b.clientId === cid);
  const update = useData((s) => s.update); const upd = update; const allCats = useData((s) => s.db.offerCategories);
  const actions = useOfferActions();
  const [tab, setTab] = useState('portfolio'); const [q, setQ] = useState(''); const [sort, setSort] = useState('manual'); const [showArchived, setShowArchived] = useState(false);
  const [view, setView] = useView(`offers:${cid}:view`, 'grid'); const { f, set, clear } = useFilters(`offers:${cid}`);
  const [expanded, setExpanded] = useState<Set<string>>(new Set()); const [create, setCreate] = useState<{ kind: string } | null>(null); const [catForm, setCatForm] = useState(false);
  const legacy = useMemo(() => legacyItems(profile, offers), [profile, offers]);
  const edit = can('business', 'edit');

  const ordered = useMemo(() => [...offers].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [offers]);
  const rows = useMemo(() => {
    let r = ordered.filter((o) => showArchived || o.archived !== 'yes');
    for (const k of cfg.filters) if (f[k] && f[k] !== 'all') r = r.filter((o) => o[k] === f[k]);
    if (q.trim()) { const s = q.toLowerCase(); r = r.filter((o) => cfg.searchKeys.some((k) => tx(o[k], lang).toLowerCase().includes(s))); }
    const pr = { high: 0, medium: 1, low: 2 } as Record<string, number>;
    if (sort === 'name') r = [...r].sort((a, b) => tx(a.name, lang).localeCompare(tx(b.name, lang), lang));
    if (sort === 'margin') r = [...r].sort((a, b) => (financials(b).grossMargin ?? -1) - (financials(a).grossMargin ?? -1));
    if (sort === 'completion') r = [...r].sort((a, b) => completion(b).pct - completion(a).pct);
    if (sort === 'priority') r = [...r].sort((a, b) => (pr[a.priority] ?? 3) - (pr[b.priority] ?? 3));
    return r;
  }, [ordered, showArchived, f, q, sort, cfg, lang]);

  /** Swaps `order` with the neighbouring visible offer (archived / filtered-out offers keep their place). */
  const move = (o: Rec, d: -1 | 1) => {
    const i = rows.findIndex((x) => x.id === o.id); const nb = rows[i + d]; if (!nb) return;
    const a = o.order ?? i + 1; let c = nb.order ?? i + 1 + d; if (a === c) c = a + d;
    upd('offers', o.id, { order: c }); upd('offers', nb.id, { order: a });
  };
  const filtering = !!q.trim() || Object.values(f).some((v) => v && v !== 'all');
  const allOpen = rows.length > 0 && rows.every((o) => expanded.has(o.id));
  const rowActions = (o: Rec) => (
    <Menu trigger={<Button variant="ghost" size="icon" aria-label={t('c.actions')}><MoreHorizontal size={16} /></Button>} items={[
      { label: t('of.open'), icon: <ExternalLink size={14} />, onClick: () => nav(`/c/${cid}/offers/${o.id}`) },
      { label: t('c.duplicate'), icon: <Copy size={14} />, onClick: () => actions.duplicate(o), hidden: !can('business', 'create') },
      { label: o.archived === 'yes' ? t('of.unarchive') : t('of.archive'), icon: o.archived === 'yes' ? <ArchiveRestore size={14} /> : <Archive size={14} />, onClick: () => actions.archive(o), hidden: !edit },
      { separator: true, label: '', hidden: !can('business', 'delete') },
      { label: t('c.delete'), icon: <Trash2 size={14} />, danger: true, onClick: () => actions.askDelete(o), hidden: !can('business', 'delete') },
    ]} />
  );
  const nextOrder = Math.max(0, ...offers.map((o) => o.order ?? 0)) + 1;
  const hide = cfg.fields.filter((x) => !NEW_FIELDS.includes(x.key)).map((x) => x.key);

  return (
    <div>
      <PageHeader icon={<Package size={20} />} title={t('of.title')} sub={t('of.sub')}
        actions={edit && <>
          <Button onClick={() => setCreate({ kind: 'product' })}><Plus size={16} />{t('of.addProduct')}</Button>
          <Button variant="outline" onClick={() => setCreate({ kind: 'service' })}><Plus size={16} />{t('of.addService')}</Button>
          <Button variant="outline" onClick={() => setCreate({ kind: 'package' })}><Plus size={16} />{t('of.addPackage')}</Button>
          <Link to={`/c/${cid}/catalog/import`}><Button variant="outline" data-testid="offers-import"><Upload size={16} />{lang === 'ar' ? 'استيراد المنتجات من المتجر الإلكتروني' : 'Import products from online store'}</Button></Link>
          <Button variant="outline" onClick={() => void downloadTemplateXlsx(lang === 'ar')} data-testid="offers-template"><Download size={16} />{lang === 'ar' ? 'تحميل نموذج ملف المنتجات' : 'Download product file template'}</Button>
          <Link to={`/c/${cid}/catalog`}><Button variant="outline" data-testid="offers-catalog"><Package size={16} />{lang === 'ar' ? 'كتالوج المنتجات' : 'Product catalog'}</Button></Link>
          <Button variant="outline" onClick={() => { setTab('categories'); setCatForm(true); }}><Plus size={16} />{t('of.addCategory')}</Button></>} />
      {profile && (
        <Card className="mb-4"><CardBody className="flex flex-wrap items-center gap-3">
          <label htmlFor="offer-model" className="text-sm font-medium">{t('of.model')}</label>
          <Select id="offer-model" className="w-auto min-w-[220px]" disabled={!edit} value={profile.offerModel ?? ''} onChange={(e) => { update('businessProfiles', profile.id, { offerModel: e.target.value }); toast.success(t('c.saved')); }}>
            <option value="">— {t('c.none')} —</option>{OPTIONS.offerModel.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}
          </Select>
          <span className="text-xs text-muted">{t('of.modelHelp')}</span>
        </CardBody></Card>
      )}
      <Tabs className="mb-4" value={tab} onChange={setTab} items={[
        { value: 'portfolio', label: t('of.tab.portfolio'), count: offers.length }, { value: 'streams', label: t('of.tab.streams') }, { value: 'categories', label: t('of.tab.categories') },
        { value: 'legacy', label: t('of.tab.legacy'), count: legacy.length }]} />

      {tab === 'portfolio' && (
        <div className="space-y-3">
          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs"><Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input aria-label={t('of.search')} className="ps-9" placeholder={t('of.search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
            {cfg.filters.map((k) => {
              const fd = cfg.fields.find((x) => x.key === k)!;
              const opts = fd.options ? OPTIONS[fd.options].map((o) => ({ value: o.value, label: L(o.label) })) : allCats.filter((c) => c.clientId === cid).map((c) => ({ value: c.id, label: L(c.name) }));
              return <Select key={k} aria-label={L(fd.label)} className="w-auto min-w-[120px] max-w-[190px]" value={f[k] ?? 'all'} onChange={(e) => set(k, e.target.value)}><option value="all">{L(fd.label)}: {t('c.all')}</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
            })}
            <Select aria-label={t('of.sort')} className="w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>{['manual', 'name', 'margin', 'completion', 'priority'].map((s) => <option key={s} value={s}>{t('of.sort')}: {t(`of.sort.${s}`)}</option>)}</Select>
            <label className="flex items-center gap-2 text-sm"><Switch checked={showArchived} onChange={setShowArchived} label={t('of.showArchived')} />{t('of.showArchived')}</label>
            <div className="ms-auto flex items-center gap-2">
              {view === 'grid' && <Button variant="outline" size="sm" onClick={() => setExpanded(allOpen ? new Set() : new Set(rows.map((o) => o.id)))}><ChevronsDownUp size={14} />{allOpen ? t('of.collapseAll') : t('of.expandAll')}</Button>}
              <Segmented value={view} onChange={setView} items={[{ value: 'grid', label: <><LayoutGrid size={14} />{t('of.grid')}</> }, { value: 'table', label: <><Rows3 size={14} />{t('of.table')}</> }]} />
            </div>
          </div>
          <p className="text-xs text-muted">{rows.length} {t('c.of')} {offers.length} {t('c.records')}{Object.values(f).some((v) => v && v !== 'all') && <button className="ms-2 underline" onClick={clear}>{t('c.clear')}</button>}</p>
          {offers.length === 0 ? <EmptyState title={t('of.empty')} hint={t('of.emptyHint')} action={edit ? t('of.addProduct') : undefined} onAction={() => setCreate({ kind: 'product' })} />
            : rows.length === 0 ? <EmptyState title={t('c.noResults')} action={t('c.clear')} onAction={() => { clear(); setQ(''); }} />
            : view === 'grid' ? (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{rows.map((o) => <OfferCard key={o.id} o={o} cid={cid} open={expanded.has(o.id)} canMove={edit && sort === 'manual' && !filtering}
                toggle={() => setExpanded((s) => { const n = new Set(s); if (n.has(o.id)) n.delete(o.id); else n.add(o.id); return n; })} onMove={(d) => move(o, d)} actions={rowActions(o)} />)}</div>
            ) : (
              <div className="overflow-x-auto rounded-card border border-line bg-surface"><table className="w-full min-w-[820px] text-sm">
                <thead className="bg-surface2 text-xs text-muted"><tr>{['name', 'kind', 'categoryId', 'status', 'pricingModel', 'priority'].map((k) => <th key={k} className="px-3 py-2.5 text-start font-medium">{L(cfg.fields.find((x) => x.key === k)!.label)}</th>)}<th className="px-3 text-start font-medium">{t('of.margin')}</th><th className="px-3 text-start font-medium">{t('of.completion')}</th><th className="w-10" /></tr></thead>
                <tbody>{rows.map((o) => (
                  <tr key={o.id} className="cursor-pointer border-t border-line hover:bg-surface2/60" onClick={() => nav(`/c/${cid}/offers/${o.id}`)}>
                    {['name', 'kind', 'categoryId', 'status', 'pricingModel', 'priority'].map((k) => <td key={k} className="px-3 py-2.5">{k === 'name' ? <span className="font-medium">{L(o.name)}{o.demo && <Badge tone="warning" className="ms-1.5">{t('of.demo')}</Badge>}</span> : <Val field={cfg.fields.find((x) => x.key === k)!} rec={o} compact />}</td>)}
                    <td className="px-3 num">{(() => { const m = financials(o).grossMargin; return m == null ? <span className="text-muted">N/A</span> : fmtPct(m * 100, lang, 0); })()}</td>
                    <td className="w-36 px-3"><CompletionBar offer={o} compact /></td><td onClick={(e) => e.stopPropagation()}>{rowActions(o)}</td>
                  </tr>))}</tbody></table></div>
            )}
        </div>
      )}
      {tab === 'streams' && (
        <div className="space-y-3">
          <StreamsTotals cid={cid} />
          <CollectionView col="revenueStreams" clientId={cid} module="business" scope={`streams:${cid}`} defaults={{ order: 99 }} />
        </div>
      )}
      {tab === 'categories' && <CollectionView col="offerCategories" clientId={cid} module="business" scope={`cats:${cid}`} />}
      {tab === 'legacy' && <LegacyReview cid={cid} profile={profile} items={legacy} nextOrder={nextOrder} />}

      {create && <EntityForm col="offers" open hideKeys={hide} clientId={cid} defaults={{ kind: create.kind, status: 'active', order: nextOrder, pricingModel: create.kind === 'service' ? 'quotation' : create.kind === 'package' ? 'packages' : 'fixed' }}
        title={create.kind === 'service' ? t('of.addService') : create.kind === 'package' ? t('of.addPackage') : t('of.addProduct')} onOpenChange={(o) => !o && setCreate(null)} onSaved={(r) => { toast.success(t('c.saved')); nav(`/c/${cid}/offers/${r.id}`); }} />}
      {catForm && <EntityForm col="offerCategories" open clientId={cid} onOpenChange={(o) => !o && setCatForm(false)} onSaved={() => toast.success(t('c.saved'))} />}
      {actions.dialog()}
    </div>
  );
}

function StreamsTotals({ cid }: { cid: string }) {
  const { t, lang } = useT(); const streams = useCollection('revenueStreams', cid);
  const total = streams.reduce((a, s) => a + (Number(s.currentRevenue) || 0), 0); const known = streams.some((s) => s.currentRevenue != null && s.currentRevenue !== '');
  return (
    <Card><CardBody className="flex flex-wrap items-center gap-6 text-sm">
      <div><p className="text-xs text-muted">{t('of.rs.total')}</p><p className="num text-lg font-semibold">{known ? fmtMoney(total, lang) : 'N/A'}</p></div>
      <ul className="flex flex-1 flex-wrap gap-x-5 gap-y-1 text-xs text-muted">{streams.map((s) => { const share = s.sharePct ?? (total && s.currentRevenue != null ? (Number(s.currentRevenue) / total) * 100 : null);
        return <li key={s.id}>{tx(s.name, lang)}: <b className="num text-ink">{share == null ? 'N/A' : fmtPct(share, lang, 0)}</b>{s.sharePct == null && share != null && <span> ({t('of.rs.computed')})</span>}</li>; })}</ul>
    </CardBody></Card>
  );
}

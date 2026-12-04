import { useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, Command, Globe, Menu as MenuIcon, Moon, Plus, Search, Sun, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Menu } from '@/components/ui/dropdown';
import { Avatar } from '@/components/ui/misc';
import { useT, useClient, useClientId, useCurrentUser } from '@/hooks';
import { useUI } from '@/stores/uiStore';
import { useData } from '@/stores/dataStore';
import { clientNav, agencyNav } from './nav';
import { monthName, fmtDate, tx } from '@/lib/utils';
import { cn } from '@/lib/utils';
import * as P from '@radix-ui/react-dropdown-menu';

function ClientSwitcher() {
  const { t } = useT();
  const client = useClient(); const nav = useNavigate(); const loc = useLocation();
  const clients = useData((s) => s.db.clients).filter((c) => c.status !== 'archived');
  const go = (id: string) => {
    const m = loc.pathname.match(/^\/c\/[^/]+\/(.*)$/);
    nav(`/c/${id}/${m ? m[1] : 'overview'}`);
  };
  return (
    <Menu align="start" trigger={
      <Button variant="outline" className="max-w-[120px] gap-2 px-2.5 sm:max-w-[210px] sm:px-4" aria-label={t("c.selectClient")}>
        {client ? <><span className="h-2.5 w-2.5 rounded-full" style={{ background: client.color }} /><span className="truncate">{client.name}</span></> : <span className="truncate">{t('c.selectClient')}</span>}
        <ChevronDown size={14} className="shrink-0 text-muted" />
      </Button>}
      items={[
        ...clients.map((c) => ({ label: <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.name}{client?.id === c.id && <Check size={14} className="ms-auto" />}</span>, onClick: () => go(c.id) })),
        { separator: true, label: '' },
        { label: t('c.allClients'), onClick: () => nav('/clients') },
      ]} />
  );
}

function Notifications() {
  const { t, L, lang } = useT();
  const items = useData((s) => s.db.notifications);
  const read = useUI((s) => s.readNotifs); const markRead = useUI((s) => s.markRead);
  const nav = useNavigate();
  const comm = useData((s) => s.db.deliveries) as unknown as { channel: string; audience: string; read?: boolean }[];
  const unread = [...items.filter((n) => !read.includes(n.id)), ...comm.filter((d) => d.channel === 'inApp' && d.audience === 'internal' && !d.read)];
  return (
    <P.Root>
      <P.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('c.notifications')} className="relative">
          <Bell size={18} />{unread.length > 0 && <span className="absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">{unread.length}</span>}
        </Button>
      </P.Trigger>
      <P.Portal>
        <P.Content align="end" sideOffset={6} className="z-[60] w-[340px] max-w-[92vw] rounded-card border border-line bg-surface shadow-lg fade-in">
          <div className="flex items-center justify-between border-b border-line px-3 py-2.5"><span className="text-sm font-semibold">{t('c.notifications')}</span>
            <button className="text-xs text-brand hover:underline" onClick={() => markRead(items.map((n) => n.id))}>{t('c.markRead')}</button></div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 && <p className="p-6 text-center text-sm text-muted">{t('c.noNotifs')}</p>}
            {items.map((n) => (
              <P.Item key={n.id} onSelect={() => { markRead([n.id]); if (n.link) nav(n.link); }} className="flex cursor-pointer gap-2 border-b border-line/60 px-3 py-2.5 outline-none last:border-0 data-[highlighted]:bg-surface2">
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', read.includes(n.id) ? 'bg-line' : 'bg-accent')} />
                <div className="min-w-0"><p className="text-[13px] font-medium">{L(n.title)}</p><p className="text-xs text-muted">{L(n.body)}</p><p className="mt-0.5 text-[11px] text-muted">{fmtDate(n.date, lang)}</p></div>
              </P.Item>
            ))}
          </div>
          <button className="w-full border-t border-line px-3 py-2 text-center text-xs font-medium text-brand hover:bg-surface2" onClick={() => nav('/notifications')} data-testid="all-notifs">{lang === 'ar' ? 'مركز الإشعارات (إيميل · واتساب · داخل السيستم)' : 'Notification center (email · WhatsApp · in-app)'}</button>
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}

function Crumbs() {
  const { t } = useT(); const loc = useLocation(); const client = useClient();
  const crumbs = useMemo(() => {
    const out: { label: string; to?: string }[] = [{ label: t('nav.agency'), to: '/' }];
    const m = loc.pathname.match(/^\/c\/([^/]+)\/(.*)$/);
    if (m && client) {
      out.push({ label: client.name, to: `/c/${client.id}/overview` });
      const hit = clientNav(client.id).find((i) => loc.pathname.startsWith(i.to));
      if (hit) out.push({ label: t(hit.key) });
    } else {
      const hit = agencyNav.find((i) => (i.end ? loc.pathname === i.to : loc.pathname.startsWith(i.to)));
      if (loc.pathname.startsWith('/clients/new')) { out.push({ label: t('nav.clients'), to: '/clients' }, { label: t('cl.add') }); }
      else if (hit && hit.to !== '/') out.push({ label: t(hit.key) });
    }
    return out;
  }, [loc.pathname, client, t]);
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-[13px] text-muted lg:flex">
      {crumbs.map((c, i) => (
        <span key={i} className={i === crumbs.length - 1 ? 'flex shrink-0 items-center gap-1.5 whitespace-nowrap' : 'flex min-w-0 items-center gap-1.5 truncate'}>
          {i > 0 && <span aria-hidden className="rtl:rotate-180">›</span>}
          {c.to && i < crumbs.length - 1 ? <Link to={c.to} className="hover:text-ink">{c.label}</Link> : <span className={i === crumbs.length - 1 ? 'font-medium text-ink' : ''}>{c.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function Header({ onPalette, onShortcuts }: { onPalette: () => void; onShortcuts: () => void }) {
  const { t, lang } = useT();
  const { theme, setTheme, setLang, year, month, setYear, setMonth, setMobileNav } = useUI();
  const user = useCurrentUser(); const nav = useNavigate(); const cid = useClientId();
  const quick = [
    { label: t('cl.add'), to: '/clients/new' },
    ...(cid ? [{ label: `${t('c.new')} — ${t('nav.content')}`, to: `/c/${cid}/content?new=1` }, { label: `${t('c.new')} — ${t('chain.concept')}`, to: `/c/${cid}/creative?new=1` }, { label: `${t('c.new')} — ${t('nav.campaigns')}`, to: `/c/${cid}/campaigns?new=1` }] : []),
  ];
  return (
    <header className="sticky top-0 z-20 flex h-header items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur sm:px-5">
      <Button variant="ghost" size="icon" className="md:hidden" aria-label="Menu" onClick={() => setMobileNav(true)}><MenuIcon size={20} /></Button>
      <ClientSwitcher />
      <Crumbs />
      <div className="ms-auto flex min-w-0 shrink-0 items-center gap-0.5 sm:gap-1">
        <button onClick={onPalette} className="hidden h-9 items-center gap-2 rounded-btn border border-line bg-surface2 px-3 text-[13px] text-muted hover:text-ink sm:flex" aria-label={t('c.commandPalette')}>
          <Search size={14} /><span className="hidden 2xl:inline">{t('c.search')}</span><kbd className="ms-6 hidden items-center gap-0.5 2xl:flex rounded border border-line bg-surface px-1 text-[11px]"><Command size={10} />K</kbd>
        </button>
        <Button variant="ghost" size="icon" className="sm:hidden" onClick={onPalette} aria-label={t('c.search')}><Search size={18} /></Button>
        <div className="hidden items-center gap-1 lg:flex">
          <select aria-label={t('c.month')} value={month} onChange={(e) => setMonth(+e.target.value)} className="h-9 rounded-btn border border-line bg-surface px-2 text-[13px]">
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i}>{monthName(i, lang)}</option>)}
          </select>
          <select aria-label={t('c.year')} value={year} onChange={(e) => setYear(+e.target.value)} className="h-9 rounded-btn border border-line bg-surface px-2 text-[13px]">
            {[2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <Menu trigger={<Button size="sm" aria-label={t('c.quickCreate')}><Plus size={15} /><span className="hidden sm:inline">{t('c.quickCreate')}</span></Button>} items={quick.map((q) => ({ label: q.label, onClick: () => nav(q.to) }))} />
        <Notifications />
        <Button variant="ghost" size="icon" aria-label={t('c.language')} onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} title={t('c.language')}><Globe size={18} /><span className="sr-only">{lang === 'ar' ? 'EN' : 'AR'}</span></Button>
        <Button variant="ghost" size="icon" aria-label={t('c.theme')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</Button>
        <Button variant="ghost" size="icon" className="hidden lg:inline-flex" aria-label={t('c.shortcuts')} onClick={onShortcuts}><span className="text-sm font-semibold">?</span></Button>
        {user && <span className="ms-1 hidden sm:block"><Avatar name={user.name} size={32} /></span>}
      </div>
    </header>
  );
}
void tx;

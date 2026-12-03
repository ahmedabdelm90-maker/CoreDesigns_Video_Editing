import { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { OfferScopeBar } from './OfferScopeBar';
import { Sidebar, MobileNav } from './Sidebar';
import { Header } from './Header';
import { CommandPalette } from './CommandPalette';
import { Modal } from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/misc';
import { useUI } from '@/stores/uiStore';
import { useT, useClientId } from '@/hooks';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export function AppLayout() {
  const collapsed = useUI((s) => s.collapsed); const toggle = useUI((s) => s.toggleCollapsed);
  const [palette, setPalette] = useState(false); const [help, setHelp] = useState(false);
  const nav = useNavigate(); const cid = useClientId(); const loc = useLocation(); const { t } = useT();

  useEffect(() => {
    let g = false; let timer: ReturnType<typeof setTimeout>;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); return; }
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || (e.target as HTMLElement).isContentEditable) return;
      if (e.key === '?') { setHelp(true); return; }
      if (e.key === '[') { toggle(); return; }
      if (g) {
        g = false; clearTimeout(timer);
        const map: Record<string, string> = { d: '/', c: '/clients', t: '/tasks', a: '/approvals', r: '/reports' };
        const cmap: Record<string, string> = { p: 'production', k: 'calendar', s: 'creative', o: 'content', n: 'analytics' };
        if (map[e.key]) nav(map[e.key]); else if (cid && cmap[e.key]) nav(`/c/${cid}/${cmap[e.key]}`);
        return;
      }
      if (e.key === 'g') { g = true; timer = setTimeout(() => (g = false), 1200); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav, cid, toggle]);

  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => { let last = 0; const h = () => { if (Date.now() - last < 8000) return; last = Date.now(); toast.error(useUI.getState().lang === 'ar' ? 'مساحة التخزين في المتصفح امتلأت — آخر تغييرات مش محفوظة. صدّر بياناتك أو قلّل حجم الكتالوج.' : 'Browser storage is full — the latest changes are not saved. Export your data or reduce the catalog size.', { duration: 12000 }); }; window.addEventListener('strategy-os:storage-error', h); return () => window.removeEventListener('strategy-os:storage-error', h); }, []);

  const shortcuts: [string, string][] = [['⌘/Ctrl + K', t('c.commandPalette')], ['g  d', t('nav.dashboard')], ['g  c', t('nav.clients')], ['g  t', t('nav.tasks')], ['g  a', t('nav.approvals')], ['g  p', t('nav.production')], ['g  k', t('nav.calendar')], ['g  s', t('nav.creative')], ['g  o', t('nav.content')], ['g  n', t('nav.analytics')], ['[', t('c.collapse')], ['?', t('c.shortcuts')]];
  return (
    <div className="min-h-screen">
      <Sidebar /><MobileNav />
      <div className={cn('transition-[padding]', collapsed ? 'md:ps-sidebar-collapsed' : 'md:ps-sidebar')}>
        <Header onPalette={() => setPalette(true)} onShortcuts={() => setHelp(true)} />
        <div className="bg-primary-soft/50 px-4 py-1.5 text-center text-xs text-primary dark:text-brand no-print">{t('demo.banner')}</div>
        <main className="mx-auto max-w-[1440px] p-4 sm:p-6"><OfferScopeBar /><Outlet /></main>
      </div>
      <CommandPalette open={palette} setOpen={setPalette} />
      <Modal open={help} onOpenChange={setHelp} title={t('c.shortcuts')}>
        <ul className="space-y-2">{shortcuts.map(([k, l]) => <li key={k} className="flex items-center justify-between text-sm"><span>{l}</span><Kbd>{k}</Kbd></li>)}</ul>
      </Modal>
    </div>
  );
}

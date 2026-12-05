import { NavLink, Link } from 'react-router-dom';
import { ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT, useClientId, useClient } from '@/hooks';
import { useUI } from '@/stores/uiStore';
import { agencyNav, clientNav, type NavItem } from './nav';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/brand/BrandLogo';

/** Client modules are only hidden when the client defines `modules` (set at onboarding); Overview and AI are always shown. */
const MODULE_OF = (i: NavItem): string | null => { const seg = i.to.split('/').slice(3); const k = seg[0]; return !k || k === 'overview' || k === 'ai' ? null : k; };
function Item({ i, collapsed, onNavigate }: { i: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  const { t } = useT();
  return (
    <NavLink to={i.to} end={i.end} onClick={onNavigate} title={collapsed ? t(i.key) : undefined}
      className={({ isActive }) => cn('flex items-center gap-3 rounded-btn px-3 py-2 text-[13.5px] font-medium transition-colors', collapsed && 'justify-center px-0',
        isActive ? 'bg-primary text-white dark:bg-primary-hover' : 'text-ink/80 hover:bg-primary-soft')}>
      <i.icon size={17} className="shrink-0" />{!collapsed && <span className="min-w-0 whitespace-normal break-words leading-snug">{t(i.key)}</span>}
    </NavLink>
  );
}

export function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { t } = useT();
  const cid = useClientId(); const client = useClient(); const mods = client?.modules as string[] | undefined;
  const groups: Record<string, NavItem[]> = {};
  if (cid) for (const i of clientNav(cid)) if (!mods || !MODULE_OF(i) || mods.includes(MODULE_OF(i)!)) (groups[i.group ?? ''] ??= []).push(i);
  return (
    <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-3" aria-label="Main">
      <div>
        {!collapsed && <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted">{t('nav.agency')}</p>}
        <div className="space-y-0.5">{agencyNav.map((i) => <Item key={i.key} i={i} collapsed={collapsed} onNavigate={onNavigate} />)}</div>
      </div>
      {cid && (
        <div>
          {!collapsed && <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted">{t('nav.client')}</p>}
          {Object.entries(groups).map(([g, items]) => (
            <div key={g} className="mb-2 space-y-0.5">
              {g && !collapsed && <p className="px-3 pt-1 text-[10.5px] text-muted/80">{t(g)}</p>}
              {items.map((i) => <Item key={i.to} i={i} collapsed={collapsed} onNavigate={onNavigate} />)}
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}

export function Logo({ collapsed }: { collapsed?: boolean }) {
  const { t } = useT();
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={t('app.name')}>
      <BrandLogo variant={collapsed ? 'mark' : 'full'} size={collapsed ? 'md' : 'md'} />
      {!collapsed && <div className="min-w-0 leading-tight"><div className="text-[13px] font-bold tracking-wide text-primary dark:text-brand">{t('app.name')}</div><div className="truncate text-[10.5px] text-muted">{t('app.tagline')}</div></div>}
    </Link>
  );
}

export function Sidebar() {
  const collapsed = useUI((s) => s.collapsed); const toggle = useUI((s) => s.toggleCollapsed);
  const { t } = useT();
  return (
    <aside className={cn('fixed inset-y-0 start-0 z-30 hidden flex-col border-e border-line bg-surface transition-[width] md:flex', collapsed ? 'w-sidebar-collapsed' : 'w-sidebar')}>
      <div className={cn('flex h-header items-center border-b border-line px-4', collapsed && 'justify-center px-0')}><Logo collapsed={collapsed} /></div>
      <SidebarContent collapsed={collapsed} />
      <div className="border-t border-line p-2">
        <Button variant="ghost" size="sm" className="w-full justify-center" onClick={toggle} aria-label={collapsed ? t('c.expand') : t('c.collapse')}>
          <span className="rtl:hidden">{collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}</span>
          <span className="ltr:hidden">{collapsed ? <ChevronsLeft size={16} /> : <ChevronsRight size={16} />}</span>
          {!collapsed && <span className="text-xs">{t('c.collapse')}</span>}
        </Button>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const open = useUI((s) => s.mobileNav); const set = useUI((s) => s.setMobileNav);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 md:hidden">
      <div className="absolute inset-0 bg-black/40" onClick={() => set(false)} />
      <div className="absolute inset-y-0 start-0 flex w-[280px] flex-col bg-surface shadow-xl fade-in">
        <div className="flex h-header items-center justify-between border-b border-line px-4"><Logo /><Button variant="ghost" size="icon" onClick={() => set(false)} aria-label="close"><X size={18} /></Button></div>
        <SidebarContent collapsed={false} onNavigate={() => set(false)} />
      </div>
    </div>
  );
}

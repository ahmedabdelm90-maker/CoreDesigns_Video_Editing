import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as D from '@radix-ui/react-dialog';
import { Search, FileText, Users, Lightbulb } from 'lucide-react';
import { agencyNav, clientNav } from './nav';
import { useT, useClientId } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { tx } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface Cmd { id: string; label: string; hint?: string; icon: any; run: () => void }

export function CommandPalette({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  const { t, lang } = useT();
  const nav = useNavigate(); const cid = useClientId();
  const db = useData((s) => s.db);
  const setLang = useUI((s) => s.setLang); const setTheme = useUI((s) => s.setTheme); const theme = useUI((s) => s.theme);
  const [q, setQ] = useState(''); const [idx, setIdx] = useState(0);

  const cmds = useMemo<Cmd[]>(() => {
    const go = (to: string) => () => nav(to);
    const list: Cmd[] = [
      ...agencyNav.map((i) => ({ id: i.to, label: t(i.key), hint: t('nav.agency'), icon: i.icon, run: go(i.to) })),
      ...(cid ? clientNav(cid).map((i) => ({ id: i.to, label: t(i.key), hint: t('nav.client'), icon: i.icon, run: go(i.to) })) : []),
      ...db.clients.filter((c) => c.status !== 'archived').map((c) => ({ id: 'cl' + c.id, label: c.name, hint: t('c.openWorkspace'), icon: Users, run: go(`/c/${c.id}/overview`) })),
      { id: 'lang', label: lang === 'ar' ? 'Switch to English' : 'التحويل للعربية', hint: t('c.language'), icon: Search, run: () => setLang(lang === 'ar' ? 'en' : 'ar') },
      { id: 'theme', label: theme === 'dark' ? t('c.light') : t('c.dark'), hint: t('c.theme'), icon: Search, run: () => setTheme(theme === 'dark' ? 'light' : 'dark') },
      { id: 'newclient', label: t('cl.add'), hint: t('c.quickCreate'), icon: Users, run: go('/clients/new') },
    ];
    if (q.trim().length > 1) {
      const s = q.toLowerCase();
      for (const c of db.concepts.filter((x) => tx(x.title, lang).toLowerCase().includes(s)).slice(0, 5)) list.push({ id: c.id, label: tx(c.title, lang), hint: `${c.creativeId} · ${t('chain.concept')}`, icon: Lightbulb, run: go(`/c/${c.clientId}/creative`) });
      for (const c of db.content.filter((x) => tx(x.title, lang).toLowerCase().includes(s)).slice(0, 5)) list.push({ id: c.id, label: tx(c.title, lang), hint: `${c.contentId} · ${t('nav.content')}`, icon: FileText, run: go(`/c/${c.clientId}/content`) });
    }
    return list;
  }, [cid, db, lang, nav, q, setLang, setTheme, t, theme]);

  const shown = useMemo(() => (q ? cmds.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()) || (c.hint ?? '').toLowerCase().includes(q.toLowerCase())) : cmds).slice(0, 12), [cmds, q]);
  useEffect(() => { setIdx(0); }, [q, open]);
  useEffect(() => { if (!open) setQ(''); }, [open]);

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[70] bg-black/40" />
        <D.Content aria-describedby={undefined} className="fixed start-1/2 top-[15%] z-[71] w-[calc(100%-24px)] max-w-xl overflow-hidden rounded-card border border-line bg-surface shadow-2xl ltr:-translate-x-1/2 rtl:translate-x-1/2 fade-in">
          <D.Title className="sr-only">{t('c.commandPalette')}</D.Title>
          <div className="flex items-center gap-2 border-b border-line px-3">
            <Search size={16} className="text-muted" />
            <input autoFocus role="combobox" aria-expanded aria-controls="cmd-list" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('c.typeCommand')}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, shown.length - 1)); }
                if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
                if (e.key === 'Enter' && shown[idx]) { shown[idx].run(); setOpen(false); }
              }}
              className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted" />
          </div>
          <ul id="cmd-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
            {shown.map((c, i) => (
              <li key={c.id} role="option" aria-selected={i === idx} onMouseEnter={() => setIdx(i)} onClick={() => { c.run(); setOpen(false); }}
                className={cn('flex cursor-pointer items-center gap-3 rounded-btn px-3 py-2 text-sm', i === idx && 'bg-surface2')}>
                <c.icon size={16} className="text-muted" /><span className="flex-1 truncate">{c.label}</span><span className="text-xs text-muted">{c.hint}</span>
              </li>
            ))}
            {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">{t('c.noResults')}</li>}
          </ul>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

import * as M from '@radix-ui/react-dropdown-menu';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useUI } from '@/stores/uiStore';

export interface MenuItem { label: ReactNode; onClick?: () => void; icon?: ReactNode; danger?: boolean; hidden?: boolean; separator?: boolean }
export function Menu({ trigger, items, align = 'end' }: { trigger: ReactNode; items: MenuItem[]; align?: 'start' | 'end' }) {
  const lang = useUI((s) => s.lang);
  return (
    <M.Root>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content align={align} sideOffset={4} className="z-[60] min-w-[160px] rounded-card border border-line bg-surface p-1 shadow-lg fade-in">
          {items.filter((i) => !i.hidden).map((i, k) => i.separator ? <M.Separator key={k} className="my-1 h-px bg-line" /> : (
            <M.Item key={k} onSelect={i.onClick} className={cn('flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm outline-none data-[highlighted]:bg-surface2', i.danger && 'text-danger')}>
              {i.icon}{i.label}
            </M.Item>
          ))}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}

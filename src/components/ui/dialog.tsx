import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { useT } from '@/hooks';

interface Props { open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean; side?: boolean; sideWide?: boolean }

/** Centered dialog, or a side drawer (`side`) that slides in from the inline-end edge (RTL aware). */
export function Modal({ open, onOpenChange, title, description, children, footer, wide, side, sideWide }: Props) {
  const { t } = useT();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40 fade-in" />
        <D.Content
          aria-describedby={undefined}
          className={cn(
            'fixed z-50 flex flex-col bg-surface shadow-xl outline-none fade-in',
            side ? cn('inset-y-0 end-0 w-full border-s border-line', sideWide ? 'max-w-[1120px]' : 'max-w-[640px]') : cn('start-1/2 top-1/2 max-h-[90vh] w-[calc(100%-24px)] -translate-y-1/2 rounded-card border border-line', wide ? 'max-w-3xl' : 'max-w-md', 'ltr:-translate-x-1/2 rtl:translate-x-1/2'),
          )}>
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div><D.Title className="text-base font-semibold">{title}</D.Title>{description && <D.Description className="mt-1 text-sm text-muted">{description}</D.Description>}</div>
            <D.Close asChild><Button variant="ghost" size="icon" aria-label={t('c.close')}><X size={18} /></Button></D.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function ConfirmDialog({ open, onOpenChange, title, body, confirmLabel, danger = true, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; body?: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void }) {
  const { t } = useT();
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} description={body}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>{t('c.cancel')}</Button><Button variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onOpenChange(false); }}>{confirmLabel ?? t('c.confirm')}</Button></>}>
      <span className="sr-only">{title}</span>
    </Modal>
  );
}

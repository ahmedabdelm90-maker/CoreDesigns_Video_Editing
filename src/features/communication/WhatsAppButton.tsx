import { useMemo, useState } from 'react';
import { Copy, ExternalLink, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { uid, now } from '@/lib/utils';
import { normalizePhone, whatsappLink, PHONE_ERROR } from './whatsapp';
import type { Delivery } from '@/features/portal/types';

/** WhatsApp Click-to-Chat (wa.me). Works without the Business API. Opening the chat is NOT "sent": the user sends the message themselves. */
export function WhatsAppButton({ phone, message = '', label, clientId, recipientName, relatedKind, relatedId, type = 'manual', size = 'sm', variant = 'outline', iconOnly, className }: { phone?: string | null; message?: string; label?: string; clientId?: string; recipientName?: string; relatedKind?: Delivery['relatedKind']; relatedId?: string; type?: string; size?: 'sm' | 'md'; variant?: 'outline' | 'ghost' | 'secondary'; iconOnly?: boolean; className?: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const [open, setOpen] = useState(false); const [text, setText] = useState(message);
  const ph = useMemo(() => normalizePhone(phone), [phone]); const link = whatsappLink(phone, text);
  const text0 = label ?? (ar ? 'واتساب' : 'WhatsApp');
  const record = () => {
    if (!clientId) return; const d: Delivery = { id: uid('dl'), key: `manual|${uid('m')}`, eventId: '', type, clientId, audience: 'client', recipientKind: 'contact', recipientId: '', recipientName: recipientName ?? '', address: ph.e164, channel: 'whatsapp', mode: 'manual', body: text, relatedKind, relatedId, status: 'opened', createdBy: 'user', retries: 0, createdAt: now() };
    useData.getState().create('deliveries', d as never);
  };
  return (
    <>
      <button type="button" data-testid="wa-button" onClick={() => { setText(message); setOpen(true); }} className={`inline-flex items-center gap-1.5 rounded-btn border border-[#25D366]/50 text-[#128C4B] hover:bg-[#25D366]/10 dark:text-[#25D366] ${size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm'} font-medium ${variant === 'secondary' ? 'bg-[#25D366]/10' : ''} ${className ?? ''}`} aria-label={text0} title={text0}><MessageCircle size={size === 'sm' ? 14 : 16} />{!iconOnly && text0}</button>
      <Modal open={open} onOpenChange={setOpen} title={ar ? 'مراجعة الرسالة قبل فتح واتساب' : 'Review the message before opening WhatsApp'} description={ar ? 'عدّل الرسالة براحتك. الإرسال بيتم من واتساب نفسه.' : 'Edit freely. You send it from WhatsApp itself.'}
        footer={<><Button variant="ghost" onClick={() => { void navigator.clipboard?.writeText(text); toast.success(ar ? 'اتنسخت' : 'Copied'); }}><Copy size={14} />{ar ? 'نسخ النص' : 'Copy text'}</Button>
          {link ? <a data-testid="wa-open" href={link} target="_blank" rel="noopener noreferrer" onClick={() => { record(); setOpen(false); toast.message(ar ? 'اتفتح واتساب — الرسالة لسه ماتبعتتش' : 'WhatsApp opened — the message is not sent yet'); }} className="inline-flex h-9 items-center gap-1.5 rounded-btn bg-[#25D366] px-3 text-sm font-semibold text-white hover:bg-[#1fb857]"><ExternalLink size={14} />{ar ? 'فتح واتساب' : 'Open WhatsApp'}</a> : <Button disabled>{ar ? 'فتح واتساب' : 'Open WhatsApp'}</Button>}</>}>
        <div className="space-y-3 text-sm">
          <p className="num" dir="ltr">{ph.ok ? <span data-testid="wa-number">+{ph.digits}</span> : <span className="text-danger">{ph.error ? (ar ? PHONE_ERROR[ph.error].ar : PHONE_ERROR[ph.error].en) : ''}</span>}</p>
          <Textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} aria-label={ar ? 'نص الرسالة' : 'Message text'} data-testid="wa-text" />
          <p className="text-xs text-muted">{ar ? 'فتح واتساب مش معناه إن الرسالة اتبعتت أو وصلت — احنا مبنعرفش ده في الوضع اليدوي.' : 'Opening WhatsApp does not mean the message was sent or delivered — manual mode cannot know that.'}</p>
        </div>
      </Modal>
    </>
  );
}

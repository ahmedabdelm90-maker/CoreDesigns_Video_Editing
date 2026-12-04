import { useState } from 'react';
import { WhatsAppButton } from '@/features/communication/WhatsAppButton';
import { renderTemplate, type WaEventKey } from '@/features/communication/whatsapp';
import { Select } from '@/components/ui/input';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { templateFor } from '../notify';
import type { Delivery } from '../types';

/** WhatsApp Click-to-Chat to a client contact with a template for `event`. Never claims the message was sent. */
export function ContactWhatsApp({ clientId, event, vars = {}, label, relatedKind, relatedId }: { clientId: string; event?: WaEventKey; vars?: Record<string, string>; label?: string; relatedKind?: Delivery['relatedKind']; relatedId?: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const db = useData((s) => s.db); const contacts = db.clientContacts.filter((c) => c.clientId === clientId && (c.whatsapp || c.phone));
  const [id, setId] = useState(''); const c = contacts.find((x) => x.id === id) ?? contacts.find((x) => x.isPrimary) ?? contacts[0];
  if (!c) return null;
  const l = (c.commLanguage as 'ar' | 'en') ?? lang; const t = event ? templateFor(db, event, l) : undefined; const client = db.clients.find((x) => x.id === clientId);
  const msg = t ? renderTemplate(t.body, { client_name: String(c.fullName), business_name: String(client?.name ?? ''), ...vars }).text : '';
  return (<span className="inline-flex items-center gap-1.5">{contacts.length > 1 && <Select className="h-8 w-32 text-xs" value={c.id} onChange={(e) => setId(e.target.value)} aria-label="contact">{contacts.map((x) => <option key={x.id} value={x.id}>{String(x.fullName)}</option>)}</Select>}
    <WhatsAppButton phone={String(c.whatsapp || c.phone)} message={msg} clientId={clientId} recipientName={String(c.fullName)} relatedKind={relatedKind} relatedId={relatedId} type={event ?? 'manual'} label={label ?? (ar ? 'واتساب' : 'WhatsApp')} /></span>);
}

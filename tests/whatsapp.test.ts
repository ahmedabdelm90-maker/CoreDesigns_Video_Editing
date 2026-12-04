import { describe, it, expect } from 'vitest';
import { normalizePhone, whatsappLink, renderTemplate, validateTemplate, DEFAULT_WA_TEMPLATES } from '../src/features/communication/whatsapp';
describe('phone', () => {
  it('normalises formats', () => { expect(normalizePhone('+20 100 123 4567').digits).toBe('201001234567'); expect(normalizePhone('0020 100 123 4567').digits).toBe('201001234567'); expect(normalizePhone('٠١٠٠١٢٣٤٥٦٧', '20').digits).toBe('201001234567'); });
  it('rejects junk', () => { expect(normalizePhone('abc').ok).toBe(false); expect(whatsappLink('', 'x')).toBeNull(); });
});
describe('wa.me', () => {
  it('encodes Arabic text and keeps digits only', () => { const l = whatsappLink('+20 100 123 4567', 'أهلاً سارة & مرحبا')!; expect(l.startsWith('https://wa.me/201001234567?text=')).toBe(true); expect(decodeURIComponent(l.split('text=')[1])).toBe('أهلاً سارة & مرحبا'); expect(l).not.toContain(' '); });
  it('without message has no query', () => expect(whatsappLink('+201001234567')).toBe('https://wa.me/201001234567'));
});
describe('templates', () => {
  it('never invents missing variables', () => { const r = renderTemplate('أهلا {{client_name}} — {{approval_link}}', { client_name: 'سارة' }, ['client_name', 'approval_link']); expect(r.missing).toEqual(['approval_link']); expect(r.text).toContain('{{approval_link}}'); });
  it('default templates validate', () => { for (const t of DEFAULT_WA_TEMPLATES) expect(validateTemplate(t).length, t.id).toBe(0); });
});

import type { DocCategory, ExtractedDoc } from '../types';
import { emptyDoc } from './common';

export const LIMITS = { maxFiles: 10, maxFileBytes: 20 * 1024 * 1024, maxTotalBytes: 50 * 1024 * 1024 };
export const SUPPORTED = ['pdf', 'docx', 'xlsx', 'csv', 'txt'] as const;
/** Formats we recognise but cannot read in the browser; reported honestly instead of "succeeding". */
export const LEGACY = ['doc', 'xls'] as const;
export const ACCEPT = '.pdf,.docx,.doc,.xlsx,.xls,.csv,.txt';

export const extOf = (name: string) => (name.split('.').pop() ?? '').toLowerCase();
const startsWith = (u8: Uint8Array, s: string) => [...s].every((c, i) => u8[i] === c.charCodeAt(0));

export type Validation = { ok: true } | { ok: false; reason: 'type' | 'size' | 'empty' | 'signature' | 'count' | 'total'; ext: string };
/** Extension + magic-byte validation (MIME type from the browser is not trusted). */
export function validateFile(name: string, size: number, head: Uint8Array): Validation {
  const ext = extOf(name);
  if (![...SUPPORTED, ...LEGACY].includes(ext as any)) return { ok: false, reason: 'type', ext };
  if (size === 0) return { ok: false, reason: 'empty', ext };
  if (size > LIMITS.maxFileBytes) return { ok: false, reason: 'size', ext };
  if (ext === 'pdf' && !new TextDecoder().decode(head.subarray(0, 1024)).includes('%PDF')) return { ok: false, reason: 'signature', ext };
  if ((ext === 'docx' || ext === 'xlsx') && !startsWith(head, 'PK')) return { ok: false, reason: 'signature', ext };
  return { ok: true };
}

/** Dispatches to the right extractor. Never throws; failures are reported on the document. */
export async function extractDocument(buf: ArrayBuffer, meta: { id: string; name: string; size: number; category: DocCategory }): Promise<ExtractedDoc> {
  const ext = extOf(meta.name);
  try {
    if (ext === 'pdf') return (await import('./pdf')).extractPdf(buf, meta);
    if (ext === 'docx') return (await import('./docx')).extractDocx(buf, meta);
    if (ext === 'xlsx') return (await import('./xlsx')).extractXlsx(buf, meta);
    if (ext === 'csv') return (await import('./text')).extractCsv(buf, meta);
    if (ext === 'txt') return (await import('./text')).extractText(buf, meta);
  } catch (e) {
    const d = emptyDoc(meta.id, meta.name, ext, meta.size, meta.category); d.status = 'unreadable'; d.message = (e as Error).message?.slice(0, 160); return d;
  }
  const d = emptyDoc(meta.id, meta.name, ext, meta.size, meta.category);
  d.status = 'unsupported'; d.message = (LEGACY as readonly string[]).includes(ext) ? 'legacy' : 'type';
  return d;
}

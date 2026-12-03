import regularUrl from '@/assets/fonts/IBMPlexSansArabic_400Regular.ttf?url';
import boldUrl from '@/assets/fonts/IBMPlexSansArabic_700Bold.ttf?url';
import { downloadBlob } from '@/features/catalog/reports';
import type { DocModel } from './model';

let fontCache: Promise<{ regular: Uint8Array; bold: Uint8Array }> | null = null;
const fetchFonts = () => (fontCache ??= Promise.all([fetch(regularUrl), fetch(boldUrl)]).then(async ([a, b]) => { if (!a.ok || !b.ok) throw new Error('font'); return { regular: new Uint8Array(await a.arrayBuffer()), bold: new Uint8Array(await b.arrayBuffer()) }; }).catch((e) => { fontCache = null; throw e; }));

/** Heavy libraries (pdf-lib, docx, exceljs) are loaded only when a file is really generated. */
export async function makePdf(doc: DocModel): Promise<Uint8Array> { const [{ PdfWriter }, fonts] = await Promise.all([import('./pdf'), fetchFonts()]); return PdfWriter.build(doc, fonts); }
export async function makeDocx(doc: DocModel): Promise<Uint8Array> { const { buildDocx } = await import('./docx'); return buildDocx(doc); }
export const MIME = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } as const;
export const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_').slice(0, 80) || 'document';
export async function downloadPdf(doc: DocModel, name: string) { downloadBlob(`${safeName(name)}.pdf`, await makePdf(doc), MIME.pdf); }
export async function downloadDocx(doc: DocModel, name: string) { downloadBlob(`${safeName(name)}.docx`, await makeDocx(doc), MIME.docx); }
export const readFileBytes = (f: File) => f.arrayBuffer();
export const fileToDataUrl = (f: File): Promise<string> => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(f); });

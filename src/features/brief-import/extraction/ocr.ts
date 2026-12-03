/**
 * OCR integration point. Scanned PDFs contain no text layer; this build ships NO OCR engine, so they are reported as
 * "scanned – needs OCR" and never as a successful extraction. A real engine (server-side Tesseract / cloud OCR) can be registered here.
 */
export interface OcrProvider { name: string; recognizePdfPage(pdfBytes: ArrayBuffer, page: number): Promise<string> }
let provider: OcrProvider | null = null;
export const registerOcr = (p: OcrProvider | null) => { provider = p; };
export const getOcr = () => provider;

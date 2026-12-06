import { describe, it, expect } from 'vitest';
import { fixVisualLine, isVisualArabic, normalizeArabicPdfText } from '../src/features/knowledge/arabicPdf';

const cp = (hex: string) => hex.split(' ').map((h) => String.fromCodePoint(parseInt(h, 16))).join('');
// Raw pdf.js output (code points) for a Chromium-generated Arabic PDF: shaped letters, visual order.
const rawHeading = [cp('fef2 fee7 627 feee fe9b'), cp('62b fefc fe9c fedf 627'), cp('629 feaa fecb fe8e fed7'), cp('3a 648 644 fef7 627'), cp('fede febc fed4 fedf 627')].join(' ');
const rawShadda = cp('62f 651 648 feb0 fe98 fe91');          // بتزوّد → diacritics dropped
const rawTail = [cp('2e fe94 febc 651 fee4 fea4 fee3')].join(' '); // محمّصة. → diacritics dropped

describe('arabic PDF (visual order) normalisation', () => {
  it('detects shaped visual-order text and leaves logical text alone', () => {
    expect(isVisualArabic(rawHeading + ' ' + rawHeading)).toBe(true);
    expect(isVisualArabic('الفصل الأول قاعدة الثلاث ثواني في الإعلان')).toBe(false);
    expect(normalizeArabicPdfText('Hello world — plain English text.')).toBe('Hello world — plain English text.');
    expect(normalizeArabicPdfText('نص عربي عادي بترتيب منطقي سليم')).toBe('نص عربي عادي بترتيب منطقي سليم');
  });
  it('restores word order, letter order and lam-alef', () => { expect(fixVisualLine(rawHeading)).toBe('الفصل الأول: قاعدة الثلاث ثواني'); });
  it('restores diacritics and edge punctuation', () => {
    expect(fixVisualLine(rawShadda)).toBe('بتزود');
    expect(fixVisualLine(rawTail)).toBe('محمصة.');
  });
  it('keeps Latin/number runs in order inside an Arabic line', () => { expect(fixVisualLine('2026 Co Oak ' + cp('fef2 fee7 627 feee fe9b'))).toBe('ثواني 2026 Co Oak'); });
});

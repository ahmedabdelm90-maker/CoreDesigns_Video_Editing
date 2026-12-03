import fs from 'node:fs';
import path from 'node:path';
export const fonts = () => ({ regular: new Uint8Array(fs.readFileSync(path.resolve(__dirname, '../../src/assets/fonts/IBMPlexSansArabic_400Regular.ttf'))), bold: new Uint8Array(fs.readFileSync(path.resolve(__dirname, '../../src/assets/fonts/IBMPlexSansArabic_700Bold.ttf'))) });

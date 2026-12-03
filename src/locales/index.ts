import { en } from './en';
import { ar } from './ar';
import { biEn, biAr } from '@/features/brief-import/strings';
import type { Lang } from '@/types';
export const dictionaries: Record<Lang, Record<string, string>> = { en: { ...en, ...biEn }, ar: { ...ar, ...biAr } };
export const translate = (lang: Lang, key: string) => dictionaries[lang][key] ?? dictionaries.en[key] ?? key;

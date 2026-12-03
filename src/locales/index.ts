import { en } from './en';
import { ar } from './ar';
import type { Lang } from '@/types';
export const dictionaries: Record<Lang, Record<string, string>> = { en, ar };
export const translate = (lang: Lang, key: string) => dictionaries[lang][key] ?? dictionaries.en[key] ?? key;

import { useEffect } from 'react';
import { useUI } from '@/stores/uiStore';

export function useDocumentDir() {
  const lang = useUI((s) => s.lang);
  const theme = useUI((s) => s.theme);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); }, [theme]);
}

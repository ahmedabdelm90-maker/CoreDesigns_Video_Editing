import { Link } from 'react-router-dom';
import { useT } from '@/hooks';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  const { t } = useT();
  return <div className="flex flex-col items-center gap-3 py-24 text-center"><p className="text-5xl font-bold text-primary dark:text-brand">404</p><h1 className="text-lg font-semibold">{t('c.notFound')}</h1><p className="text-sm text-muted">{t('c.notFoundBody')}</p><Link to="/"><Button>{t('c.goHome')}</Button></Link></div>;
}

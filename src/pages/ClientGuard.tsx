import { Outlet } from 'react-router-dom';
import { useClient } from '@/hooks';
import NotFound from './NotFound';
/** Client workspace boundary: every child page reads clientId from the route and only ever queries that client's records. */
export default function ClientGuard() { const c = useClient(); return c ? <Outlet key={c.id} /> : <NotFound />; }

import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams, Navigate } from 'react-router-dom';
import { Bell, CalendarDays, CheckSquare, FileText, Globe, LayoutDashboard, LogOut, Map, Moon, Sun, TrendingUp, Eye, Layers, Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { authorize, portalView, redeem } from '../access';
import { getSession, setSession, useSession } from '../session';
import { unreadFor } from '../notify';
import { PoweredBy, BrandLogo } from '@/components/brand/BrandLogo';
import type { PortalNav } from '../sections';
import { OverviewPage, PlanPage, CalendarPage, ProgressPage, ReportsPage, DocumentsPage, NotificationsPage } from './pages';
import { ApprovalsPage } from './Review';

const ICON: Record<PortalNav, typeof Map> = { overview: LayoutDashboard, plan: Map, calendar: CalendarDays, approvals: CheckSquare, progress: Layers, reports: TrendingUp, documents: FileText, notifications: Bell };
const LABEL: Record<PortalNav, [string, string]> = { overview: ['Overview', 'نظرة عامة'], plan: ['Marketing Plan', 'الخطة التسويقية'], calendar: ['Content Calendar', 'تقويم المحتوى'], approvals: ['Content Approvals', 'موافقات المحتوى'], progress: ['Service Progress', 'تقدم الخدمات'], reports: ['Performance Reports', 'تقارير الأداء'], documents: ['Shared Documents', 'المستندات المشتركة'], notifications: ['Notifications', 'الإشعارات'] };

function Join() {
  const { clientId = '', token = '' } = useParams(); const nav = useNavigate(); const ar = useUI((s) => s.lang) === 'ar'; const [err, setErr] = useState(''); const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return; ran.current = true;
    void redeem(useData.getState().db, token).then((r) => {
      if (r.session && r.session.clientId === clientId) { useData.getState().applyDb(r.db); setSession(r.session); nav(`/portal/${clientId}`, { replace: true }); }
      else setErr(r.error ?? 'invalid');
    });
  }, [clientId, token, nav]);
  const M: Record<string, [string, string]> = { invalid: ['This link is not valid.', 'الرابط ده مش صحيح.'], expired: ['This link has expired. Ask for a new invitation.', 'الرابط انتهت صلاحيته. اطلب دعوة جديدة.'], revoked: ['This link was cancelled.', 'الرابط ده اتلغى.'], used: ['This link was already used. Ask for a new one.', 'الرابط ده اتستخدم قبل كده. اطلب رابط جديد.'], disabled: ['The workspace is not active.', 'مساحة العمل مش مفعّلة.'], noAccess: ['Your access was removed.', 'صلاحية الدخول بتاعتك اتلغت.'] };
  return <Gate title={err ? (ar ? M[err]?.[1] : M[err]?.[0]) ?? err : ar ? 'بنتحقق من الدعوة…' : 'Checking your invitation…'} tone={err ? 'bad' : 'ok'} />;
}
function Gate({ title, tone = 'bad', body }: { title: string; tone?: 'ok' | 'bad'; body?: string }) {
  const ar = useUI((s) => s.lang) === 'ar';
  return (<div className="grid min-h-screen place-items-center bg-bg p-6 text-ink"><div className="w-full max-w-md space-y-3 rounded-card border border-line bg-surface p-6 text-center"><div className="flex justify-center"><BrandLogo size="lg" /></div><h1 className="text-lg font-semibold" data-testid="portal-gate">{title}</h1>{body && <p className="text-sm text-muted">{body}</p>}
    {tone === 'bad' && <p className="rounded-btn bg-warning/10 p-2 text-xs">{ar ? 'نسخة تجريبية: الدخول بدعوة من مدير الحساب. في الإنتاج هيوصلك رابط دخول على الإيميل (Supabase Auth).' : 'Demo build: sign in with an invitation from your account manager. In production a sign-in link is emailed (Supabase Auth).'}</p>}</div></div>);
}

export default function PortalApp() {
  const { clientId = '' } = useParams(); const db = useData((s) => s.db); useSession(); const session = getSession(); const lang = useUI((s) => s.lang); const ar = lang === 'ar'; const theme = useUI((s) => s.theme); const setTheme = useUI((s) => s.setTheme); const setLang = useUI((s) => s.setLang); const nav = useNavigate();
  return (
    <Routes>
      <Route path="join/:token" element={<Join />} />
      <Route path="*" element={(() => {
        if (!authorize(db, session, clientId)) return <Gate title={ar ? 'مفيش صلاحية للدخول' : 'You do not have access'} body={ar ? 'سجّل الدخول من رابط الدعوة، أو اطلب من مدير حسابك دعوة جديدة.' : 'Sign in from your invitation link, or ask your account manager for a new one.'} />;
        const view = portalView(db, session, clientId)!; const client = db.clients.find((c) => c.id === clientId); const preview = session!.mode === 'preview';
        const unread = unreadFor(db, 'client', clientId, session!.contactId);
        return (
          <div className="min-h-screen bg-bg text-ink" data-testid="portal-shell">
            {preview && <div className="flex items-center justify-between gap-2 bg-brand px-4 py-1.5 text-xs font-medium text-white"><span className="flex items-center gap-1.5"><Eye size={13} />{ar ? 'معاينة كعميل — للعرض فقط، مفيش موافقات' : 'Previewing as client — view only, no approvals'}</span><Link to={`/c/${clientId}/portal`} onClick={() => setSession(null)} className="underline">{ar ? 'خروج من المعاينة' : 'Exit preview'}</Link></div>}
            <div className="bg-warning/10 px-4 py-1 text-center text-[11px]" data-testid="portal-demo">{ar ? 'نسخة تجريبية — بيانات محلية، والدخول مش أمان إنتاجي' : 'Demo build — local data; sign-in is not production security'}</div>
            <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2.5">
              <div className="flex items-center gap-2">{typeof client?.logo === 'string' && client.logo.startsWith('data:image/') ? <img src={client.logo} alt="" className="h-8 max-w-[120px] object-contain" data-testid="portal-client-logo" /> : <Globe size={18} className="text-brand" />}<span className="font-semibold">{String(client?.name ?? '')}</span><span className="text-xs text-muted">{ar ? 'مساحة العميل' : 'Client workspace'}</span></div>
              <div className="flex items-center gap-1"><Button variant="ghost" size="icon" aria-label="language" onClick={() => setLang(ar ? 'en' : 'ar')}><Languages size={16} /></Button><Button variant="ghost" size="icon" aria-label="theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</Button>
                <Button variant="ghost" size="sm" onClick={() => { setSession(null); nav(`/portal/${clientId}`); }}><LogOut size={14} />{ar ? 'خروج' : 'Sign out'}</Button></div>
            </header>
            <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 md:flex-row">
              <nav className="flex shrink-0 gap-1 overflow-x-auto md:w-52 md:flex-col" aria-label="Portal">{view.nav.map((k) => { const I = ICON[k]; return (<NavLink key={k} to={k === 'overview' ? `/portal/${clientId}` : `/portal/${clientId}/${k}`} end={k === 'overview'} data-testid={`pnav-${k}`} className={({ isActive }) => `flex items-center gap-2 whitespace-nowrap rounded-btn px-3 py-2 text-sm ${isActive ? 'bg-brand/10 font-semibold text-brand' : 'text-muted hover:bg-surface2'}`}><I size={16} />{ar ? LABEL[k][1] : LABEL[k][0]}{k === 'notifications' && unread > 0 && <span className="ms-auto rounded-full bg-danger px-1.5 text-[10px] text-white" data-testid="unread">{unread}</span>}</NavLink>); })}</nav>
              <main className="min-w-0 flex-1"><Suspense fallback={<Skeleton className="h-40 w-full" />}>
                <Routes>
                  <Route index element={<OverviewPage view={view} session={session!} />} />
                  {view.nav.includes('plan') && <Route path="plan" element={<PlanPage view={view} />} />}
                  {view.nav.includes('calendar') && <Route path="calendar" element={<CalendarPage view={view} />} />}
                  {view.nav.includes('approvals') && <Route path="approvals/*" element={<ApprovalsPage view={view} session={session!} />} />}
                  {view.nav.includes('progress') && <Route path="progress" element={<ProgressPage view={view} />} />}
                  {view.nav.includes('reports') && <Route path="reports" element={<ReportsPage view={view} />} />}
                  {view.nav.includes('documents') && <Route path="documents" element={<DocumentsPage view={view} />} />}
                  <Route path="notifications" element={<NotificationsPage view={view} session={session!} />} />
                  <Route path="*" element={<Navigate to={`/portal/${clientId}`} replace />} />
                </Routes></Suspense></main>
            </div>
            <footer className="border-t border-line bg-surface px-4 py-3 text-center" data-testid="portal-footer"><PoweredBy /></footer>
          </div>);
      })()} />
    </Routes>
  );
}

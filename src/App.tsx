import { Suspense, lazy, Component, type ReactNode } from 'react';
import { BrowserRouter, MemoryRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import ClientGuard from '@/pages/ClientGuard';
import NotFound from '@/pages/NotFound';
import { ErrorState } from '@/components/ui/misc';
import { useDocumentDir } from '@/hooks/useDocumentDir';
import { useUI } from '@/stores/uiStore';
import { translate } from '@/locales';

const L = (p: () => Promise<any>) => lazy(p);
const Dashboard = L(() => import('@/features/dashboard/DashboardPage'));
const Clients = L(() => import('@/features/clients/ClientsPage'));
const Wizard = L(() => import('@/features/clients/ClientOnboarding'));
const NewClient = L(() => import('@/features/onboarding/OnboardingPage'));
const Overview = L(() => import('@/features/clients/ClientOverview'));
const Business = L(() => import('@/features/business-intelligence/BusinessPage'));
const Audience = L(() => import('@/features/audience-intelligence/AudiencePage'));
const Competitors = L(() => import('@/features/audience-intelligence/CompetitorsPage'));
const Plans = L(() => import('@/features/annual-strategy/PlansPage'));
const Social = L(() => import('@/features/social-strategy/SocialPage'));
const Creative = L(() => import('@/features/creative-strategy/CreativePage'));
const Content = L(() => import('@/features/content-calendar/ContentPage'));
const Calendar = L(() => import('@/features/content-calendar/CalendarPage'));
const Production = L(() => import('@/features/production/ProductionPage'));
const Campaigns = L(() => import('@/features/campaigns/CampaignsPage'));
const Testing = L(() => import('@/features/creative-testing/TestingPage'));
const Analytics = L(() => import('@/features/analytics/AnalyticsPage'));
const Performance = L(() => import('@/features/analytics/PerformancePage'));
const Learning = L(() => import('@/features/learning/LearningPage'));
const Assets = L(() => import('@/features/learning/AssetsPage'));
const Team = L(() => import('@/features/team/TeamPage'));
const Reports = L(() => import('@/features/reports/ReportsPage'));
const PortalAdmin = L(() => import('@/features/portal/ui/PortalAdminPage'));
const PortalApp = L(() => import('@/features/portal/app/PortalApp'));
const NotifCenter = L(() => import('@/features/portal/ui/NotificationCenter'));
const Contracts = L(() => import('@/features/contracts/ui/ContractsPage'));
const Settings = L(() => import('@/features/settings/SettingsPage'));
const Offers = L(() => import('@/features/offers/OffersPage'));
const Catalog = L(() => import('@/features/catalog/CatalogPage'));
const CatalogImport = L(() => import('@/features/catalog/ui/CatalogImport'));
const ImportWizard = L(() => import('@/features/brief-import/ImportWizard'));
const OfferDetail = L(() => import('@/features/offers/OfferDetail'));
const AI = L(() => import('@/features/ai/AIPage'));
const Knowledge = L(() => import('@/features/knowledge/KnowledgePage'));
const Tasks = L(() => import('@/features/production/AgencyTasksPage').then((m) => ({ default: m.AgencyTasksPage })));
const Approvals = L(() => import('@/features/production/AgencyTasksPage').then((m) => ({ default: m.ApprovalsPage })));

class Boundary extends Component<{ children: ReactNode }, { err?: Error }> {
  state: { err?: Error } = {};
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() { const lang = useUI.getState().lang; return this.state.err ? <ErrorState title={`${translate(lang, 'c.error')}: ${this.state.err.message}`} retry={translate(lang, 'c.retry')} onRetry={() => this.setState({ err: undefined })} /> : this.props.children; }
}
import { LoginPage, SignupPage } from '@/features/auth/AuthPages';
import { FullScreenLoader } from '@/components/brand/BrandLogo';

// Preview builds (sandboxed iframe, no real URL paths) use an in-memory router.
const Router = import.meta.env.VITE_ROUTER === 'memory' ? MemoryRouter : BrowserRouter;

export default function App() {
  useDocumentDir();
  return (
    <Router>
      <Boundary>
        <Suspense fallback={<FullScreenLoader />}>
          <Routes>
            <Route path="portal/:clientId/*" element={<PortalApp />} />
            <Route path="login" element={<LoginPage />} /><Route path="signup" element={<SignupPage />} />
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="clients" element={<Clients />} /><Route path="clients/new" element={<NewClient />} /><Route path="clients/new/classic" element={<Wizard />} />
              <Route path="annual-calendar" element={<Calendar mode="global" defaultView="year" />} /><Route path="content-calendar" element={<Calendar mode="global" defaultView="month" />} />
              <Route path="notifications" element={<NotifCenter />} /><Route path="tasks" element={<Tasks />} /><Route path="approvals" element={<Approvals />} /><Route path="performance" element={<Performance />} />
              <Route path="team" element={<Team />} /><Route path="reports" element={<Reports mode="global" />} /><Route path="settings" element={<Settings />} /><Route path="ai" element={<AI />} /><Route path="knowledge" element={<Knowledge />} />
              <Route path="c/:clientId" element={<ClientGuard />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="portal" element={<PortalAdmin />} /><Route path="overview" element={<Overview />} /><Route path="business" element={<Business />} /><Route path="business/import" element={<ImportWizard />} /><Route path="offers" element={<Offers />} /><Route path="offers/:offerId" element={<OfferDetail />} /><Route path="contracts" element={<Contracts />} /><Route path="catalog" element={<Catalog />} /><Route path="catalog/import" element={<CatalogImport />} /><Route path="audience" element={<Audience />} /><Route path="competitors" element={<Competitors />} />
                <Route path="plans/:level" element={<Plans />} /><Route path="social" element={<Social />} /><Route path="creative" element={<Creative />} /><Route path="content" element={<Content />} />
                <Route path="calendar" element={<Calendar />} /><Route path="production" element={<Production />} /><Route path="campaigns" element={<Campaigns />} /><Route path="testing" element={<Testing />} />
                <Route path="analytics" element={<Analytics />} /><Route path="learning" element={<Learning />} /><Route path="assets" element={<Assets />} /><Route path="reports" element={<Reports />} /><Route path="ai" element={<AI />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </Boundary>
      <Toaster position="bottom-center" richColors closeButton />
    </Router>
  );
}

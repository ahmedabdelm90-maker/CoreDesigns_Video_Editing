import { BookOpen, Bell, Globe, Package, LayoutDashboard, Users, CalendarRange, CalendarDays, UsersRound, CheckSquare, ShieldCheck, TrendingUp, FileText, Settings, Sparkles, Briefcase, Target, Swords, Map, Share2, Lightbulb, Layers, Megaphone, FlaskConical, BarChart3, BookOpenCheck, FolderOpen, Gauge, Calendar, CalendarClock, FileSignature } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem { key: string; to: string; icon: LucideIcon; group?: string; end?: boolean }
export const agencyNav: NavItem[] = [
  { key: 'nav.dashboard', to: '/', icon: LayoutDashboard, end: true },
  { key: 'nav.clients', to: '/clients', icon: Users },
  { key: 'nav.annualCalendar', to: '/annual-calendar', icon: CalendarRange },
  { key: 'nav.globalCalendar', to: '/content-calendar', icon: CalendarDays },
  { key: 'nav.tasks', to: '/tasks', icon: CheckSquare },
  { key: 'nav.approvals', to: '/approvals', icon: ShieldCheck },
  { key: 'nav.notifications', to: '/notifications', icon: Bell },
  { key: 'nav.performance', to: '/performance', icon: TrendingUp },
  { key: 'nav.team', to: '/team', icon: UsersRound },
  { key: 'nav.reports', to: '/reports', icon: FileText },
  { key: 'nav.ai', to: '/ai', icon: Sparkles },
  { key: 'nav.knowledge', to: '/knowledge', icon: BookOpen },
  { key: 'nav.settings', to: '/settings', icon: Settings },
];
export const clientNav = (id: string): NavItem[] => [
  { key: 'nav.overview', to: `/c/${id}/overview`, icon: Gauge },
  { key: 'nav.contracts', to: `/c/${id}/contracts`, icon: FileSignature, group: 'nav.group.agreements' },
  { key: 'nav.portal', to: `/c/${id}/portal`, icon: Globe, group: 'nav.group.agreements' },
  { key: 'nav.business', to: `/c/${id}/business`, icon: Briefcase, group: 'nav.group.plan' },
  { key: 'nav.offers', to: `/c/${id}/offers`, icon: Package, group: 'nav.group.plan' },
  { key: 'nav.audience', to: `/c/${id}/audience`, icon: Target, group: 'nav.group.plan' },
  { key: 'nav.competitors', to: `/c/${id}/competitors`, icon: Swords, group: 'nav.group.plan' },
  { key: 'nav.annual', to: `/c/${id}/plans/annual`, icon: Map, group: 'nav.group.plan' },
  { key: 'nav.quarterly', to: `/c/${id}/plans/quarterly`, icon: CalendarClock, group: 'nav.group.plan' },
  { key: 'nav.monthly', to: `/c/${id}/plans/monthly`, icon: Calendar, group: 'nav.group.plan' },
  { key: 'nav.social', to: `/c/${id}/social`, icon: Share2, group: 'nav.group.plan' },
  { key: 'nav.creative', to: `/c/${id}/creative`, icon: Lightbulb, group: 'nav.group.create' },
  { key: 'nav.content', to: `/c/${id}/content`, icon: FileText, group: 'nav.group.create' },
  { key: 'nav.calendar', to: `/c/${id}/calendar`, icon: CalendarDays, group: 'nav.group.create' },
  { key: 'nav.production', to: `/c/${id}/production`, icon: Layers, group: 'nav.group.create' },
  { key: 'nav.assets', to: `/c/${id}/assets`, icon: FolderOpen, group: 'nav.group.create' },
  { key: 'nav.campaigns', to: `/c/${id}/campaigns`, icon: Megaphone, group: 'nav.group.measure' },
  { key: 'nav.testing', to: `/c/${id}/testing`, icon: FlaskConical, group: 'nav.group.measure' },
  { key: 'nav.analytics', to: `/c/${id}/analytics`, icon: BarChart3, group: 'nav.group.measure' },
  { key: 'nav.learning', to: `/c/${id}/learning`, icon: BookOpenCheck, group: 'nav.group.measure' },
  { key: 'nav.reports', to: `/c/${id}/reports`, icon: FileText, group: 'nav.group.measure' },
  { key: 'nav.ai', to: `/c/${id}/ai`, icon: Sparkles, group: 'nav.group.measure' },
];

/** Core domain types. Every client-scoped record carries `clientId` (multi-tenant isolation key). */
export type Lang = 'en' | 'ar';
export type Bi = string | { en: string; ar: string };
export type Id = string;

export interface Base {
  id: Id;
  clientId?: Id;
  createdAt: string;
  updatedAt: string;
  [key: string]: any; // generic CRUD layer is schema-driven (see lib/entities.ts)
}
export type Rec = Base;

export const COLLECTIONS = [
  'clients', 'team', 'businessProfiles', 'audiences', 'insights', 'competitors',
  'plans', 'socialPlans', 'pillars', 'topics', 'angles', 'concepts',
  'content', 'campaigns', 'tests', 'learnings', 'events', 'assets', 'reports', 'notifications', 'activity',
  'offerCategories', 'offers', 'revenueStreams', 'briefImports', 'onboardingDrafts', 'productGroups', 'catalogImports', 'catalogMappings',
  'clientContacts', 'businessLegal', 'providerProfiles', 'serviceCategories', 'serviceCatalog', 'clientServices', 'questionnaireTemplates', 'questionnaireResponses', 'scopeTemplates',
  'financialAgreements', 'contractTemplates', 'contracts', 'contractVersions', 'contractAttachments', 'contractStatusHistory', 'onboardings',
  'portalSettings', 'portalMemberships', 'clientInvitations', 'approvalPolicies', 'contentVersions', 'approvalRequests', 'approvalDecisions', 'contentFeedback', 'revisionTasks', 'notificationPrefs', 'notificationEvents', 'deliveries', 'waTemplates', 'emailTemplateOverrides', 'clientActivityLogs',
] as const;
export type CollectionName = (typeof COLLECTIONS)[number];

export type Role =
  | 'admin' | 'director' | 'accountManager' | 'socialStrategist' | 'creativeStrategist'
  | 'contentCreator' | 'designer' | 'videoEditor' | 'mediaBuyer' | 'sales' | 'client';

export type FunnelStage = 'awareness' | 'consideration' | 'conversion' | 'retention';
export type AwarenessLevel = 'unaware' | 'problem' | 'solution' | 'product' | 'most';

export const PRODUCTION_STAGES = [
  'backlog', 'selected', 'copywriting', 'production', 'internalReview', 'clientApproval',
  'revision', 'approved', 'scheduled', 'published', 'analysis',
] as const;
export type ProductionStage = (typeof PRODUCTION_STAGES)[number];

export const PLATFORMS = ['facebook', 'instagram', 'tiktok', 'linkedin', 'youtube', 'snapchat', 'other'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const DECISIONS = ['scale', 'iterate', 'retest', 'pause', 'stop', 'insufficient'] as const;
export type Decision = (typeof DECISIONS)[number];

export interface Metrics {
  spend?: number | null; reach?: number | null; impressions?: number | null; frequency?: number | null;
  cpm?: number | null; ctr?: number | null; cpc?: number | null; hookRate?: number | null; holdRate?: number | null;
  leads?: number | null; cpl?: number | null; qualifiedLeads?: number | null; cpql?: number | null;
  purchases?: number | null; cpa?: number | null; convRate?: number | null; revenue?: number | null; roas?: number | null;
}

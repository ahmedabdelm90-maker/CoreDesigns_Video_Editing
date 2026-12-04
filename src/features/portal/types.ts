import type { SectionKey } from './sections';

export type Channel = 'email' | 'whatsapp' | 'inApp';
export type PreferredChannel = 'email' | 'whatsapp' | 'both' | 'inApp';
export const CHANNEL_CHOICES: { value: PreferredChannel; en: string; ar: string }[] = [
  { value: 'email', en: 'Email', ar: 'البريد الإلكتروني' }, { value: 'whatsapp', en: 'WhatsApp', ar: 'واتساب' }, { value: 'both', en: 'Email and WhatsApp', ar: 'البريد الإلكتروني والواتساب' }, { value: 'inApp', en: 'In-app notifications only', ar: 'إشعارات داخل السيستم فقط' },
];
export const channelsOf = (p: PreferredChannel): Channel[] => (p === 'email' ? ['email', 'inApp'] : p === 'whatsapp' ? ['whatsapp', 'inApp'] : p === 'both' ? ['email', 'whatsapp', 'inApp'] : ['inApp']);

// ---- approval ----
export type ApprovalMode = 'none' | 'internal' | 'client' | 'internalThenClient';
export const APPROVAL_MODES: { value: ApprovalMode; en: string; ar: string }[] = [
  { value: 'none', en: 'No approval required', ar: 'لا يتطلب موافقة مسبقة' }, { value: 'internal', en: 'Marketing manager only', ar: 'موافقة مدير التسويق فقط' },
  { value: 'client', en: 'Business owner only', ar: 'موافقة صاحب البيزنس فقط' }, { value: 'internalThenClient', en: 'Marketing manager, then business owner', ar: 'موافقة مدير التسويق ثم صاحب البيزنس' },
];
export type ApproverRule = 'any' | 'all' | 'primary';
export const APPROVER_RULES: { value: ApproverRule; en: string; ar: string }[] = [
  { value: 'primary', en: 'The primary approver must approve', ar: 'المعتمد الأساسي لازم يوافق' }, { value: 'any', en: 'Any authorised approver can approve', ar: 'أي معتمد مصرّح يقدر يوافق' }, { value: 'all', en: 'All assigned approvers must approve', ar: 'كل المعتمدين لازم يوافقوا' },
];
export type PolicyScope = 'client' | 'platform' | 'format' | 'item';
export interface ApprovalPolicy { id: string; clientId: string; scope: PolicyScope; /** platform id / format id / content id; empty for `client` */ key?: string; mode: ApprovalMode; rule: ApproverRule; /** client contact ids */ approverIds: string[]; primaryApproverId?: string; createdAt?: string; updatedAt?: string }
export const emptyPolicy = (clientId: string): ApprovalPolicy => ({ id: `pol_${clientId}`, clientId, scope: 'client', mode: 'internal', rule: 'primary', approverIds: [] });

/** The 14 statuses shown to people. Derived from the production stage + approval records; the production stage itself is unchanged. */
export const APPROVAL_STATUSES = ['draft', 'inProduction', 'internalReview', 'internalChangesRequested', 'internallyApproved', 'awaitingClient', 'clientChangesRequested', 'revisionInProgress', 'resubmitted', 'clientApproved', 'readyForScheduling', 'scheduled', 'published', 'cancelled'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];
export const APPROVAL_STATUS_LABEL: Record<ApprovalStatus, { en: string; ar: string }> = {
  draft: { en: 'Draft', ar: 'مسودة' }, inProduction: { en: 'In Production', ar: 'قيد الإنتاج' }, internalReview: { en: 'Internal Review', ar: 'مراجعة داخلية' }, internalChangesRequested: { en: 'Internal Changes Requested', ar: 'طُلبت تعديلات داخلية' }, internallyApproved: { en: 'Internally Approved', ar: 'معتمد داخليًا' },
  awaitingClient: { en: 'Awaiting Client Approval', ar: 'بانتظار موافقة العميل' }, clientChangesRequested: { en: 'Client Changes Requested', ar: 'العميل طلب تعديل' }, revisionInProgress: { en: 'Revision in Progress', ar: 'التعديل قيد التنفيذ' }, resubmitted: { en: 'Resubmitted for Client Approval', ar: 'أُعيد إرساله لموافقة العميل' },
  clientApproved: { en: 'Client Approved', ar: 'اعتمده العميل' }, readyForScheduling: { en: 'Ready for Scheduling', ar: 'جاهز للجدولة' }, scheduled: { en: 'Scheduled', ar: 'مجدول' }, published: { en: 'Published', ar: 'منشور' }, cancelled: { en: 'Cancelled', ar: 'ملغي' },
};
type T = string | { en: string; ar: string };
export type ContentSnapshotFields = { title: T; caption: T; hook: T; script: T; cta: T; hashtags: string; attachments: string[]; visualRefs: string[]; platform: string; format: string; publishDate: string; objective: T; funnel: string };
export interface ContentVersion { id: string; clientId: string; contentId: string; version: number; fields: ContentSnapshotFields; hash: string; submittedBy: string; submittedAt: string; note: string; createdAt?: string; updatedAt?: string }
export type RequestStage = 'internal' | 'client';
export type RequestStatus = 'pending' | 'approved' | 'changes' | 'superseded' | 'cancelled';
export interface ApprovalRequest { id: string; clientId: string; contentId: string; versionId: string; version: number; stage: RequestStage; status: RequestStatus; rule: ApproverRule; /** contact ids (client stage) or team ids (internal stage) */ approverIds: string[]; primaryApproverId?: string; channels: Channel[]; createdAt: string; createdBy: string; dueAt?: string; remindersSent: number; lastReminderAt?: string; closedAt?: string; updatedAt?: string }
export interface ApprovalDecision { id: string; clientId: string; requestId: string; contentId: string; versionId: string; version: number; stage: RequestStage; decision: 'approved' | 'changes'; by: string; byName: string; byRole: string; comment: string; categories: string[]; at: string; bulk?: boolean; createdAt?: string; updatedAt?: string }
export const CHANGE_CATEGORIES = [
  { key: 'caption', en: 'Caption', ar: 'الكابشن' }, { key: 'design', en: 'Design', ar: 'التصميم' }, { key: 'video', en: 'Video', ar: 'الفيديو' }, { key: 'script', en: 'Script', ar: 'السكريبت' }, { key: 'brand', en: 'Brand identity', ar: 'هوية البراند' }, { key: 'date', en: 'Publishing date', ar: 'موعد النشر' }, { key: 'offer', en: 'Offer or pricing', ar: 'العرض أو السعر' }, { key: 'general', en: 'General feedback', ar: 'ملاحظات عامة' },
] as const;
export interface ContentFeedback { id: string; clientId: string; contentId: string; versionId: string; version: number; kind: 'general' | 'caption' | 'design' | 'slide' | 'video'; slide?: number; timestamp?: number; text: string; visibility: 'client' | 'internal'; authorKind: 'client' | 'team'; authorId: string; authorName: string; authorRole: string; parentId?: string; resolved: boolean; attachments: { name: string; url?: string }[]; at: string; createdAt?: string; updatedAt?: string }
export interface RevisionTask { id: string; clientId: string; contentId: string; versionId: string; feedbackIds: string[]; decisionId?: string; assigneeId?: string; status: 'open' | 'inProgress' | 'done'; dueDate?: string; title: string; createdAt?: string; updatedAt?: string }
export interface ActivityLogEntry { id: string; clientId: string; at: string; actorId: string; actorName: string; actorRole: string; action: string; relatedKind?: string; relatedId?: string; version?: number; from?: string; to?: string; note?: string; createdAt?: string; updatedAt?: string }

// ---- access ----
export interface ClientInvitation { id: string; clientId: string; contactId: string; email: string; kind: 'invite' | 'login'; /** SHA-256 of the token. The token itself is shown once and never stored. */ tokenHash: string; status: 'pending' | 'accepted' | 'revoked' | 'expired'; expiresAt: string; createdAt: string; createdBy: string; sentVia: ('email' | 'whatsapp' | 'copy')[]; resendCount: number; acceptedAt?: string; updatedAt?: string }
export interface PortalMembership { id: string; clientId: string; contactId: string; email: string; status: 'active' | 'revoked'; canApprove: boolean; grantedAt: string; grantedBy: string; revokedAt?: string; revokedBy?: string; lastLoginAt?: string; createdAt?: string; updatedAt?: string }
export interface PortalSession { mode: 'client' | 'preview'; clientId: string; contactId?: string; membershipId?: string; expiresAt: string; /** demo only: the browser stores this, so it is not production security */ demo: true }

// ---- communication ----
export interface CommPrefs { id?: string; clientId: string; channel: PreferredChannel; language: 'ar' | 'en'; /** event type → enabled. Missing = enabled for in-app, follows channel for email/WhatsApp */ events: Record<string, boolean>; reminders: ReminderConfig; accountManagerWhatsApp?: string; updatedAt?: string }
export interface ReminderConfig { enabled: boolean; after24h: boolean; after48h: boolean; customHours?: number | null; beforePublishHours?: number | null; maxCount: number; channels: Channel[]; notifyManagerDaysBefore: number }
export const defaultReminders = (): ReminderConfig => ({ enabled: false, after24h: true, after48h: true, customHours: null, beforePublishHours: 48, maxCount: 3, channels: ['email', 'inApp'], notifyManagerDaysBefore: 2 });
export const defaultCommPrefs = (clientId: string): CommPrefs => ({ clientId, channel: 'email', language: 'ar', events: {}, reminders: defaultReminders() });
export interface ContactComm { /** extension fields kept on the existing clientContacts record */ whatsapp?: string; waConsent?: boolean; waConsentAt?: string; commLanguage?: 'ar' | 'en'; commChannel?: PreferredChannel; notifyTypes?: string[]; isApprover?: boolean; approvalPermission?: 'approve' | 'commentOnly' }

export type DeliveryStatus = 'prepared' | 'opened' | 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'notConfigured' | 'skipped';
export const DELIVERY_LABEL: Record<DeliveryStatus, { en: string; ar: string }> = {
  prepared: { en: 'Prepared', ar: 'جاهز (لم يُرسل)' }, opened: { en: 'Opened', ar: 'تم فتح واتساب' }, queued: { en: 'Queued', ar: 'في الانتظار' }, sent: { en: 'Sent', ar: 'أُرسل' }, delivered: { en: 'Delivered', ar: 'وصل' }, read: { en: 'Read', ar: 'مقروء' }, failed: { en: 'Failed', ar: 'فشل' },
  notConfigured: { en: 'Not sent — provider not configured', ar: 'لم يُرسل — المزوّد غير مفعّل' }, skipped: { en: 'Skipped', ar: 'تم التخطي' },
};
export interface Delivery { id: string; key: string; eventId: string; type: string; clientId: string; audience: 'client' | 'internal'; recipientKind: 'contact' | 'team'; recipientId: string; recipientName: string; address: string; channel: Channel; mode: 'manual' | 'automated' | 'inApp'; templateId?: string; subject?: string; body: string; link?: string; relatedKind?: 'content' | 'contract' | 'report' | 'document' | 'portal'; relatedId?: string; version?: number; status: DeliveryStatus; failure?: string; createdBy: string; retries: number; read?: boolean; createdAt: string; updatedAt?: string }
export interface NotificationEvent { id: string; key: string; type: string; clientId: string; audience: 'client' | 'internal'; contentId?: string; version?: number; recipients: { kind: 'contact' | 'team'; id: string }[]; vars: Record<string, string>; relatedKind?: Delivery['relatedKind']; relatedId?: string; link?: string; createdBy: string; createdAt: string; channelOverride?: Channel[]; updatedAt?: string }
export type { SectionKey };
